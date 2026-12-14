CREATE TABLE public.message_pins (
 message_id uuid PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
 conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 pinned_by uuid NOT NULL REFERENCES public.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.message_pins TO authenticated;
GRANT ALL ON public.message_pins TO service_role;
ALTER TABLE public.message_pins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read pins" ON public.message_pins FOR SELECT TO authenticated USING (public.is_member(conversation_id, (select auth.uid())));
CREATE POLICY "Senders pin messages" ON public.message_pins FOR INSERT TO authenticated WITH CHECK (pinned_by = (select auth.uid()) AND (select public.email_confirmed()) AND public.can_send(conversation_id, (select auth.uid())) AND NOT coalesce(public.is_blocked_between((select auth.uid()), public.dm_partner(conversation_id, (select auth.uid()))), false));
CREATE POLICY "Senders unpin messages" ON public.message_pins FOR DELETE TO authenticated USING ((select public.email_confirmed()) AND public.can_send(conversation_id, (select auth.uid())) AND NOT coalesce(public.is_blocked_between((select auth.uid()), public.dm_partner(conversation_id, (select auth.uid()))), false));
CREATE INDEX message_pins_conversation_idx ON public.message_pins(conversation_id, created_at DESC);
CREATE INDEX message_pins_pinned_by_idx ON public.message_pins(pinned_by);
CREATE FUNCTION public.validate_message_pin() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.messages WHERE id = NEW.message_id AND conversation_id = NEW.conversation_id AND deleted_at IS NULL AND kind <> 'system') THEN
 RAISE EXCEPTION 'Mensagem indisponível para fixar';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_message_pin BEFORE INSERT ON public.message_pins FOR EACH ROW EXECUTE FUNCTION public.validate_message_pin();
CREATE FUNCTION public.chat_interaction_doorbell() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE conv uuid; mid uuid;
BEGIN
 IF TG_TABLE_NAME IN ('message_reactions', 'message_attachments') THEN
  IF TG_OP = 'DELETE' THEN mid := OLD.message_id; ELSE mid := NEW.message_id; END IF;
  SELECT conversation_id INTO conv FROM public.messages WHERE id = mid;
 ELSE
  IF TG_OP = 'DELETE' THEN conv := OLD.conversation_id; ELSE conv := NEW.conversation_id; END IF;
 END IF;
 IF conv IS NOT NULL THEN
  PERFORM realtime.send('{}'::jsonb, 'changed', 'chat:' || conv::text, true);
 END IF;
 RETURN NULL;
END; $$;
CREATE TRIGGER chat_messages_changed AFTER INSERT OR UPDATE OR DELETE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.chat_interaction_doorbell();
CREATE TRIGGER chat_reactions_changed AFTER INSERT OR UPDATE OR DELETE ON public.message_reactions FOR EACH ROW EXECUTE FUNCTION public.chat_interaction_doorbell();
CREATE TRIGGER chat_pins_changed AFTER INSERT OR DELETE ON public.message_pins FOR EACH ROW EXECUTE FUNCTION public.chat_interaction_doorbell();
CREATE TRIGGER chat_receipts_changed AFTER UPDATE OF last_read_at, last_delivered_at ON public.conversation_members FOR EACH ROW WHEN (OLD.last_read_at IS DISTINCT FROM NEW.last_read_at OR OLD.last_delivered_at IS DISTINCT FROM NEW.last_delivered_at) EXECUTE FUNCTION public.chat_interaction_doorbell();
CREATE TRIGGER chat_attachments_changed AFTER INSERT ON public.message_attachments FOR EACH ROW EXECUTE FUNCTION public.chat_interaction_doorbell();
CREATE POLICY "Participants receive chat updates" ON realtime.messages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.user_id = (select auth.uid()) AND realtime.topic() = 'chat:' || cm.conversation_id::text));