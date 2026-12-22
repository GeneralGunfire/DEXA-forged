import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'

export type Session = {
  id: string; title: string; owner_id: string; status: 'live' | 'completed'
  platform_id: string | null; started_at: string; ended_at: string | null
}
export type MindMap = {
  id: string; title: string; url: string; kind: 'whiteboard' | 'other'; notes: string
  platform_id: string | null; session_id: string | null; is_current: boolean; created_at: string
}

const SESSION_COLS = 'id, title, owner_id, status, platform_id, started_at, ended_at'

export const useSessions = () =>
  useLoad<Session[]>(async () => unwrap<Session[]>(await supabase.from('screen_sessions').select(SESSION_COLS).order('started_at', { ascending: false }).limit(100)) ?? [])

export const useSession = (id: string) =>
  useLoad<Session | null>(async () => {
    const { data, error } = await supabase.from('screen_sessions').select(SESSION_COLS).eq('id', id).maybeSingle()
    if (error) throw error
    return (data as Session | null) ?? null
  }, [id])

export const useMindMaps = () =>
  useLoad<MindMap[]>(async () => unwrap<MindMap[]>(await supabase.from('mind_maps').select('*').order('created_at', { ascending: false }).limit(1000)) ?? [])

export async function createSession(title: string, platformId: string | null): Promise<string> {
  const row = unwrap(await supabase.from('screen_sessions').insert({ title, platform_id: platformId }).select('id').single()) as { id: string } | null
  if (!row) throw new Error('The session was not created.')
  return row.id
}

export async function endSession(id: string) {
  unwrap(await supabase.from('screen_sessions').update({ status: 'completed', ended_at: new Date().toISOString() }).eq('id', id))
}

/** Where a whiteboard link may point. Any https address is accepted; whiteboards made in Claude are on claude.ai. */
export const isLink = (v: string) => /^https:\/\/[^\s]+$/i.test(v.trim()) && v.trim().length <= 500
