import type { Store } from '../types'
/** Signed-in users have a Supabase UUID; demo users have short ids like "andrew". */
export const isSignedIn = (s: Store) => /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(s.meId)
