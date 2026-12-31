-- New Forge, Platforms > System map: every running piece of DEXA (apps, services, databases, the website), where it runs, its
-- port, what it keeps and what it never keeps. Plain descriptions only: never patient data, secrets or connection strings.
create table public.platform_components (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid references public.platforms (id),
  name text not null check (char_length(name) between 1 and 200),
  kind text not null check (kind in ('app', 'service', 'database', 'website', 'gateway', 'tool')),
  runs_on text not null default '' check (char_length(runs_on) <= 200),
  port text not null default '' check (char_length(port) <= 40),
  start_with text not null default '' check (char_length(start_with) <= 200),
  purpose text not null default '' check (char_length(purpose) <= 2000),
  keeps text not null default '' check (char_length(keeps) <= 2000),
  never_keeps text not null default '' check (char_length(never_keeps) <= 2000),
  status text not null default 'built' check (status in ('planned', 'in_progress', 'built', 'paused')),
  position integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index platform_components_pos_idx on public.platform_components (position);

alter table public.platform_components enable row level security;
create policy "team read" on public.platform_components for select to authenticated using (public.is_team());
create policy "team add" on public.platform_components for insert to authenticated with check (public.is_team());
create policy "team edit" on public.platform_components for update to authenticated using (public.is_team()) with check (public.is_team());
create trigger forged_no_delete before delete on public.platform_components for each row execute function public.forged_block_change();
create trigger forged_touch before update on public.platform_components for each row execute function public.forged_touch();
create trigger forged_log_changes after insert or update on public.platform_components for each row execute function public.forged_change_log();
create trigger forged_redact before insert or update on public.platform_components for each row execute function public.forged_redaction_guard('name', 'purpose', 'keeps', 'never_keeps');
