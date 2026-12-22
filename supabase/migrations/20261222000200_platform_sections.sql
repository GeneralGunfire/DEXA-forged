-- New Forge: each platform belongs to a section (shared core, hospitals, practices, pharmacies, patients, administration, other).
alter table public.platforms
  add column section text not null default 'other'
  check (section in ('core', 'hospitals', 'practices', 'pharmacies', 'patients', 'administration', 'other'));
