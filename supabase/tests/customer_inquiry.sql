\set ON_ERROR_STOP on

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

CREATE TABLE public.businesses (id uuid PRIMARY KEY);
CREATE TABLE public.user_businesses (user_id uuid NOT NULL, business_id uuid NOT NULL);
CREATE TABLE public.profiles (id uuid PRIMARY KEY, is_admin boolean NOT NULL);
CREATE TABLE public.chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL,
  visitor_name text, visitor_email text, visitor_phone text,
  status text NOT NULL DEFAULT 'active', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.chat_conversations(id),
  sender text NOT NULL, text text NOT NULL CHECK (text <> 'reject-message')
);
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.user_businesses, public.profiles, public.chat_conversations, public.chat_messages TO authenticated;
GRANT INSERT ON public.chat_messages TO authenticated;
CREATE POLICY own_memberships ON public.user_businesses FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY own_profile ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());
CREATE POLICY admin_conversations ON public.chat_conversations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin));
CREATE POLICY admin_messages ON public.chat_messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chat_conversations c JOIN public.profiles p ON p.id = auth.uid() AND p.is_admin
    WHERE c.id = chat_messages.conversation_id
  ));
CREATE POLICY admin_insert_messages ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin));

\i /pilot/20261125000000_customer_inquiry_pilot.sql

INSERT INTO public.businesses VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
INSERT INTO public.profiles VALUES
  ('11111111-1111-4111-8111-111111111111', false),
  ('22222222-2222-4222-8222-222222222222', false),
  ('33333333-3333-4333-8333-333333333333', true);
INSERT INTO public.user_businesses VALUES
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
INSERT INTO public.customer_chat_pilots (id, business_id, hostname, enabled) VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a.example.com', true),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b.example.com', true),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'disabled.example.com', false);
INSERT INTO public.chat_conversations (id, session_id)
VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', gen_random_uuid());
INSERT INTO public.chat_messages (conversation_id, sender, text)
VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'customer', 'public website chat');

SET ROLE service_role;
SELECT public.create_customer_inquiry('aaaaaaaa-0000-4000-8000-000000000001', 'a.example.com', '', 'a@example.com', '', 'business A');
SELECT public.create_customer_inquiry('bbbbbbbb-0000-4000-8000-000000000002', 'b.example.com', '', 'b@example.com', '', 'business B');
DO $$ BEGIN
  BEGIN
    PERFORM public.create_customer_inquiry('aaaaaaaa-0000-4000-8000-000000000003', 'disabled.example.com', '', 'x@example.com', '', 'disabled');
    RAISE EXCEPTION 'disabled pilot accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Customer chat pilot is unavailable' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.create_customer_inquiry('aaaaaaaa-0000-4000-8000-000000000001', 'wrong.example.com', '', 'x@example.com', '', 'wrong host');
    RAISE EXCEPTION 'wrong host accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Customer chat pilot is unavailable' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.create_customer_inquiry('aaaaaaaa-0000-4000-8000-000000000001', 'a.example.com', '', 'x@example.com', '', 'reject-message');
    RAISE EXCEPTION 'invalid message accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.chat_conversations) <> 3 THEN RAISE EXCEPTION 'failed save left an orphan conversation'; END IF;
END $$;

SET ROLE authenticated;
SET request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.chat_conversations) <> 1 THEN RAISE EXCEPTION 'business A conversation isolation failed'; END IF;
  IF (SELECT count(*) FROM public.chat_messages) <> 1 OR NOT EXISTS (SELECT 1 FROM public.chat_messages WHERE text = 'business A') THEN
    RAISE EXCEPTION 'business A message isolation failed';
  END IF;
  IF has_table_privilege('authenticated', 'public.customer_chat_pilots', 'SELECT') THEN RAISE EXCEPTION 'pilot configuration exposed'; END IF;
  IF has_function_privilege('authenticated', 'public.create_customer_inquiry(uuid,text,text,text,text,text)', 'EXECUTE') THEN RAISE EXCEPTION 'inquiry RPC exposed'; END IF;
  BEGIN
    INSERT INTO public.chat_messages (conversation_id, sender, text)
    SELECT id, 'human', 'unauthorized reply' FROM public.chat_conversations LIMIT 1;
    RAISE EXCEPTION 'member message insert was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
SET request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.chat_conversations) <> 1 THEN RAISE EXCEPTION 'business B conversation isolation failed'; END IF;
  IF (SELECT count(*) FROM public.chat_messages) <> 1 OR NOT EXISTS (SELECT 1 FROM public.chat_messages WHERE text = 'business B') THEN
    RAISE EXCEPTION 'business B message isolation failed';
  END IF;
END $$;
SET request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.chat_conversations) <> 3 OR (SELECT count(*) FROM public.chat_messages) <> 3 THEN
    RAISE EXCEPTION 'administrator chat access changed';
  END IF;
END $$;
RESET ROLE;
