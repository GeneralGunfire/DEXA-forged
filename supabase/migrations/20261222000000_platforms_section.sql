-- New Forge: Platforms section (planning, requirements, decisions, tracking). Planning text only: never patient data.
-- Same pattern as the gw_* tables: team read/add/edit through is_team(), no DELETE, the four forged_* triggers.
-- Unlike gw_*, DELETE and TRUNCATE are also revoked, and anon has no access at all.

create table public.platforms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  kind text not null default 'client' check (kind in ('core', 'client')),
  summary text not null default '' check (char_length(summary) <= 5000),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'built', 'paused')),
  position integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index platforms_name_key on public.platforms (lower(name));

create table public.platform_requirements (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms (id),
  area text not null check (area in ('identity_roles', 'consent', 'signing_keys', 'switchboard', 'audit', 'matching', 'api', 'ui', 'legal', 'security', 'other')),
  title text not null check (char_length(title) between 1 and 200),
  detail text not null default '' check (char_length(detail) <= 10000),
  kind text not null default 'requirement' check (kind in ('requirement', 'risk', 'question')),
  priority text not null default 'should' check (priority in ('must', 'should', 'could')),
  status text not null default 'proposed' check (status in ('proposed', 'agreed', 'done', 'dropped')),
  source_note text not null default '' check (char_length(source_note) <= 1000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index platform_requirements_platform_idx on public.platform_requirements (platform_id);

create table public.platform_decisions (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms (id),
  kind text not null default 'decision' check (kind in ('decision', 'question', 'blocker')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 10000),
  recommendation text not null default '' check (char_length(recommendation) <= 5000),
  for_whom text check (for_whom is null or for_whom in ('lawyer', 'clinician', 'tc', 'huzayfa', 'hospital', 'later')),
  status text not null default 'provisional',
  resolved_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A decision is provisional, agreed or superseded; a question or blocker is open or resolved.
  constraint platform_decisions_status_check check (
    (kind = 'decision' and status in ('provisional', 'agreed', 'superseded'))
    or (kind in ('question', 'blocker') and status in ('open', 'resolved'))
  )
);
create index platform_decisions_platform_idx on public.platform_decisions (platform_id);

create table public.platform_stages (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms (id),
  position integer not null default 0,
  title text not null check (char_length(title) between 1 and 200),
  goal text not null default '' check (char_length(goal) <= 5000),
  done_when text not null default '' check (char_length(done_when) <= 5000),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'done', 'blocked', 'dropped')),
  notes text not null default '' check (char_length(notes) <= 10000),
  completed_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index platform_stages_platform_idx on public.platform_stages (platform_id);

create table public.platform_progress (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms (id),
  happened_at timestamptz not null default now(),
  type text not null default 'Note' check (type in ('Action', 'Decision', 'Note', 'Error', 'Fix')),
  title text not null check (char_length(title) between 1 and 200),
  detail text not null default '' check (char_length(detail) <= 10000),
  author text not null default '' check (char_length(author) <= 100),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index platform_progress_platform_idx on public.platform_progress (platform_id, happened_at desc);

-- Access: row security on, team read/add/edit, nothing for anyone else, no delete or truncate.
do $$
declare t text;
begin
  foreach t in array array['platforms', 'platform_requirements', 'platform_decisions', 'platform_stages', 'platform_progress'] loop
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

-- Redaction guards: refuse text that looks like patient data, contact details, passwords or credentials.
create trigger forged_redact before insert or update on public.platforms for each row execute function public.forged_redaction_guard('name', 'summary');
create trigger forged_redact before insert or update on public.platform_requirements for each row execute function public.forged_redaction_guard('title', 'detail', 'source_note');
create trigger forged_redact before insert or update on public.platform_decisions for each row execute function public.forged_redaction_guard('title', 'body', 'recommendation');
create trigger forged_redact before insert or update on public.platform_stages for each row execute function public.forged_redaction_guard('title', 'goal', 'done_when', 'notes');
create trigger forged_redact before insert or update on public.platform_progress for each row execute function public.forged_redaction_guard('title', 'detail', 'author');

-- Dates set by the database, using the existing helpers (they only look at status, resolved_at and completed_at).
create trigger platform_decision_resolve before insert or update on public.platform_decisions for each row execute function public.gw_decision_resolve();
create trigger platform_stage_complete before insert or update on public.platform_stages for each row execute function public.gw_stage_complete();
