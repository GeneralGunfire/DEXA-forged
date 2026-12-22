-- New Forge: more requirement areas, for what has been discussed so far (organisations, patient enrolment, emergency access, withheld information, settings).
alter table public.platform_requirements drop constraint platform_requirements_area_check;
alter table public.platform_requirements add constraint platform_requirements_area_check check (area in (
  'identity_roles', 'organisations', 'enrolment', 'consent', 'emergency_access', 'withheld_info', 'settings',
  'signing_keys', 'switchboard', 'audit', 'matching', 'api', 'ui', 'legal', 'security', 'other'));
