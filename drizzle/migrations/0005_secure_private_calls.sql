CREATE TABLE public.calls (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 caller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, callee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('voice','video')), status text NOT NULL DEFAULT 'ringing' CHECK(status IN ('ringing','accepted','ended','rejected','missed','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT (now()+interval '45 seconds'),
 accepted_at timestamptz, ended_at timestamptz, caller_ping timestamptz NOT NULL DEFAULT now(), callee_ping timestamptz NOT NULL DEFAULT now(), CHECK(caller_id<>callee_id)
);
GRANT SELECT ON public.calls TO authenticated;
GRANT ALL ON public.calls TO service_role;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read call history" ON public.calls FOR SELECT TO authenticated USING ((caller_id=(select auth.uid()) OR callee_id=(select auth.uid())) AND (select public.email_confirmed()));
CREATE INDEX calls_caller_idx ON public.calls(caller_id,created_at DESC);
CREATE INDEX calls_callee_idx ON public.calls(callee_id,created_at DESC);
CREATE INDEX calls_live_idx ON public.calls(status) WHERE status IN ('ringing','accepted');
CREATE FUNCTION public.call_doorbell() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.status=OLD.status THEN RETURN NEW; END IF;
 PERFORM realtime.send('{}'::jsonb,'changed','calls:'||NEW.caller_id::text,true);
 PERFORM realtime.send('{}'::jsonb,'changed','calls:'||NEW.callee_id::text,true);
 RETURN NEW;
END $$;
CREATE TRIGGER calls_doorbell AFTER INSERT OR UPDATE ON public.calls FOR EACH ROW EXECUTE FUNCTION public.call_doorbell();
CREATE POLICY "Own private call notifications" ON realtime.messages FOR SELECT TO authenticated USING (realtime.topic()='calls:'||(select auth.uid())::text);
CREATE FUNCTION public.expire_my_calls() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.calls SET status=CASE WHEN status='ringing' THEN 'missed' ELSE 'ended' END, ended_at=CASE WHEN status='ringing' THEN expires_at ELSE least(caller_ping,callee_ping)+interval '90 seconds' END
 WHERE (caller_id=auth.uid() OR callee_id=auth.uid()) AND ((status='ringing' AND expires_at<=now()) OR (status='accepted' AND least(caller_ping,callee_ping)<now()-interval '90 seconds'));
END $$;
CREATE FUNCTION public.start_call(p_conversation uuid,p_kind text) RETURNS public.calls LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); peer uuid; result public.calls;
BEGIN
 IF uid IS NULL OR NOT public.email_confirmed() THEN RAISE EXCEPTION 'Confirme a conta para fazer chamadas.'; END IF;
 IF p_kind NOT IN ('voice','video') THEN RAISE EXCEPTION 'Tipo inválido'; END IF;
 IF NOT public.is_member(p_conversation,uid) OR NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=p_conversation AND NOT is_group) THEN RAISE EXCEPTION 'Conversa privada indisponível'; END IF;
 peer:=public.dm_partner(p_conversation,uid);
 IF peer IS NULL OR peer=uid OR public.is_blocked_between(uid,peer) THEN RAISE EXCEPTION 'Não é possível ligar a este contacto.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(least(uid::text,peer::text),0));
 PERFORM pg_advisory_xact_lock(hashtextextended(greatest(uid::text,peer::text),0));
 UPDATE public.calls SET status=CASE WHEN status='ringing' THEN 'missed' ELSE 'ended' END,ended_at=now() WHERE (caller_id IN (uid,peer) OR callee_id IN (uid,peer)) AND ((status='ringing' AND expires_at<=now()) OR (status='accepted' AND least(caller_ping,callee_ping)<now()-interval '90 seconds'));
 IF EXISTS(SELECT 1 FROM public.calls WHERE status IN ('ringing','accepted') AND (caller_id IN (uid,peer) OR callee_id IN (uid,peer))) THEN RAISE EXCEPTION 'Um dos participantes já está numa chamada.'; END IF;
 INSERT INTO public.calls(conversation_id,caller_id,callee_id,kind) VALUES(p_conversation,uid,peer,p_kind) RETURNING * INTO result;
 RETURN result;
END $$;
CREATE FUNCTION public.respond_call(p_call uuid,p_accept boolean) RETURNS public.calls LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result public.calls;
BEGIN
 PERFORM public.expire_my_calls();
 IF NOT public.email_confirmed() THEN RAISE EXCEPTION 'Conta não confirmada'; END IF;
 UPDATE public.calls SET status=CASE WHEN p_accept THEN 'accepted' ELSE 'rejected' END, accepted_at=CASE WHEN p_accept THEN now() END,ended_at=CASE WHEN NOT p_accept THEN now() END,caller_ping=now(),callee_ping=now()
 WHERE id=p_call AND callee_id=auth.uid() AND status='ringing' AND expires_at>now() AND NOT public.is_blocked_between(caller_id,callee_id) AND public.is_member(conversation_id,auth.uid()) RETURNING * INTO result;
 IF result.id IS NULL THEN RAISE EXCEPTION 'A chamada já não está disponível.'; END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.finish_call(p_call uuid) RETURNS public.calls LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result public.calls;
BEGIN
 UPDATE public.calls SET status=CASE WHEN status='ringing' THEN CASE WHEN caller_id=auth.uid() THEN 'cancelled' ELSE 'rejected' END ELSE 'ended' END,ended_at=now()
 WHERE id=p_call AND (caller_id=auth.uid() OR callee_id=auth.uid()) AND status IN ('ringing','accepted') RETURNING * INTO result;
 IF result.id IS NULL THEN SELECT * INTO result FROM public.calls WHERE id=p_call AND (caller_id=auth.uid() OR callee_id=auth.uid()); END IF;
 IF result.id IS NULL THEN RAISE EXCEPTION 'Chamada indisponível'; END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.ping_call(p_call uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.expire_my_calls();
 UPDATE public.calls SET caller_ping=CASE WHEN caller_id=auth.uid() THEN now() ELSE caller_ping END,callee_ping=CASE WHEN callee_id=auth.uid() THEN now() ELSE callee_ping END
 WHERE id=p_call AND status='accepted' AND (caller_id=auth.uid() OR callee_id=auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.call_doorbell() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.expire_my_calls(), public.start_call(uuid,text), public.respond_call(uuid,boolean), public.finish_call(uuid),public.ping_call(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.expire_my_calls(), public.start_call(uuid,text), public.respond_call(uuid,boolean), public.finish_call(uuid),public.ping_call(uuid) TO authenticated;