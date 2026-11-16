
-- Only complete_profile may flip onboarded; users cannot set it directly.
create or replace function public.guard_profile_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    new.id := old.id; new.onboarded := old.onboarded; new.created_at := old.created_at;
    if new.onboarded and (char_length(trim(new.full_name)) < 2 or new.avatar_url is null or char_length(trim(new.city)) < 2) then
      raise exception 'Nome, fotografia e cidade são obrigatórios';
    end if;
    if new.username is not null then new.username := lower(new.username); end if;
  end if;
  return new;
end; $$;
create trigger profile_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

create or replace function public.complete_profile(
  p_full_name text, p_avatar_path text, p_phone text, p_age int, p_city text
) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.email_confirmed() then raise exception 'Confirme o seu email primeiro'; end if;
  if char_length(trim(coalesce(p_full_name,''))) < 2 then raise exception 'Indique o nome completo'; end if;
  if p_avatar_path is null or split_part(p_avatar_path, '/', 1) <> me::text then raise exception 'Adicione uma fotografia de perfil'; end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Número de celular inválido'; end if;
  if p_age is null or p_age < 13 or p_age > 120 then raise exception 'Idade inválida'; end if;
  if char_length(trim(coalesce(p_city,''))) < 2 then raise exception 'Indique a cidade'; end if;
  update public.profiles set full_name = trim(p_full_name), avatar_url = p_avatar_path, city = trim(p_city), onboarded = true where id = me;
  insert into public.profile_private (user_id, phone, age) values (me, p_phone, p_age)
    on conflict (user_id) do update set phone = excluded.phone, age = excluded.age;
end; $$;
revoke all on function public.complete_profile(text, text, text, int, text) from public, anon;
grant execute on function public.complete_profile(text, text, text, int, text) to authenticated;
