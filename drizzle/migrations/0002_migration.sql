
create or replace function public.my_conversations()
returns table (
  conversation_id uuid,
  is_group boolean,
  title text,
  other_user_id uuid,
  archived boolean,
  muted boolean,
  last_message_at timestamptz,
  last_body text,
  last_kind text,
  last_sender_id uuid,
  last_deleted boolean,
  unread_count bigint
)
language sql stable security definer set search_path = public as $$
  select c.id, c.is_group, c.title,
    (select m2.user_id from public.conversation_members m2 where m2.conversation_id = c.id and m2.user_id <> auth.uid() limit 1),
    me.archived, me.muted, c.last_message_at,
    lm.body, lm.kind, lm.sender_id, lm.deleted_at is not null,
    (select count(*) from public.messages x where x.conversation_id = c.id and x.created_at > me.last_read_at and x.sender_id <> auth.uid() and x.deleted_at is null)
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  left join lateral (
    select body, kind, sender_id, deleted_at from public.messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) lm on true
  where me.user_id = auth.uid() and (lm.kind is not null or c.created_by = auth.uid())
  order by c.last_message_at desc;
$$;
revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;
