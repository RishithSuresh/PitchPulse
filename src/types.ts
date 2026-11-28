export type Position = 'GK' | 'DEF' | 'MID' | 'FWD'

export interface Player {
  id: string
  name: string
  rating: number
  active?: boolean
  quality?: 1 | 2 | 3 | 4 | 5
  skillRating?: number | null
  preferredPosition?: Position | string | null
}

export interface Team {
  id: string
  name: string
  players: Player[]
  captainId?: string | null
  color?: string
}

export type DistributionMode = 'auto' | 'custom'
export type TeamBalanceMode = 'random' | 'quality' | 'balanced'
export type CaptainMode = 'none' | 'before' | 'after' | 'random' | 'per-team'

export interface PairRule {
  id: string
  type: 'together' | 'apart'
  playerIds: [string, string]
}

export interface GeneratedResult {
  teams: Team[]
  unassigned: Player[]
}

export interface MatchEvent {
  id: string
  minute: number
  type: 'goal' | 'note'
  teamId: string
  teamName: string
  playerId?: string
  playerName?: string
}

export interface SavedSquad {
  id: string
  name: string
  updatedAt: string
  players: Player[]
}

export interface TeamBalanceStats {
  teamTotals: number[]
  teamAverages: number[]
  totalSpread: number
  avgSpread: number
  fairnessScore: number
  positionCounts: Array<Record<Position, number>>
}
