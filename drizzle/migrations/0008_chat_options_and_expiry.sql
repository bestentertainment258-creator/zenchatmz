ALTER TABLE public.conversation_members
  ADD COLUMN disappearing_after integer NOT NULL DEFAULT 0
  CHECK (disappearing_after IN (0, 86400, 604800, 7776000));

ALTER TABLE public.messages ADD COLUMN expires_at timestamptz;

CREATE OR REPLACE FUNCTION public.apply_message_expiry() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ttl integer;
BEGIN
  SELECT disappearing_after INTO ttl
  FROM public.conversation_members
  WHERE conversation_id = NEW.conversation_id AND user_id = NEW.sender_id;
  IF coalesce(ttl, 0) > 0 THEN
    NEW.expires_at := now() + make_interval(secs => ttl);
  ELSE
    NEW.expires_at := NULL;
  END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER message_expiry_before_insert
BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.apply_message_expiry();

CREATE INDEX messages_expiry_idx ON public.messages(expires_at) WHERE expires_at IS NOT NULL;
