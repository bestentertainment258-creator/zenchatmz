create or replace function public.conversation_peers(conv uuid)
returns table(user_id uuid, last_delivered_at timestamptz, last_read_at timestamptz)
language plpgsql stable security definer set search_path = public
as $$
declare me uuid := auth.uid(); my_receipts boolean;
begin
  if me is null or not public.is_member(conv, me) then return; end if;
  select coalesce(s.read_receipts, true) into my_receipts from public.user_settings s where s.user_id = me;
  my_receipts := coalesce(my_receipts, true);
  return query
    select m.user_id, m.last_delivered_at,
      case when my_receipts and coalesce(s.read_receipts, true) then m.last_read_at else null end
    from public.conversation_members m
    left join public.user_settings s on s.user_id = m.user_id
    where m.conversation_id = conv and m.user_id <> me;
end; $$;

revoke all on function public.conversation_peers(uuid) from public, anon;
grant execute on function public.conversation_peers(uuid) to authenticated;

create or replace function public.my_blocked_users()
returns table(id uuid, full_name text, avatar_url text, blocked_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select p.id, p.full_name, p.avatar_url, b.created_at
  from public.blocked_users b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

revoke all on function public.my_blocked_users() from public, anon;
grant execute on function public.my_blocked_users() to authenticated;