-- More platform entries: role views inside each setting app, and the supporting services. All provisional. Safe to run once.
insert into public.platforms (name, kind, section, summary, status, position) values
 ('Hospital: doctor view', 'client', 'hospitals', 'Provisional. The doctor role inside the hospital app, with its own information, formats and functions.', 'planned', 6),
 ('Hospital: nurse view', 'client', 'hospitals', 'Provisional. The nurse role inside the hospital app, with its own information, formats and functions.', 'planned', 7),
 ('Hospital: surgeon view', 'client', 'hospitals', 'Provisional. The surgeon role inside the hospital app, with its own information, formats and functions.', 'planned', 8),
 ('Practice: private practitioner view', 'client', 'practices', 'Provisional. The private practitioner role inside the private practice app.', 'planned', 9),
 ('Practice: administrator view', 'client', 'practices', 'Provisional. The practice administrator role inside the private practice app, including confirming staff accounts for the organisation.', 'planned', 10),
 ('Pharmacy: pharmacist view', 'client', 'pharmacies', 'Provisional. The pharmacist role inside the pharmacy app.', 'planned', 11),
 ('Laboratory platform', 'client', 'other', 'Provisional. A supporting service app, accepted in the settings list. Not final.', 'planned', 12),
 ('Radiology platform', 'client', 'other', 'Provisional. A supporting service app, accepted in the settings list. Not final.', 'planned', 13)
on conflict ((lower(name))) do nothing;
