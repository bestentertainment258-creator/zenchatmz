
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text unique,
  avatar_url text,
  bio text not null default '',
  city text not null default '',
  onboarded boolean not null default false,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username is null or username ~ '^[a-z0-9_.]{3,24}$'),
  constraint full_name_len check (char_length(full_name) <= 80),
  constraint bio_len check (char_length(bio) <= 200),
  constraint city_len check (char_length(city) <= 80)
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create table public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null default '',
  phone text,
  age int,
  updated_at timestamptz not null default now(),
  constraint phone_format check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  constraint age_range check (age is null or (age between 13 and 120))
);
grant select, insert, update on public.profile_private to authenticated;
grant all on public.profile_private to service_role;
alter table public.profile_private enable row level security;
create policy "own private read" on public.profile_private for select to authenticated using (user_id = auth.uid());
create policy "own private insert" on public.profile_private for insert to authenticated with check (user_id = auth.uid());
create policy "own private update" on public.profile_private for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create trigger profile_private_touch before update on public.profile_private for each row execute function public.touch_updated_at();

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'roxo',
  dark_mode boolean not null default false,
  language text not null default 'pt',
  read_receipts boolean not null default true,
  show_online boolean not null default true,
  contact_sync_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint theme_values check (theme in ('roxo','azul','laranja','escuro','verde','rosa'))
);
grant select, insert, update on public.user_settings to authenticated;
grant all on public.user_settings to service_role;
alter table public.user_settings enable row level security;
create policy "own settings read" on public.user_settings for select to authenticated using (user_id = auth.uid());
create policy "own settings insert" on public.user_settings for insert to authenticated with check (user_id = auth.uid());
create policy "own settings update" on public.user_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  messages boolean not null default true,
  groups boolean not null default true,
  moments boolean not null default true,
  calls boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;
alter table public.notification_preferences enable row level security;
create policy "own notif read" on public.notification_preferences for select to authenticated using (user_id = auth.uid());
create policy "own notif insert" on public.notification_preferences for insert to authenticated with check (user_id = auth.uid());
create policy "own notif update" on public.notification_preferences for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.blocked_users (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint no_self_block check (blocker_id <> blocked_id)
);
create index blocked_users_blocked_idx on public.blocked_users(blocked_id);
grant select, insert, delete on public.blocked_users to authenticated;
grant all on public.blocked_users to service_role;
alter table public.blocked_users enable row level security;
create policy "own blocks read" on public.blocked_users for select to authenticated using (blocker_id = auth.uid());
create policy "own blocks insert" on public.blocked_users for insert to authenticated with check (blocker_id = auth.uid());
create policy "own blocks delete" on public.blocked_users for delete to authenticated using (blocker_id = auth.uid());

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocked_users
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

create or replace function public.email_confirmed() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null);
$$;

create policy "profiles readable" on public.profiles for select to authenticated
  using (id = auth.uid() or (public.email_confirmed() and not public.is_blocked_between(auth.uid(), id)));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.profile_private (user_id, email) values (new.id, coalesce(new.email, '')) on conflict do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  title text,
  avatar_url text,
  description text,
  dm_key text unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
grant select on public.conversations to authenticated;
grant all on public.conversations to service_role;
alter table public.conversations enable row level security;

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member',
  archived boolean not null default false,
  muted boolean not null default false,
  last_read_at timestamptz not null default now(),
  last_delivered_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id),
  constraint role_values check (role in ('member','admin'))
);
create index conversation_members_user_idx on public.conversation_members(user_id);
grant select, update on public.conversation_members to authenticated;
grant all on public.conversation_members to service_role;
alter table public.conversation_members enable row level security;

create or replace function public.is_member(conv uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members where conversation_id = conv and user_id = uid);
$$;

create policy "members read conversations" on public.conversations for select to authenticated
  using (public.is_member(id, auth.uid()));
create policy "members read memberships" on public.conversation_members for select to authenticated
  using (public.is_member(conversation_id, auth.uid()));
create policy "own membership update" on public.conversation_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.guard_membership_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    new.role := old.role; new.conversation_id := old.conversation_id; new.user_id := old.user_id; new.joined_at := old.joined_at;
    if new.last_read_at > now() then new.last_read_at := now(); end if;
    if new.last_delivered_at > now() then new.last_delivered_at := now(); end if;
  end if;
  return new;
end; $$;
create trigger membership_guard before update on public.conversation_members
  for each row execute function public.guard_membership_update();

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'text',
  body text not null default '',
  reply_to_id uuid references public.messages(id) on delete set null,
  forwarded boolean not null default false,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint kind_values check (kind in ('text','image','video','file','audio')),
  constraint body_len check (char_length(body) <= 4000)
);
create index messages_conv_created_idx on public.messages(conversation_id, created_at desc);
grant select, insert, update on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  storage_path text not null,
  file_name text not null default '',
  mime_type text not null default '',
  size_bytes bigint not null default 0,
  duration_seconds numeric,
  created_at timestamptz not null default now()
);
create index message_attachments_msg_idx on public.message_attachments(message_id);
grant select, insert on public.message_attachments to authenticated;
grant all on public.message_attachments to service_role;
alter table public.message_attachments enable row level security;

create or replace function public.dm_partner(conv uuid, uid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select m.user_id from public.conversation_members m
  join public.conversations c on c.id = m.conversation_id
  where m.conversation_id = conv and m.user_id <> uid and c.is_group = false limit 1;
$$;

create policy "members read messages" on public.messages for select to authenticated
  using (public.is_member(conversation_id, auth.uid()));
create policy "members send messages" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_member(conversation_id, auth.uid())
    and not coalesce(public.is_blocked_between(auth.uid(), public.dm_partner(conversation_id, auth.uid())), false)
  );
create policy "sender edits messages" on public.messages for update to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

create or replace function public.guard_message_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.conversation_id := old.conversation_id; new.sender_id := old.sender_id;
    new.created_at := old.created_at; new.kind := old.kind; new.reply_to_id := old.reply_to_id; new.forwarded := old.forwarded;
    if old.deleted_at is not null then raise exception 'Mensagem apagada'; end if;
    if new.deleted_at is not null then
      new.deleted_at := now(); new.body := ''; new.edited_at := old.edited_at;
      delete from public.message_attachments where message_id = old.id;
    elsif new.body is distinct from old.body then
      if old.kind <> 'text' then raise exception 'Só mensagens de texto podem ser editadas'; end if;
      new.edited_at := now();
    end if;
  end if;
  return new;
end; $$;
create trigger message_guard before update on public.messages
  for each row execute function public.guard_message_update();

create or replace function public.message_inserted() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.edited_at := null; new.deleted_at := null;
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set archived = false
    where conversation_id = new.conversation_id and archived = true and muted = false;
  update public.conversation_members set last_read_at = new.created_at, last_delivered_at = new.created_at
    where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end; $$;
create trigger message_inserted before insert on public.messages
  for each row execute function public.message_inserted();

create policy "members read attachments" on public.message_attachments for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_member(m.conversation_id, auth.uid())));
create policy "sender adds attachments" on public.message_attachments for insert to authenticated
  with check (exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid()
    and split_part(storage_path, '/', 1) = m.conversation_id::text));

create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id),
  constraint emoji_len check (char_length(emoji) between 1 and 16)
);
grant select, insert, update, delete on public.message_reactions to authenticated;
grant all on public.message_reactions to service_role;
alter table public.message_reactions enable row level security;
create policy "members read reactions" on public.message_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_member(m.conversation_id, auth.uid())));
create policy "members react" on public.message_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.messages m where m.id = message_id and public.is_member(m.conversation_id, auth.uid())));
create policy "own reaction update" on public.message_reactions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own reaction delete" on public.message_reactions for delete to authenticated
  using (user_id = auth.uid());

create or replace function public.get_or_create_dm(other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k text; conv uuid;
begin
  if me is null or not public.email_confirmed() then raise exception 'Sessão necessária'; end if;
  if other = me then raise exception 'Não pode conversar consigo próprio'; end if;
  if not exists (select 1 from public.profiles where id = other and onboarded) then raise exception 'Utilizador não encontrado'; end if;
  if public.is_blocked_between(me, other) then raise exception 'Não é possível conversar com este utilizador'; end if;
  k := least(me::text, other::text) || ':' || greatest(me::text, other::text);
  select id into conv from public.conversations where dm_key = k;
  if conv is null then
    insert into public.conversations (is_group, dm_key, created_by) values (false, k, me) returning id into conv;
    insert into public.conversation_members (conversation_id, user_id) values (conv, me), (conv, other);
  end if;
  return conv;
end; $$;
revoke all on function public.get_or_create_dm(uuid) from public, anon;
grant execute on function public.get_or_create_dm(uuid) to authenticated;

create or replace function public.mark_delivered() returns void
language sql security definer set search_path = public as $$
  update public.conversation_members set last_delivered_at = now() where user_id = auth.uid();
$$;
revoke all on function public.mark_delivered() from public, anon;
grant execute on function public.mark_delivered() to authenticated;

create or replace function public.touch_last_seen() returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_seen_at = now() where id = auth.uid();
$$;
revoke all on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;

create table public.moments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  media_path text,
  text_content text not null default '',
  caption text not null default '',
  background text not null default 'roxo',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint moment_kind check (kind in ('text','image','video')),
  constraint moment_text_len check (char_length(text_content) <= 700),
  constraint moment_caption_len check (char_length(caption) <= 300)
);
create index moments_active_idx on public.moments(expires_at desc);
create index moments_author_idx on public.moments(author_id, created_at desc);
grant select, insert, delete on public.moments to authenticated;
grant all on public.moments to service_role;
alter table public.moments enable row level security;

create or replace function public.moment_insert_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  if new.kind = 'text' and char_length(trim(new.text_content)) = 0 then raise exception 'Escreva algo'; end if;
  if new.kind <> 'text' and (new.media_path is null or split_part(new.media_path, '/', 1) <> new.author_id::text) then
    raise exception 'Ficheiro inválido';
  end if;
  return new;
end; $$;
create trigger moment_insert_guard before insert on public.moments
  for each row execute function public.moment_insert_guard();

create policy "confirmed users read active moments" on public.moments for select to authenticated
  using (
    author_id = auth.uid()
    or (expires_at > now() and public.email_confirmed() and not public.is_blocked_between(auth.uid(), author_id))
  );
create policy "author publishes" on public.moments for insert to authenticated
  with check (author_id = auth.uid() and public.email_confirmed());
create policy "author deletes" on public.moments for delete to authenticated
  using (author_id = auth.uid());

create table public.moment_views (
  moment_id uuid not null references public.moments(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  constraint moment_views_unique unique (moment_id, viewer_id)
);
create index moment_views_moment_idx on public.moment_views(moment_id, viewed_at desc);
grant select on public.moment_views to authenticated;
grant all on public.moment_views to service_role;
alter table public.moment_views enable row level security;
create policy "author or viewer reads views" on public.moment_views for select to authenticated
  using (viewer_id = auth.uid() or exists (select 1 from public.moments m where m.id = moment_id and m.author_id = auth.uid()));

create or replace function public.record_moment_view(p_moment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); author uuid;
begin
  if me is null or not public.email_confirmed() then raise exception 'Sessão necessária'; end if;
  select author_id into author from public.moments where id = p_moment and expires_at > now();
  if author is null or author = me then return; end if;
  if public.is_blocked_between(me, author) then return; end if;
  insert into public.moment_views (moment_id, viewer_id) values (p_moment, me)
    on conflict (moment_id, viewer_id) do nothing;
end; $$;
revoke all on function public.record_moment_view(uuid) from public, anon;
grant execute on function public.record_moment_view(uuid) to authenticated;

create table public.moment_reactions (
  moment_id uuid not null references public.moments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (moment_id, user_id),
  constraint moment_emoji_len check (char_length(emoji) between 1 and 16)
);
grant select, insert, update, delete on public.moment_reactions to authenticated;
grant all on public.moment_reactions to service_role;
alter table public.moment_reactions enable row level security;
create policy "author or reactor reads reactions" on public.moment_reactions for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.moments m where m.id = moment_id and m.author_id = auth.uid()));
create policy "react to visible moments" on public.moment_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.moments m where m.id = moment_id and m.expires_at > now()
    and m.author_id <> auth.uid() and not public.is_blocked_between(auth.uid(), m.author_id)));
create policy "own moment reaction update" on public.moment_reactions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own moment reaction delete" on public.moment_reactions for delete to authenticated
  using (user_id = auth.uid());

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.message_reactions;
alter publication supabase_realtime add table public.conversation_members;
alter publication supabase_realtime add table public.moments;

create policy "avatars readable by signed-in users" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
create policy "avatar owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "chat media member read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and public.is_member(((storage.foldername(name))[1])::uuid, auth.uid()));
create policy "chat media member upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and public.is_member(((storage.foldername(name))[1])::uuid, auth.uid()));

create policy "moments media read" on storage.objects for select to authenticated
  using (bucket_id = 'moments' and exists (
    select 1 from public.moments m where m.media_path = storage.objects.name
      and (m.author_id = auth.uid() or (m.expires_at > now() and not public.is_blocked_between(auth.uid(), m.author_id)))));
create policy "moments media owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "moments media owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);
