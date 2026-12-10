-- Let admins delete any conversation and business members delete their own business's conversations.
-- chat_messages rows are removed by the ON DELETE CASCADE foreign key.
GRANT DELETE ON public.chat_conversations TO authenticated;

CREATE POLICY "Admins can delete chat conversations"
  ON public.chat_conversations FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.is_admin = true
  ));

CREATE POLICY "Members can delete their business conversations"
  ON public.chat_conversations FOR DELETE TO authenticated
  USING (business_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_businesses ub
    WHERE ub.user_id = (select auth.uid()) AND ub.business_id = chat_conversations.business_id
  ));
