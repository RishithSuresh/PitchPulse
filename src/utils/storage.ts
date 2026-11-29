import type {
  CaptainMode,
  DistributionMode,
  GeneratedResult,
  MatchEvent,
  PairRule,
  Player,
  SavedSquad,
  TeamBalanceMode,
} from '../types'

const STORAGE_KEY = 'kicksplit-state'
const HISTORY_KEY = 'kicksplit-history'
const SQUADS_KEY = 'kicksplit-squads'
const THEME_KEY = 'kicksplit-theme'

export type ThemeMode = 'light' | 'dark'

export function loadTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark') return stored
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark'
    }
  } catch {
    // Ignore storage access errors
  }
  return 'dark'
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Ignore storage access errors
  }
}

export interface StoredState {
  players: Player[]
  teamCount: number
  mode: DistributionMode
  playersPerTeam: number
  teamNames: string[]
  teamColors?: string[]
  balanceMode?: TeamBalanceMode
  matchName?: string
  matchDate?: string
  captainMode?: CaptainMode
  captainId?: string
  timerMinutes?: number
  constraints?: PairRule[]
  soundEnabled?: boolean
}

export interface MatchHistory {
  id: string
  name: string
  matchDate?: string
  date: string
  playerCount: number
  teamCount: number
  balanceMode?: TeamBalanceMode
  captainId?: string
  scores?: Record<string, number>
  events?: MatchEvent[]
  result: GeneratedResult
  players: Player[]
}

export function loadState(): StoredState | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? (JSON.parse(stored) as StoredState) : null
  } catch {
    return null
  }
}

export function saveState(state: StoredState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

export function clearState(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function loadHistory(): MatchHistory[] {
  try {
    const stored = localStorage.getItem(HISTORY_KEY)
    return stored ? (JSON.parse(stored) as MatchHistory[]) : []
  } catch {
    return []
  }
}

export function saveHistory(entry: MatchHistory): void {
  const history = [entry, ...loadHistory().filter((item) => item.id !== entry.id)].slice(0, 25)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
}

export function updateHistoryEntry(updated: MatchHistory): MatchHistory[] {
  const history = loadHistory().map((item) => (item.id === updated.id ? updated : item))
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  return history
}

export function removeHistory(id: string): void {
  localStorage.setItem(
    HISTORY_KEY,
    JSON.stringify(loadHistory().filter((item) => item.id !== id)),
  )
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY)
}

export function loadSquads(): SavedSquad[] {
  try {
    const stored = localStorage.getItem(SQUADS_KEY)
    return stored ? (JSON.parse(stored) as SavedSquad[]) : []
  } catch {
    return []
  }
}

export function saveSquad(squad: SavedSquad): SavedSquad[] {
  const squads = [squad, ...loadSquads().filter((item) => item.id !== squad.id)].slice(0, 15)
  localStorage.setItem(SQUADS_KEY, JSON.stringify(squads))
  return squads
}

export function removeSquad(id: string): SavedSquad[] {
  const squads = loadSquads().filter((item) => item.id !== id)
  localStorage.setItem(SQUADS_KEY, JSON.stringify(squads))
  return squads
}

export interface BackupData {
  version: 1
  exportedAt: string
  state: StoredState | null
  history: MatchHistory[]
  squads: SavedSquad[]
}

export function exportBackupJson(): string {
  const backup: BackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    state: loadState(),
    history: loadHistory(),
    squads: loadSquads(),
  }
  return JSON.stringify(backup, null, 2)
}

export function importBackupJson(raw: string): BackupData {
  const parsed = JSON.parse(raw) as Partial<BackupData>
  if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
    throw new Error('Invalid KickSplit backup file.')
  }
  if (parsed.state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed.state))
  }
  if (Array.isArray(parsed.history)) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(parsed.history.slice(0, 25)))
  }
  if (Array.isArray(parsed.squads)) {
    localStorage.setItem(SQUADS_KEY, JSON.stringify(parsed.squads.slice(0, 15)))
  }
  return {
    version: 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    state: loadState(),
    history: loadHistory(),
    squads: loadSquads(),
  }
}

export interface SharedDrawPayload {
  matchName: string
  matchDate: string
  captainId: string
  result: GeneratedResult
}

export function encodeSharePayload(payload: SharedDrawPayload): string {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeSharePayload(encoded: string): SharedDrawPayload | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const pad = base64.length % 4 ? '='.repeat(4 - (base64.length % 4)) : ''
    const binary = atob(base64 + pad)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    const json = new TextDecoder().decode(bytes)
    const parsed = JSON.parse(json) as SharedDrawPayload
    if (!parsed?.result?.teams || !Array.isArray(parsed.result.teams)) return null
    return parsed
  } catch {
    return null
  }
}
