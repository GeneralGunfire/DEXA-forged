// Public-site copy. British English, plain words. No invented statistics, customers, partners, pilots or compliance claims.
// The one figure on the page is in FACT below, with its source. Contact details are placeholders until they are filled in.

/** Fill these in. While CONTACT_EMAIL is empty the page shows the bracketed placeholder and no mail link. */
export const CONTACT_EMAIL = ''
export const CONTACT_PLACEHOLDER = '[contact email]'
export const CONTACT_PHONE = '[phone, optional]'

/** The only statistic on the page. Source: Parliamentary reply NW6279 (SA Connect Phase 2), page dated 5 January 2026, https://pmg.org.za/committee-question/35068/ */
export const FACT = {
  connected: '1,895',
  target: '4,232',
  text: 'health facilities connected to the national network under one strand of SA Connect, against a target of 4,232 by 2029.',
  source: 'Parliamentary reply NW6279, January 2026',
  href: 'https://pmg.org.za/committee-question/35068/',
}

export const NAV = [
  { title: 'Problem', href: '#problem' },
  { title: 'Solution', href: '#solution' },
  { title: 'How it works', href: '#how' },
  { title: 'Applications', href: '#applications' },
  { title: 'Vision', href: '#vision' },
  { title: 'Roadmap', href: '#roadmap' },
  { title: 'Contact', href: '#contact' },
]

export const SYSTEMS = ['Private hospitals', 'Provincial systems', 'Clinics', 'Medical schemes', 'Laboratories', 'Registries']

export const MATTERS = [
  { title: 'Continuity of care', text: 'A patient who moves between a clinic, a hospital and a pharmacy should not start from nothing each time.' },
  { title: 'Fewer repeated tests and lost records', text: 'When history cannot be seen, tests are repeated and records go missing. A joined-up view addresses that.' },
  { title: 'Faster, safer decisions', text: 'Allergies, current medicines and recent results are what a doctor needs first, not last.' },
  { title: 'Access across public and private care', text: 'People move between the two. Their information should be able to follow them, with their consent.' },
  { title: 'Better data for the health system', text: 'Consistent, de-identified information is the basis for planning that matches what is happening on the ground.' },
]

export const STEPS = [
  { title: 'Connect', text: 'Each system is linked through an adapter. It stays where it is, under its owner’s control.' },
  { title: 'Map', text: 'Fields and codes from every source are translated into one common, standards-based model. People review each mapping.' },
  { title: 'Consolidate', text: 'When an authorised request comes in, results are fetched live and brought together.' },
  { title: 'Access', text: 'The right person sees one view. Consent is checked first and every access is recorded.' },
]

export const DETAILS = [
  { title: 'Matching people across sources', text: 'The same person is recorded differently in different systems. DEXA matches identities across sources and shows how sure it is.' },
  { title: 'Duplicates and conflicts', text: 'When two sources disagree or repeat each other, both are kept and shown. Nothing is quietly dropped.' },
  { title: 'Consent and audit', text: 'Consent is checked before anything is returned, and every access leaves a record that can be reviewed.' },
  { title: 'Honest when a source is down', text: 'If a source cannot be reached, the view says so. It never presents a partial picture as a complete one.' },
]

export const TRUST = [
  { title: 'Consent and audit you can test', text: 'These are written as properties the system must satisfy, and checked, not promised in a brochure.' },
  { title: 'Designed for POPIA principles', text: 'Collect little, use it for a stated purpose, keep it secure. This describes the design. It is not a certification.' },
  { title: 'No central copy', text: 'Patient data is fetched from its source when asked for. DEXA does not build a national database.' },
  { title: 'AI stays out of the live path', text: 'AI may help the team draft and check mappings while DEXA is built. It never sits in the live data path and never sees real patient data.' },
  { title: 'People review every mapping', text: 'A mapping is only used once a person has checked it.' },
]

export type Tag = 'Vision' | 'Planned'
export const APPLICATIONS: { title: string; text: string; tag: Tag; first?: boolean }[] = [
  { title: 'Doctor platform', text: 'A single consented view of a patient’s history across providers. The first product.', tag: 'Planned', first: true },
  { title: 'Emergency and referral care', text: 'Critical history available when a patient arrives somewhere new.', tag: 'Vision' },
  { title: 'Chronic and long-term care', text: 'Continuity across clinics for programmes such as HIV and TB, with data gaps and duplicates handled.', tag: 'Vision' },
  { title: 'Patient access', text: 'People see and control their own health information through a patient app.', tag: 'Planned' },
  { title: 'Medical schemes and claims', text: 'Cleaner, faster verification across providers and schemes.', tag: 'Vision' },
  { title: 'Laboratory and pharmacy', text: 'Results and medicine information connected to the care record.', tag: 'Vision' },
  { title: 'Public-health analytics', text: 'De-identified, aggregate insight for planning and outbreak awareness.', tag: 'Planned' },
  { title: 'Research', text: 'De-identified data for health research, with consent and proper governance.', tag: 'Vision' },
  { title: 'Clinics with weak digital systems', text: 'A path to connect low-income and rural facilities.', tag: 'Vision' },
  { title: 'National digital-health direction', text: 'Alignment with national digital-health and NHI directions as they develop.', tag: 'Vision' },
]

export const VISION = [
  { title: 'South Africa', text: 'We are aiming for a national interoperability layer: one way for systems that already exist to be seen together, with consent.' },
  { title: 'SADC', text: 'Fragmented records are a shared problem across the region. The same approach could serve neighbouring countries.' },
  { title: 'The wider continent', text: 'The opportunity is a platform other health products build on, with several client platforms sharing one gateway.' },
]

export const SOURCES_SIMULATED = ['Hospital systems', 'Patient identity', 'Practitioner registry', 'Facility registry', 'Medical scheme', 'Laboratory', 'Code lists']

export const ROADMAP = [
  { stage: 'Done', items: ['Research', 'Data contract and identity model', 'Simulation environment'] },
  { stage: 'Next', items: ['Gateway build', 'Doctor platform', 'First pilot conversations'] },
  { stage: 'Later', items: ['Patient app', 'Analytics', 'Expansion'] },
]

export const LOOKING_FOR = [
  { title: 'Funding', text: 'To build the gateway and the first product properly.' },
  { title: 'Mentorship', text: 'From people who have built and run health technology.' },
  { title: 'Pilot facilities', text: 'Facilities willing to talk about a careful, consented pilot.' },
  { title: 'Clinical and legal advisers', text: 'To keep the design honest about care and about the law.' },
  { title: 'Technical talent', text: 'Engineers who care about safe, auditable systems.' },
]

export const PROBLEM = [
  { title: 'Separate systems, owned by different organisations' },
  { title: 'No shared view of a patient’s history' },
  { title: 'Different formats and identifiers in each system' },
  { title: 'Patients left to carry the gaps themselves' },
]
