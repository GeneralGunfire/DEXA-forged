// Public-site copy. Plain words, British English. No figures, clients, partners or compliance claims appear here:
// the only list taken from a project file is the roadmap (src/data/roadmap.ts).

/** Add a public contact address here when one is agreed. While empty, no email link is shown. */
export const CONTACT_EMAIL = ''

export const NAV = [
  { title: 'The problem', href: '#problem' },
  { title: 'What DEXA does', href: '#what' },
  { title: 'How it works', href: '#how' },
  { title: 'Principles', href: '#principles' },
  { title: 'Who it is for', href: '#who' },
  { title: 'Roadmap', href: '#roadmap' },
]

export const PROBLEM = [
  { n: '01', title: 'Separate systems', text: 'Hospitals, clinics, pharmacies and laboratories each keep their own records, in their own systems, owned by different organisations.' },
  { n: '02', title: 'No shared view', text: 'A doctor seeing a patient for the first time often cannot see what other providers have already recorded.' },
  { n: '03', title: 'Different formats', text: 'The same fact, such as a diagnosis or a medicine, is written down differently in each system, so records do not line up on their own.' },
  { n: '04', title: 'Patients carry the gaps', text: 'People are left to repeat their history, carry paper, and hope nothing is missed.' },
]

export const WHAT = [
  { title: 'A gateway, not a new database', text: 'DEXA sits between independently owned systems and the people who need a joined-up view. Each system keeps its own data.' },
  { title: 'Pull-based', text: 'Information is fetched from the source when an authorised person asks for it. It is not copied into a central store.' },
  { title: 'A consolidated, consented view', text: 'What comes back is combined into one view, and only for the patient and purpose the patient has agreed to.' },
]

export const STEPS = [
  { n: '01', title: 'Connect', text: 'Each source system is connected through an adapter. The system stays where it is, under its owner’s control.' },
  { n: '02', title: 'Map', text: 'Each source’s fields and codes are mapped to one common, standards-based model, and the mapping is reviewed by people.' },
  { n: '03', title: 'Consolidate', text: 'When a request is made, results from the connected sources are matched to the right person and brought together.' },
  { n: '04', title: 'Access', text: 'An authorised user sees the combined view. Consent is checked first and every access is recorded.' },
]

export const PRINCIPLES = [
  { title: 'Consent and audit', text: 'Access depends on patient consent, and every access leaves a record that can be reviewed.' },
  { title: 'Honest disclosure', text: 'If a source cannot be reached, DEXA says so. It never presents a partial picture as a complete one.' },
  { title: 'POPIA-minded design', text: 'The design starts from the principles of South Africa’s data protection law: collect little, use it for a stated purpose, and keep it secure. This describes how DEXA is being designed. It is not a claim of compliance or certification.' },
  { title: 'AI only at build time', text: 'AI may help the team build and check mappings. It is never part of the live path that handles patient data.' },
]

export const WHO = [
  { n: '1', title: 'Doctors', text: 'First priority. A clinician should see a patient’s relevant history, with consent, at the point of care.', image: '/site/clinician.webp', alt: 'A doctor in scrubs working at a laptop in a consulting room', position: '40% 40%' },
  { n: '2', title: 'Patients', text: 'Second. People should be able to see who has accessed their information and decide what is shared.', image: '/site/patient-care.webp', alt: 'A nurse sharing a high five with a young patient in a wheelchair', position: '55% 40%' },
  { n: '3', title: 'Government analytics', text: 'Third. Once the first two work, anonymised, aggregate views could support planning and public-health analysis.', image: '/site/skyline.webp', alt: 'An aerial view of a South African city at dusk', position: '50% 50%' },
]

export const HERO_FRAMES = [
  { src: '/site/patient-care.webp', alt: 'A nurse sharing a high five with a young patient in a wheelchair', className: 'mk-f1', position: '55% 40%', priority: true },
  { src: '/site/ambulance.webp', alt: 'An ambulance seen from above on a tree-lined road, with paramedics beside a stretcher', className: 'mk-f2', position: '50% 50%', priority: true },
  { src: '/site/skyline.webp', alt: 'An aerial view of a South African city at dusk', className: 'mk-f3', position: '50% 50%', priority: false },
  { src: '/site/clinician.webp', alt: 'A doctor in scrubs working at a laptop in a consulting room', className: 'mk-f4', position: '40% 40%', priority: false },
]
