-- New Forge: Screen share sessions and Mind maps (links to whiteboards). Never patient data.
-- Screen pictures and drawings travel directly between the two browsers (peer to peer) and are never stored.
-- The database only holds who is in which session and the links to whiteboards.

create table public.screen_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  owner_id uuid not null default auth.uid(),
  status text not null default 'live' check (status in ('live', 'completed')),
  platform_id uuid references public.platforms (id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index screen_sessions_status_idx on public.screen_sessions (status, started_at desc);

create table public.mind_maps (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  url text not null check (url ~ '^https://' and char_length(url) <= 500),
  kind text not null default 'whiteboard' check (kind in ('whiteboard', 'other')),
  notes text not null default '' check (char_length(notes) <= 2000),
  platform_id uuid references public.platforms (id),
  session_id uuid references public.screen_sessions (id),
  is_current boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index mind_maps_platform_idx on public.mind_maps (platform_id, created_at desc);
create index mind_maps_session_idx on public.mind_maps (session_id);

do $$
declare t text;
begin
  foreach t in array array['screen_sessions', 'mind_maps'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "team read" on public.%I for select to authenticated using (public.is_team())', t);
    execute format('create policy "team add" on public.%I for insert to authenticated with check (public.is_team())', t);
    execute format('create policy "team edit" on public.%I for update to authenticated using (public.is_team()) with check (public.is_team())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke delete, truncate on public.%I from authenticated', t);
    execute format('create trigger forged_no_delete before delete on public.%I for each row execute function public.forged_block_change()', t);
    execute format('create trigger forged_touch before update on public.%I for each row execute function public.forged_touch()', t);
    execute format('create trigger forged_log_changes after insert or update on public.%I for each row execute function public.forged_change_log()', t);
  end loop;
end $$;

create trigger forged_redact before insert or update on public.screen_sessions for each row execute function public.forged_redaction_guard('title');
create trigger forged_redact before insert or update on public.mind_maps for each row execute function public.forged_redaction_guard('title', 'notes');

-- Live signalling for a session (who is here, and the set-up messages for the direct connection).
-- Only team members, only for a session that is still live, only on topics named forged:session:<id>.
-- Nothing else uses Realtime in this project, so these are the only policies on realtime.messages.
create policy "forged session receive" on realtime.messages for select to authenticated
  using (
    public.is_team()
    and realtime.messages.extension in ('broadcast', 'presence')
    and realtime.topic() like 'forged:session:%'
    and exists (
      select 1 from public.screen_sessions s
      where s.id::text = substr(realtime.topic(), length('forged:session:') + 1) and s.status = 'live'
    )
  );
create policy "forged session send" on realtime.messages for insert to authenticated
  with check (
    public.is_team()
    and realtime.messages.extension in ('broadcast', 'presence')
    and realtime.topic() like 'forged:session:%'
    and exists (
      select 1 from public.screen_sessions s
      where s.id::text = substr(realtime.topic(), length('forged:session:') + 1) and s.status = 'live'
    )
  );
