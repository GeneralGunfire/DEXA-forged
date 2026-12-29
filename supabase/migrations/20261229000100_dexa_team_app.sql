-- DEXA Team app: chat, voice and video calls, presence and team management.
-- Additive only: new dx_ tables, functions and policies. Existing Forged tables are not changed.
-- Same sign-in and team as Forged (public.team, public.is_team(), public.is_admin()); same profile pictures (member_profiles).

-- ------------------------------------------------------------------ members (extra details beside public.team)
create table if not exists public.dx_members (
  user_id uuid primary key references public.team(user_id) on delete cascade,
  phone text not null default '' check (length(phone) <= 30),
  title text not null default '' check (length(title) <= 60),
  department text not null default '' check (length(department) <= 60),
  bio text not null default '' check (length(bio) <= 300),
  active boolean not null default true,
  last_seen_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.dx_members (user_id) select user_id from public.team on conflict do nothing;

-- active team member: on the team and not switched off in team management
create or replace function public.dx_active() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team t left join public.dx_members m on m.user_id = t.user_id
                 where t.user_id = (select auth.uid()) and coalesce(m.active, true));
$$;

alter table public.dx_members enable row level security;
create policy "dx members read" on public.dx_members for select to authenticated using (public.is_team());
create policy "dx members own add" on public.dx_members for insert to authenticated with check (public.is_team() and user_id = (select auth.uid()));
create policy "dx members own edit" on public.dx_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- people may edit their own phone, bio and last seen; title, department and active belong to an admin
create or replace function public.dx_members_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() and (new.title is distinct from old.title or new.department is distinct from old.department or new.active is distinct from old.active) then
    raise exception 'Only an admin can change title, department or access';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger dx_members_guard before update on public.dx_members for each row execute function public.dx_members_guard();

-- ------------------------------------------------------------------ conversations
create table if not exists public.dx_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  title text not null default '' check (length(title) <= 80),
  about text not null default '' check (length(about) <= 300),
  direct_key text unique, -- the two user ids, sorted, for one-to-one chats
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create table if not exists public.dx_participants (
  conversation_id uuid not null references public.dx_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  pinned boolean not null default false,
  primary key (conversation_id, user_id)
);
create index if not exists dx_participants_user on public.dx_participants (user_id);

create or replace function public.dx_in(p_conv uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.dx_active() and exists (select 1 from public.dx_participants
    where conversation_id = p_conv and user_id = (select auth.uid()) and left_at is null);
$$;

create table if not exists public.dx_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.dx_conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id),
  kind text not null default 'text' check (kind in ('text', 'image', 'video', 'file', 'voice', 'call', 'system', 'link', 'event')),
  body text not null default '' check (length(body) <= 8000),
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint,
  meta jsonb not null default '{}'::jsonb,
  reply_to uuid references public.dx_messages(id),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index if not exists dx_messages_conv on public.dx_messages (conversation_id, created_at desc);

create table if not exists public.dx_reactions (
  message_id uuid not null references public.dx_messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji text not null check (length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

-- ------------------------------------------------------------------ calls
create table if not exists public.dx_calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.dx_conversations(id) on delete cascade,
  started_by uuid not null default auth.uid() references auth.users(id),
  media text not null check (media in ('voice', 'video')),
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'missed', 'declined')),
  started_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz
);
create index if not exists dx_calls_conv on public.dx_calls (conversation_id, started_at desc);
create table if not exists public.dx_call_participants (
  call_id uuid not null references public.dx_calls(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  declined boolean not null default false,
  primary key (call_id, user_id)
);

-- ------------------------------------------------------------------ row level security
alter table public.dx_conversations enable row level security;
alter table public.dx_participants enable row level security;
alter table public.dx_messages enable row level security;
alter table public.dx_reactions enable row level security;
alter table public.dx_calls enable row level security;
alter table public.dx_call_participants enable row level security;

create policy "dx conv read" on public.dx_conversations for select to authenticated using (public.dx_in(id));
create policy "dx conv edit" on public.dx_conversations for update to authenticated using (public.dx_in(id) and kind = 'group') with check (public.dx_in(id));

create policy "dx part read" on public.dx_participants for select to authenticated using (public.dx_in(conversation_id) or user_id = (select auth.uid()));
create policy "dx part own edit" on public.dx_participants for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "dx msg read" on public.dx_messages for select to authenticated using (public.dx_in(conversation_id));
create policy "dx msg send" on public.dx_messages for insert to authenticated with check (sender_id = (select auth.uid()) and public.dx_in(conversation_id) and kind <> 'system');
create policy "dx msg own edit" on public.dx_messages for update to authenticated using (sender_id = (select auth.uid())) with check (sender_id = (select auth.uid()));

create policy "dx react read" on public.dx_reactions for select to authenticated
  using (exists (select 1 from public.dx_messages m where m.id = message_id and public.dx_in(m.conversation_id)));
create policy "dx react add" on public.dx_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.dx_messages m where m.id = message_id and public.dx_in(m.conversation_id)));
create policy "dx react remove" on public.dx_reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy "dx call read" on public.dx_calls for select to authenticated using (public.dx_in(conversation_id));
create policy "dx call start" on public.dx_calls for insert to authenticated with check (started_by = (select auth.uid()) and public.dx_in(conversation_id));
create policy "dx call edit" on public.dx_calls for update to authenticated using (public.dx_in(conversation_id)) with check (public.dx_in(conversation_id));
create policy "dx callp read" on public.dx_call_participants for select to authenticated
  using (exists (select 1 from public.dx_calls c where c.id = call_id and public.dx_in(c.conversation_id)));
create policy "dx callp own add" on public.dx_call_participants for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.dx_calls c where c.id = call_id and public.dx_in(c.conversation_id)));
create policy "dx callp own edit" on public.dx_call_participants for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- the latest message moves its conversation to the top
create or replace function public.dx_touch_conv() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.dx_conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
create trigger dx_touch_conv after insert on public.dx_messages for each row execute function public.dx_touch_conv();

-- ------------------------------------------------------------------ actions (each checks who is asking)
create or replace function public.dx_system(p_conv uuid, p_body text, p_meta jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into public.dx_messages (conversation_id, sender_id, kind, body, meta) values (p_conv, auth.uid(), 'system', p_body, p_meta);
$$;
revoke all on function public.dx_system(uuid, text, jsonb) from public, anon, authenticated;

create or replace function public.dx_open_direct(p_other uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k text; c uuid;
begin
  if not public.dx_active() then raise exception 'Not an active team member'; end if;
  if p_other = me or not exists (select 1 from public.team where user_id = p_other) then raise exception 'Choose another team member'; end if;
  k := least(me::text, p_other::text) || ':' || greatest(me::text, p_other::text);
  select id into c from public.dx_conversations where direct_key = k;
  if c is null then
    insert into public.dx_conversations (kind, direct_key, created_by) values ('direct', k, me) returning id into c;
    insert into public.dx_participants (conversation_id, user_id) values (c, me), (c, p_other);
  end if;
  return c;
end $$;

create or replace function public.dx_create_group(p_title text, p_members uuid[], p_about text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c uuid;
begin
  if not public.dx_active() then raise exception 'Not an active team member'; end if;
  if length(trim(coalesce(p_title, ''))) = 0 then raise exception 'Give the group a name'; end if;
  insert into public.dx_conversations (kind, title, about, created_by) values ('group', left(trim(p_title), 80), left(coalesce(p_about, ''), 300), me) returning id into c;
  insert into public.dx_participants (conversation_id, user_id, role) values (c, me, 'owner');
  insert into public.dx_participants (conversation_id, user_id)
    select c, t.user_id from public.team t where t.user_id = any(p_members) and t.user_id <> me on conflict do nothing;
  perform public.dx_system(c, 'created the group');
  return c;
end $$;

create or replace function public.dx_add_people(p_conv uuid, p_members uuid[]) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.dx_in(p_conv) or (select kind from public.dx_conversations where id = p_conv) <> 'group' then raise exception 'Not allowed'; end if;
  insert into public.dx_participants (conversation_id, user_id)
    select p_conv, t.user_id from public.team t where t.user_id = any(p_members)
    on conflict (conversation_id, user_id) do update set left_at = null, joined_at = now();
  perform public.dx_system(p_conv, 'added people', jsonb_build_object('users', to_jsonb(p_members)));
end $$;

create or replace function public.dx_remove_person(p_conv uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not public.dx_in(p_conv) or (select kind from public.dx_conversations where id = p_conv) <> 'group' then raise exception 'Not allowed'; end if;
  if p_user <> me and not public.is_admin() and not exists (select 1 from public.dx_participants where conversation_id = p_conv and user_id = me and role = 'owner') then
    raise exception 'Only the group owner or an admin can remove people';
  end if;
  perform public.dx_system(p_conv, case when p_user = me then 'left the group' else 'removed someone' end, jsonb_build_object('user', p_user));
  update public.dx_participants set left_at = now() where conversation_id = p_conv and user_id = p_user;
end $$;

-- team management, admins only. The last admin cannot be removed or switched off.
create or replace function public.dx_admin_set_member(p_user uuid, p_display_name text, p_role text, p_title text, p_department text, p_phone text, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can manage the team'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Unknown role'; end if;
  if (p_role <> 'admin' or not p_active) and exists (select 1 from public.team where user_id = p_user and role = 'admin')
     and (select count(*) from public.team t join public.dx_members m using (user_id) where t.role = 'admin' and m.active and t.user_id <> p_user) = 0 then
    raise exception 'The team needs at least one active admin';
  end if;
  update public.team set display_name = coalesce(nullif(trim(p_display_name), ''), display_name), role = p_role where user_id = p_user;
  insert into public.dx_members (user_id) values (p_user) on conflict do nothing;
  update public.dx_members set title = left(coalesce(p_title, ''), 60), department = left(coalesce(p_department, ''), 60),
    phone = left(coalesce(p_phone, ''), 30), active = p_active where user_id = p_user;
end $$;

revoke all on function public.dx_open_direct(uuid), public.dx_create_group(text, uuid[], text), public.dx_add_people(uuid, uuid[]),
  public.dx_remove_person(uuid, uuid), public.dx_admin_set_member(uuid, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.dx_open_direct(uuid), public.dx_create_group(text, uuid[], text), public.dx_add_people(uuid, uuid[]),
  public.dx_remove_person(uuid, uuid), public.dx_admin_set_member(uuid, text, text, text, text, text, boolean) to authenticated;

-- admins add an existing login to the team by its email (the login itself is made in Supabase Authentication)
create or replace function public.dx_admin_add_member(p_email text, p_display_name text, p_role text default 'member')
returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can manage the team'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Unknown role'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'No login has that email yet. Create it in Supabase first (Authentication, Users).'; end if;
  if length(trim(coalesce(p_display_name, ''))) = 0 then raise exception 'Give the person a name'; end if;
  insert into public.team (user_id, display_name, role) values (u, trim(p_display_name), p_role)
    on conflict (user_id) do update set display_name = excluded.display_name, role = excluded.role;
  insert into public.dx_members (user_id) values (u) on conflict (user_id) do update set active = true;
  return u;
end $$;
revoke all on function public.dx_admin_add_member(text, text, text) from public, anon;
grant execute on function public.dx_admin_add_member(text, text, text) to authenticated;

-- ------------------------------------------------------------------ realtime
-- live data: new messages, calls and member changes (row level security applies to what each person receives)
do $$ declare t text; begin
  foreach t in array array['dx_messages', 'dx_reactions', 'dx_calls', 'dx_call_participants', 'dx_participants', 'dx_conversations', 'dx_members', 'member_profiles', 'team'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- private channels: "dexa:presence" for who is online, "dexa:call:<id>" for call signalling
create policy "dexa receive" on realtime.messages for select to authenticated using (
  realtime.messages.extension in ('broadcast', 'presence') and public.dx_active() and (
    realtime.topic() = 'dexa:presence'
    or (realtime.topic() like 'dexa:call:%' and exists (select 1 from public.dx_calls c
         where c.id::text = substr(realtime.topic(), length('dexa:call:') + 1) and public.dx_in(c.conversation_id)))));
create policy "dexa send" on realtime.messages for insert to authenticated with check (
  realtime.messages.extension in ('broadcast', 'presence') and public.dx_active() and (
    realtime.topic() = 'dexa:presence'
    or (realtime.topic() like 'dexa:call:%' and exists (select 1 from public.dx_calls c
         where c.id::text = substr(realtime.topic(), length('dexa:call:') + 1) and public.dx_in(c.conversation_id)))));

-- tighten who can call the helper functions (applied as a second step on 29 Dec)
revoke all on function public.dx_active(), public.dx_in(uuid) from public, anon;
grant execute on function public.dx_active(), public.dx_in(uuid) to authenticated;
revoke all on function public.dx_touch_conv() from public, anon, authenticated;
