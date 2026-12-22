-- New Forge: documents for each platform. Files go in the existing forged-files bucket under platforms/. Never patient data.
create table public.platform_documents (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms (id),
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  document_date date not null default current_date,
  path text not null,
  mime text,
  size bigint,
  is_current boolean not null default true,
  replaces_id uuid references public.platform_documents (id),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index platform_documents_platform_idx on public.platform_documents (platform_id, created_at desc);

alter table public.platform_documents enable row level security;
create policy "team read" on public.platform_documents for select to authenticated using (public.is_team());
create policy "team add" on public.platform_documents for insert to authenticated with check (public.is_team());
create policy "team edit" on public.platform_documents for update to authenticated using (public.is_team()) with check (public.is_team());
revoke all on public.platform_documents from anon;
revoke delete, truncate on public.platform_documents from authenticated;
create trigger forged_no_delete before delete on public.platform_documents for each row execute function public.forged_block_change();
create trigger forged_touch before update on public.platform_documents for each row execute function public.forged_touch();
create trigger forged_log_changes after insert or update on public.platform_documents for each row execute function public.forged_change_log();
create trigger forged_redact before insert or update on public.platform_documents for each row execute function public.forged_redaction_guard('name', 'description');
