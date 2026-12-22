// Types and helpers for the Platforms section (planning and tracking for the DEXA platforms). Plain descriptions only: never patient data.
import { useCallback, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'

export const PLATFORM_KINDS = ['core', 'client'] as const
export type PlatformKind = (typeof PLATFORM_KINDS)[number]
export const KIND_NAME: Record<PlatformKind, string> = { core: 'Shared core', client: 'Client platform' }

export const PLATFORM_STATUSES = ['planned', 'in_progress', 'built', 'paused'] as const
export type PlatformStatus = (typeof PLATFORM_STATUSES)[number]
export const PLATFORM_STATUS_LABEL: Record<PlatformStatus, string> = { planned: 'Planned', in_progress: 'In progress', built: 'Built', paused: 'Paused' }
export const SECTIONS = ['core', 'hospitals', 'practices', 'pharmacies', 'patients', 'administration', 'other'] as const
export type Section = (typeof SECTIONS)[number]
export const SECTION_LABEL: Record<Section, string> = {
  core: 'Shared core', hospitals: 'Hospitals', practices: 'Practices', pharmacies: 'Pharmacies', patients: 'Patients', administration: 'Administration', other: 'Other',
}
/** The section a platform sits in; platforms saved before sections existed count as Other. */
export const sectionOf = (p: { section?: string | null }): Section => (SECTIONS as readonly string[]).includes(p.section ?? '') ? (p.section as Section) : 'other'
export type Platform = { id: string; name: string; kind: PlatformKind; section?: Section; summary: string; status: PlatformStatus; position: number; created_at: string }

export const AREAS = ['identity_roles', 'organisations', 'enrolment', 'consent', 'emergency_access', 'withheld_info', 'settings', 'signing_keys', 'switchboard', 'audit', 'matching', 'api', 'ui', 'legal', 'security', 'other'] as const
export type Area = (typeof AREAS)[number]
export const AREA_LABEL: Record<Area, string> = {
  identity_roles: 'Identity and roles', organisations: 'Organisations and verification', enrolment: 'Patient enrolment', consent: 'Consent',
  emergency_access: 'Emergency access', withheld_info: 'Withheld information', settings: 'Settings', signing_keys: 'Signing and keys', switchboard: 'Switchboard', audit: 'Audit', matching: 'Matching',
  api: 'API', ui: 'User interface', legal: 'Legal', security: 'Security', other: 'Other',
}
export const REQ_KINDS = ['requirement', 'risk', 'question'] as const
export type ReqKind = (typeof REQ_KINDS)[number]
export const PRIORITIES = ['must', 'should', 'could'] as const
export type Priority = (typeof PRIORITIES)[number]
export const REQ_STATUSES = ['proposed', 'agreed', 'done', 'dropped'] as const
export type ReqStatus = (typeof REQ_STATUSES)[number]
export type Req = {
  id: string; platform_id: string; area: Area; title: string; detail: string; kind: ReqKind; priority: Priority; status: ReqStatus; source_note: string; created_at: string
}

export const FOR_WHOM = ['lawyer', 'clinician', 'tc', 'huzayfa', 'hospital', 'later'] as const
export type ForWhom = (typeof FOR_WHOM)[number]
export const FOR_WHOM_LABEL: Record<ForWhom, string> = { lawyer: 'Lawyer', clinician: 'Clinician', tc: 'TC', huzayfa: 'Huzayfa', hospital: 'Hospital', later: 'Later' }
export type DecKind = 'decision' | 'question' | 'blocker'
export const DECISION_STATUSES = ['provisional', 'agreed', 'superseded'] as const
export type Dec = {
  id: string; platform_id: string; kind: DecKind; title: string; body: string; recommendation: string; for_whom: ForWhom | null
  status: string; resolved_at: string | null; created_at: string
}

export const STAGE_STATUSES = ['planned', 'in_progress', 'done', 'blocked', 'dropped'] as const
export type StageStatus = (typeof STAGE_STATUSES)[number]
export const STAGE_STATUS_LABEL: Record<StageStatus, string> = { planned: 'Planned', in_progress: 'In progress', done: 'Done', blocked: 'Blocked', dropped: 'Dropped' }
export type PStage = {
  id: string; platform_id: string; position: number; title: string; goal: string; done_when: string; status: StageStatus; notes: string; completed_at: string | null
}

export const PROGRESS_TYPES = ['Action', 'Decision', 'Note', 'Error', 'Fix'] as const
export type ProgressType = (typeof PROGRESS_TYPES)[number]
export type PEntry = { id: string; platform_id: string; happened_at: string; type: ProgressType; title: string; detail: string; author: string }

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ')

/** All platforms, in the order they were put in. */
export function usePlatforms() {
  return useLoad<Platform[]>(async () => unwrap<Platform[]>(await supabase.from('platforms').select('*').order('position').order('created_at')) ?? [])
}

const KEY = 'forged_nf_platform'
const read = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }

/** Which platform the pages are showing ('' means all). The last choice is remembered on this device. */
export function usePlatformFilter() {
  const [value, setValue] = useState(read)
  const set = useCallback((v: string) => {
    setValue(v)
    try { localStorage.setItem(KEY, v) } catch { /* storage blocked: the choice just is not remembered */ }
  }, [])
  return [value, set] as const
}

export const GUIDE_KINDS = ['overview', 'features', 'users', 'workflow', 'how_used', 'limits'] as const
export type GuideKind = (typeof GUIDE_KINDS)[number]
export const GUIDE_LABEL: Record<GuideKind, string> = {
  overview: 'What it is', features: 'What it has', users: 'Who uses it', workflow: 'Workflow', how_used: 'How it is used', limits: 'Limits and rules',
}
export type PGuide = { id: string; platform_id: string; kind: GuideKind; title: string; body: string; position: number; updated_at: string }
