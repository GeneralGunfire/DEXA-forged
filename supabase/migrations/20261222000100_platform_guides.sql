-- New Forge: what each finished platform has, its workflow and how it is used. Plain descriptions only: never patient data.
create table public.platform_guides (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms (id),
  kind text not null check (kind in ('overview', 'features', 'users', 'workflow', 'how_used', 'limits')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 10000),
  position integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index platform_guides_platform_idx on public.platform_guides (platform_id, position);

alter table public.platform_guides enable row level security;
create policy "team read" on public.platform_guides for select to authenticated using (public.is_team());
create policy "team add" on public.platform_guides for insert to authenticated with check (public.is_team());
create policy "team edit" on public.platform_guides for update to authenticated using (public.is_team()) with check (public.is_team());
revoke all on public.platform_guides from anon;
revoke delete, truncate on public.platform_guides from authenticated;
create trigger forged_no_delete before delete on public.platform_guides for each row execute function public.forged_block_change();
create trigger forged_touch before update on public.platform_guides for each row execute function public.forged_touch();
create trigger forged_log_changes after insert or update on public.platform_guides for each row execute function public.forged_change_log();
create trigger forged_redact before insert or update on public.platform_guides for each row execute function public.forged_redaction_guard('title', 'body');
