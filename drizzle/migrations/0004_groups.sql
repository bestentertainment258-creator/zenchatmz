
alter table public.conversations
  add column if not exists only_admins_send boolean not null default false,
  add column if not exists only_admins_edit boolean not null default false;
alter table public.conversations add constraint group_title_len check (title is null or char_length(title) <= 60);
alter table public.conversations add constraint group_description_len check (description is null or char_length(description) <= 300);

alter table public.messages drop constraint kind_values;
alter table public.messages add constraint kind_values check (kind = any (array['text','image','video','file','audio','system']));

create or replace function public.is_group_admin(conv uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = conv and m.user_id = uid and c.is_group and m.role = 'admin');
$$;

create or replace function public.can_send(conv uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = conv and m.user_id = uid and (not c.is_group or not c.only_admins_send or m.role = 'admin'));
$$;

drop policy if exists "members send messages" on public.messages;
create policy "members send messages" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and kind <> 'system'
    and public.can_send(conversation_id, auth.uid())
    and not coalesce(public.is_blocked_between(auth.uid(), public.dm_partner(conversation_id, auth.uid())), false)
  );

create or replace function public.group_system_message(conv uuid, actor uuid, txt text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.messages (conversation_id, sender_id, kind, body) values (conv, actor, 'system', left(txt, 4000));
end; $$;
revoke execute on function public.group_system_message(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.display_name(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(full_name), ''), 'Utilizador') from public.profiles where id = uid;
$$;

create or replace function public.create_group(p_title text, p_description text, p_members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); conv uuid; t text := trim(coalesce(p_title, '')); added int;
begin
  if me is null or not public.email_confirmed() then raise exception 'Sessão necessária'; end if;
  if char_length(t) < 1 or char_length(t) > 60 then raise exception 'O nome do grupo deve ter entre 1 e 60 caracteres'; end if;
  insert into public.conversations (is_group, title, description, created_by)
    values (true, t, nullif(trim(coalesce(p_description, '')), ''), me) returning id into conv;
  insert into public.conversation_members (conversation_id, user_id, role) values (conv, me, 'admin');
  insert into public.conversation_members (conversation_id, user_id, role)
    select distinct u, 'member' from unnest(coalesce(p_members, '{}')) u
    join public.profiles p on p.id = u and p.onboarded
    where u <> me and not public.is_blocked_between(me, u)
  on conflict do nothing;
  get diagnostics added = row_count;
  perform public.group_system_message(conv, me, public.display_name(me) || ' criou o grupo «' || t || '»');
  return conv;
end; $$;

create or replace function public.update_group_info(conv uuid, p_title text, p_description text, p_avatar text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.conversations; t text := trim(coalesce(p_title, ''));
begin
  select * into c from public.conversations where id = conv;
  if c.id is null or not c.is_group or not public.is_member(conv, me) then raise exception 'Grupo não encontrado'; end if;
  if c.only_admins_edit and not public.is_group_admin(conv, me) then raise exception 'Só os administradores podem editar o grupo'; end if;
  if char_length(t) < 1 or char_length(t) > 60 then raise exception 'O nome do grupo deve ter entre 1 e 60 caracteres'; end if;
  if p_avatar is not null and split_part(p_avatar, '/', 1) <> conv::text then raise exception 'Fotografia inválida'; end if;
  update public.conversations set title = t, description = nullif(trim(coalesce(p_description, '')), ''), avatar_url = p_avatar where id = conv;
  if t is distinct from c.title then
    perform public.group_system_message(conv, me, public.display_name(me) || ' mudou o nome do grupo para «' || t || '»');
  end if;
end; $$;

create or replace function public.set_group_permissions(conv uuid, p_only_admins_send boolean, p_only_admins_edit boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_admin(conv, auth.uid()) then raise exception 'Só os administradores podem mudar as permissões'; end if;
  update public.conversations set only_admins_send = p_only_admins_send, only_admins_edit = p_only_admins_edit where id = conv;
end; $$;

create or replace function public.add_group_members(conv uuid, p_members uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); names text; n int;
begin
  if not public.is_group_admin(conv, me) then raise exception 'Só os administradores podem adicionar participantes'; end if;
  with ins as (
    insert into public.conversation_members (conversation_id, user_id, role)
      select distinct u, 'member' from unnest(coalesce(p_members, '{}')) u
      join public.profiles p on p.id = u and p.onboarded
      where not public.is_blocked_between(me, u)
    on conflict do nothing returning user_id
  ) select string_agg(public.display_name(user_id), ', '), count(*) into names, n from ins;
  if n > 0 then perform public.group_system_message(conv, me, public.display_name(me) || ' adicionou ' || names); end if;
  return n;
end; $$;

create or replace function public.remove_group_member(conv uuid, uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not public.is_group_admin(conv, me) then raise exception 'Só os administradores podem remover participantes'; end if;
  if uid = me then raise exception 'Para sair use «Sair do grupo»'; end if;
  delete from public.conversation_members where conversation_id = conv and user_id = uid;
  if found then perform public.group_system_message(conv, me, public.display_name(me) || ' removeu ' || public.display_name(uid)); end if;
end; $$;

create or replace function public.set_group_admin(conv uuid, uid uuid, make_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not public.is_group_admin(conv, me) then raise exception 'Só os administradores podem mudar administradores'; end if;
  if uid = me and not make_admin and (select count(*) from public.conversation_members where conversation_id = conv and role = 'admin') < 2 then
    raise exception 'O grupo precisa de pelo menos um administrador';
  end if;
  update public.conversation_members set role = case when make_admin then 'admin' else 'member' end
    where conversation_id = conv and user_id = uid;
end; $$;

create or replace function public.leave_group(conv uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nxt uuid;
begin
  if not exists (select 1 from public.conversations where id = conv and is_group) or not public.is_member(conv, me) then
    raise exception 'Grupo não encontrado';
  end if;
  perform public.group_system_message(conv, me, public.display_name(me) || ' saiu do grupo');
  delete from public.conversation_members where conversation_id = conv and user_id = me;
  if not exists (select 1 from public.conversation_members where conversation_id = conv) then
    delete from public.conversations where id = conv;
    return;
  end if;
  if not exists (select 1 from public.conversation_members where conversation_id = conv and role = 'admin') then
    select user_id into nxt from public.conversation_members where conversation_id = conv order by joined_at limit 1;
    update public.conversation_members set role = 'admin' where conversation_id = conv and user_id = nxt;
  end if;
end; $$;

create or replace function public.delete_group(conv uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_admin(conv, auth.uid()) then raise exception 'Só os administradores podem eliminar o grupo'; end if;
  delete from public.conversations where id = conv and is_group;
end; $$;

create or replace function public.group_members(conv uuid)
returns table (user_id uuid, role text, joined_at timestamptz, full_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, m.joined_at, p.full_name, p.avatar_url
  from public.conversation_members m join public.profiles p on p.id = m.user_id
  where m.conversation_id = conv and public.is_member(conv, auth.uid())
  order by (m.role = 'admin') desc, p.full_name;
$$;

drop function if exists public.my_conversations();
create function public.my_conversations()
returns table (conversation_id uuid, is_group boolean, title text, other_user_id uuid, archived boolean, muted boolean,
  last_message_at timestamptz, last_body text, last_kind text, last_sender_id uuid, last_deleted boolean, unread_count bigint, group_avatar text)
language sql stable security definer set search_path = public as $$
  select c.id, c.is_group, c.title,
    case when c.is_group then null else
      (select m2.user_id from public.conversation_members m2 where m2.conversation_id = c.id and m2.user_id <> auth.uid() limit 1) end,
    me.archived, me.muted, c.last_message_at,
    lm.body, lm.kind, lm.sender_id, lm.deleted_at is not null,
    (select count(*) from public.messages x where x.conversation_id = c.id and x.created_at > me.last_read_at
       and x.sender_id <> auth.uid() and x.deleted_at is null and x.kind <> 'system'),
    c.avatar_url
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  left join lateral (
    select body, kind, sender_id, deleted_at from public.messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) lm on true
  where me.user_id = auth.uid() and (lm.kind is not null or c.created_by = auth.uid() or c.is_group)
  order by c.last_message_at desc;
$$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations') then
    alter publication supabase_realtime add table public.conversations;
  end if;
end $$;
