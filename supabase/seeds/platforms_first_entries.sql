-- First entries for the Platforms section, from the planning so far. Run AFTER 20261222000300_platform_areas.sql. Safe to run once.
insert into public.platforms (name, kind, section, summary, status, position) values
 ('Shared core', 'core', 'core', 'The common services every platform uses: switchboard, request signer and key registry, consent, identity and sign-in, matching, audit.', 'planned', 1),
 ('Hospital platform', 'client', 'hospitals', 'Provisional. The app for people working in hospitals. The list of settings is not final.', 'planned', 2),
 ('Private practice platform', 'client', 'practices', 'Provisional. The app for private practices, including practice administrators. The list of settings is not final.', 'planned', 3),
 ('Pharmacy platform', 'client', 'pharmacies', 'Provisional. The app for pharmacies. The list of settings is not final.', 'planned', 4),
 ('Patient platform', 'client', 'patients', 'Provisional. The app for patients, with an account from the day they are enrolled at a DEXA practice.', 'planned', 5)
on conflict ((lower(name))) do nothing;

with p as (select id, name from public.platforms where name in ('Shared core', 'Patient platform')),
d(pf, kind, status, title, body, who) as (values
 ('Shared core','decision','agreed','The switchboard only routes and cannot read results','Results are later encrypted to the requesting DEXA service. Only the recipient key id field exists now. Decided 21 Dec.',null),
 ('Shared core','decision','agreed','Gateway calls are signed with Ed25519','No client certificates for now. Decided 21 Dec.',null),
 ('Shared core','decision','agreed','One active gateway per hospital','Decided 21 Dec.',null),
 ('Shared core','decision','agreed','DEXA signature over the consent references is the proof of consent','Whether a hospital must verify consent itself goes to the lawyer. Decided 21 Dec.',null),
 ('Shared core','decision','provisional','An account is approved only when the DEXA register check and the organisation administrator both agree','Provisional.',null),
 ('Shared core','decision','provisional','Approval is always by hand, never automatic','Provisional.',null),
 ('Shared core','decision','provisional','Organisations are verified through the gateway and legal setup; private practices need registration and legal proof first','Practices that cannot be checked through a large organisation must show registration and legal proof before DEXA approves them. Provisional.',null),
 ('Shared core','decision','provisional','One app per setting, plus one for patients','Another arrangement was also mentioned as possible. Provisional.',null),
 ('Shared core','decision','provisional','A person gets a separate entry for each organisation they work at','Provisional.',null),
 ('Shared core','decision','provisional','Two-step verification: confirm the practice first, then identity and role','Provisional.',null),
 ('Shared core','decision','provisional','Each role sees its own information, formats and functions, even within the same setting','Provisional.',null),
 ('Patient platform','decision','provisional','Patients are enrolled at a DEXA practice, with their account created on day one','A patient who is not at a DEXA practice has no reason to register. Provisional.',null),
 ('Patient platform','decision','provisional','Patients without a phone get a specialised card plus a PIN they set at enrolment','A lost card is renewed at the original practice. Provisional.',null),
 ('Shared core','decision','provisional','Consent covers a whole organisation treating team, for one visit or episode of care','The episode ends when the practice closes or at a time limit, whichever comes first. Provisional.',null),
 ('Shared core','decision','provisional','Emergency access is for clinical treating roles only, opens everything, and is triggered from that professional own page','It is not shown on every confirmation page. Provisional.',null),
 ('Shared core','decision','provisional','Emergency access needs a second clinician, with automatic DEXA approval if none is available','Lasts a few hours and can be closed manually, whichever comes first. Provisional.',null),
 ('Shared core','decision','provisional','Emergency access is given first and the reason is recorded afterwards','Provisional.',null),
 ('Shared core','decision','provisional','The ordinary part of a record opens immediately; the sensitive part follows the confirmation chain','Provisional.',null),
 ('Shared core','decision','provisional','The clinician sees a note that some information is withheld','Exact wording of the display to be confirmed. Provisional.',null),
 ('Shared core','question','open','DEXA legal role: responsible party or operator?','',  'lawyer'),
 ('Shared core','question','open','Must a hospital verify consent itself?','',  'lawyer'),
 ('Shared core','question','open','Is opening sensitive categories in an emergency lawful?','',  'lawyer'),
 ('Shared core','question','open','What is the legal minimum for the lighter read-only organisation agreement?','',  'lawyer'),
 ('Shared core','question','open','How are DEXA signing and recipient keys issued, held and rotated?','',  'tc'),
 ('Shared core','question','open','Where is the switchboard hosted: South African region, cloud or own hardware?','',  'tc'),
 ('Shared core','question','open','How long is the wait before the automatic emergency route?','',  'tc'),
 ('Shared core','question','open','What is the time limit for an episode of care?','',  'tc')
)
insert into public.platform_decisions (platform_id, kind, status, title, body, for_whom)
select p.id, d.kind, d.status, d.title, d.body, d.who from d join p on p.name = d.pf;

with p as (select id, name from public.platforms where name in ('Shared core', 'Patient platform')),
r(pf, area, kind, priority, title, detail, src) as (values
 ('Shared core','security','requirement','must','No patient-level data is stored centrally','Only aggregated counts for testing and training.','21 Dec brief'),
 ('Shared core','security','requirement','must','Everything health-related stays in South Africa','The Frankfurt Supabase project holds no health-adjacent data.','21 Dec brief'),
 ('Shared core','consent','requirement','must','Sensitive categories are withheld unless the request carries that category own consent','Mental health, HIV and STI, reproductive health, substance use, genetic, abuse and forensic.','21 Dec brief'),
 ('Shared core','identity_roles','requirement','should','Each role sees tailored information, formats and functions','Doctors, nurses, surgeons, pharmacists, practitioners and administrators differ, even in one setting.','Planning'),
 ('Shared core','organisations','requirement','must','Two-step verification: practice first, then identity and role','','Planning'),
 ('Shared core','organisations','requirement','must','Account approval is by hand and needs both the DEXA register check and the organisation administrator','','Planning'),
 ('Shared core','organisations','requirement','should','A person with several workplaces has a separate entry for each organisation','','Planning'),
 ('Patient platform','enrolment','requirement','must','Patients are enrolled at a DEXA practice and have an account from day one','The clinician registers the patient and a code goes to the patient device.','Planning'),
 ('Patient platform','enrolment','requirement','should','Patients without a phone use a specialised card and a PIN set at enrolment','A lost card is renewed at the original practice.','Planning'),
 ('Shared core','consent','requirement','must','Consent is per organisation treating team and per visit or episode of care','Ends when the practice closes or at the time limit, whichever comes first.','Planning'),
 ('Shared core','emergency_access','requirement','must','Emergency access: clinical roles only, second clinician, automatic DEXA fallback, closable','Triggered from the professional own page; reason recorded afterwards.','Planning'),
 ('Shared core','withheld_info','requirement','should','The clinician is shown that some information is withheld','Exact display to be confirmed.','Planning')
)
insert into public.platform_requirements (platform_id, area, kind, priority, status, title, detail, source_note)
select p.id, r.area, r.kind, r.priority, 'proposed', r.title, r.detail, r.src from r join p on p.name = r.pf;
