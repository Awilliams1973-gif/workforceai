-- Existing WorkforceAI website conversations remain unassigned and admin-only.
ALTER TABLE public.chat_conversations
  ADD COLUMN IF NOT EXISTS business_id uuid REFERENCES public.businesses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS chat_conversations_business_updated_idx
  ON public.chat_conversations (business_id, updated_at DESC)
  WHERE business_id IS NOT NULL;

CREATE TABLE public.customer_chat_pilots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  hostname text NOT NULL CHECK (hostname = lower(hostname) AND hostname ~ '^[a-z0-9.-]+$'),
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hostname)
);

ALTER TABLE public.customer_chat_pilots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_chat_pilots FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_chat_pilots TO service_role;

CREATE POLICY "Members can read their business conversations"
  ON public.chat_conversations FOR SELECT TO authenticated
  USING (business_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_businesses ub
    WHERE ub.user_id = (select auth.uid()) AND ub.business_id = chat_conversations.business_id
  ));

CREATE POLICY "Members can read their business chat messages"
  ON public.chat_messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chat_conversations c
    JOIN public.user_businesses ub ON ub.business_id = c.business_id
    WHERE c.id = chat_messages.conversation_id AND ub.user_id = (select auth.uid())
  ));

CREATE OR REPLACE FUNCTION public.create_customer_inquiry(
  p_pilot_id uuid,
  p_hostname text,
  p_name text,
  p_email text,
  p_phone text,
  p_message text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_business uuid;
  conversation_id uuid;
BEGIN
  SELECT business_id INTO target_business
  FROM public.customer_chat_pilots
  WHERE id = p_pilot_id AND enabled AND hostname = p_hostname
  FOR SHARE;

  IF target_business IS NULL THEN
    RAISE EXCEPTION 'Customer chat pilot is unavailable';
  END IF;

  INSERT INTO public.chat_conversations (business_id, session_id, visitor_name, visitor_email, visitor_phone, status)
  VALUES (target_business, gen_random_uuid(), NULLIF(p_name, ''), NULLIF(p_email, ''), NULLIF(p_phone, ''), 'active')
  RETURNING id INTO conversation_id;

  INSERT INTO public.chat_messages (conversation_id, sender, text)
  VALUES (conversation_id, 'customer', p_message);

  RETURN conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_customer_inquiry(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_customer_inquiry(uuid, text, text, text, text, text) TO service_role;
