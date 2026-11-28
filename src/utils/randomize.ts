import type {
  DistributionMode,
  GeneratedResult,
  PairRule,
  Player,
  Position,
  Team,
  TeamBalanceMode,
  TeamBalanceStats,
} from '../types'

const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'FWD']

export const ratingValue = (player: Player): number =>
  typeof player.rating === 'number' && !Number.isNaN(player.rating)
    ? player.rating
    : (player.quality ?? 3) * 2

export const normalizePosition = (pos?: string | null): Position | null => {
  if (!pos) return null
  const upper = pos.trim().toUpperCase()
  return POSITIONS.includes(upper as Position) ? (upper as Position) : null
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

function countConstraintViolations(teams: Team[], rules: PairRule[]): number {
  if (!rules.length) return 0
  const teamOf = new Map<string, number>()
  teams.forEach((team, idx) => {
    team.players.forEach((p) => teamOf.set(p.id, idx))
  })
  let violations = 0
  for (const rule of rules) {
    const a = teamOf.get(rule.playerIds[0])
    const b = teamOf.get(rule.playerIds[1])
    if (a === undefined || b === undefined) continue
    if (rule.type === 'together' && a !== b) violations += 1
    if (rule.type === 'apart' && a === b) violations += 1
  }
  return violations
}

function teamSpread(teams: Team[]): number {
  const scores = teams.map((team) =>
    team.players.reduce((sum, item) => sum + ratingValue(item), 0),
  )
  return Math.max(...scores) - Math.min(...scores)
}

function positionSpreadPenalty(teams: Team[]): number {
  let penalty = 0
  for (const pos of POSITIONS) {
    const counts = teams.map(
      (team) => team.players.filter((p) => normalizePosition(p.preferredPosition) === pos).length,
    )
    const diff = Math.max(...counts) - Math.min(...counts)
    if (diff > 1) penalty += (diff - 1) * (pos === 'GK' ? 12 : 4)
    else if (diff === 1 && pos === 'GK') penalty += 2
  }
  return penalty
}

function optimizeTeamsBySwaps(
  teams: Team[],
  rules: PairRule[],
  balancePositions: boolean,
  balanceRatings: boolean,
): void {
  const objective = (): number => {
    let score = countConstraintViolations(teams, rules) * 1000
    if (balanceRatings) {
      const totals = teams.map((t) =>
        t.players.reduce((sum, p) => sum + ratingValue(p), 0),
      )
      const avgs = teams.map((t) =>
        t.players.length
          ? t.players.reduce((sum, p) => sum + ratingValue(p), 0) / t.players.length
          : 0,
      )
      score += (Math.max(...totals) - Math.min(...totals)) * 10
      score += (Math.max(...avgs) - Math.min(...avgs)) * 15
    }
    if (balancePositions) {
      score += positionSpreadPenalty(teams)
    }
    return score
  }

  let currentScore = objective()
  for (let pass = 0; pass < 40; pass += 1) {
    let improved = false
    for (let i = 0; i < teams.length; i += 1) {
      for (let j = i + 1; j < teams.length; j += 1) {
        const teamA = teams[i]
        const teamB = teams[j]
        for (let a = 0; a < teamA.players.length; a += 1) {
          for (let b = 0; b < teamB.players.length; b += 1) {
            const pA = teamA.players[a]
            const pB = teamB.players[b]
            teamA.players[a] = pB
            teamB.players[b] = pA
            const nextScore = objective()
            if (nextScore < currentScore - 1e-6) {
              currentScore = nextScore
              improved = true
            } else {
              teamA.players[a] = pA
              teamB.players[b] = pB
            }
          }
        }
      }
    }
    if (!improved) break
  }
}

export function generateTeams(
  players: Player[],
  teamCount: number,
  mode: DistributionMode,
  playersPerTeam?: number,
  teamNames: string[] = [],
  random: () => number = Math.random,
  balanceMode: TeamBalanceMode = 'random',
  constraints: PairRule[] = [],
): GeneratedResult {
  if (!Number.isInteger(teamCount) || teamCount < 2) {
    throw new Error('Choose at least 2 teams.')
  }
  if (players.length < teamCount) {
    throw new Error(`You need at least ${teamCount} players to create ${teamCount} teams.`)
  }
  if (mode === 'custom' && (!Number.isInteger(playersPerTeam) || (playersPerTeam ?? 0) < 1)) {
    throw new Error('Enter a valid number of players per team.')
  }

  const sizes =
    mode === 'auto'
      ? Array.from(
          { length: teamCount },
          (_, index) =>
            Math.floor(players.length / teamCount) + (index < players.length % teamCount ? 1 : 0),
        )
      : Array.from({ length: teamCount }, () => playersPerTeam as number)

  const teams: Team[] = sizes.map((_, index) => ({
    id: `team-${index + 1}`,
    name: teamNames[index]?.trim() || `Team ${index + 1}`,
    players: [],
  }))

  const capacity = sizes.reduce((total, size) => total + size, 0)

  if (balanceMode === 'random') {
    const shuffled = shuffle(players, random)
    let cursor = 0
    teams.forEach((team, index) => {
      team.players = shuffled.slice(cursor, cursor + sizes[index])
      cursor += team.players.length
    })
    if (constraints.length > 0) {
      optimizeTeamsBySwaps(teams, constraints, false, false)
    }
    return { teams, unassigned: shuffled.slice(cursor) }
  }

  const pool = shuffle(players, random)
  const selected = pool.slice(0, capacity)
  const unassigned = pool.slice(capacity)

  if (balanceMode === 'balanced') {
    const orderRank = (p: Player): number => {
      const pos = normalizePosition(p.preferredPosition)
      if (pos === 'GK') return 0
      if (pos === 'DEF') return 1
      if (pos === 'MID') return 2
      if (pos === 'FWD') return 3
      return 4
    }
    selected.sort((left, right) => {
      const posDiff = orderRank(left) - orderRank(right)
      if (posDiff !== 0) return posDiff
      return ratingValue(right) - ratingValue(left)
    })

    selected.forEach((player) => {
      const pos = normalizePosition(player.preferredPosition)
      const eligible = teams.filter((team, index) => team.players.length < sizes[index])
      const posCount = (team: Team) =>
        pos
          ? team.players.filter((p) => normalizePosition(p.preferredPosition) === pos).length
          : 0
      const score = (team: Team) =>
        team.players.reduce((total, item) => total + ratingValue(item), 0)

      const minPos = Math.min(...eligible.map(posCount))
      const posCandidates = eligible.filter((team) => posCount(team) === minPos)
      const weakestScore = Math.min(...posCandidates.map(score))
      const weakest = posCandidates.filter((team) => score(team) === weakestScore)
      const target = weakest[Math.floor(random() * weakest.length)]
      target.players.push(player)
    })

    optimizeTeamsBySwaps(teams, constraints, true, true)
    return { teams, unassigned }
  }

  // 'quality' mode: sort by rating desc and assign to weakest eligible team, then optimize
  selected.sort((left, right) => ratingValue(right) - ratingValue(left))
  selected.forEach((player) => {
    const eligible = teams.filter((team, index) => team.players.length < sizes[index])
    const score = (team: Team) =>
      team.players.reduce((total, item) => total + ratingValue(item), 0)
    const weakestScore = Math.min(...eligible.map(score))
    const weakest = eligible.filter((team) => score(team) === weakestScore)
    const target = weakest[Math.floor(random() * weakest.length)]
    target.players.push(player)
  })

  if (teamSpread(teams) > 0 || constraints.length > 0) {
    optimizeTeamsBySwaps(teams, constraints, false, true)
  }

  return { teams, unassigned }
}

export function computeBalanceStats(result: GeneratedResult): TeamBalanceStats {
  const teamTotals = result.teams.map((team) =>
    Number(team.players.reduce((sum, p) => sum + ratingValue(p), 0).toFixed(1)),
  )
  const teamAverages = result.teams.map((team) =>
    team.players.length
      ? Number(
          (
            team.players.reduce((sum, p) => sum + ratingValue(p), 0) / team.players.length
          ).toFixed(2),
        )
      : 0,
  )
  const totalSpread = teamTotals.length
    ? Number((Math.max(...teamTotals) - Math.min(...teamTotals)).toFixed(1))
    : 0
  const avgSpread = teamAverages.length
    ? Number((Math.max(...teamAverages) - Math.min(...teamAverages)).toFixed(2))
    : 0

  const positionCounts = result.teams.map((team) => {
    const counts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, FWD: 0 }
    team.players.forEach((p) => {
      const pos = normalizePosition(p.preferredPosition)
      if (pos) counts[pos] += 1
    })
    return counts
  })

  // Fairness score: 100% when avgSpread === 0, scales smoothly down for large gaps
  const fairnessScore = Math.max(0, Math.min(100, Math.round(100 - avgSpread * 22)))

  return {
    teamTotals,
    teamAverages,
    totalSpread,
    avgSpread,
    fairnessScore,
    positionCounts,
  }
}

export interface ParsedBulkPlayer {
  name: string
  rating: number
  preferredPosition: Position | null
}

/**
 * Parses bulk text lines/comma-separated items.
 * Supports optional inline ratings and positions, e.g.:
 * "1. Alex 8.5 GK" or "Sam (7.2, DEF)" or "Jordan - 6"
 */
export function parseBulkPlayers(raw: string, existingNames: Set<string>): ParsedBulkPlayer[] {
  const seen = new Set(Array.from(existingNames).map((n) => n.toLowerCase()))
  const lines = raw
    .split(/[\n;]+|,(?![^(]*\))/)
    .map((item) => item.trim())
    .filter(Boolean)

  const additions: ParsedBulkPlayer[] = []

  for (const line of lines) {
    // Strip leading numbering like "1. ", "12) ", "- ", "* "
    let cleaned = line.replace(/^(?:\d+[.)]\s*|[-*•]\s*)/, '').trim()
    if (!cleaned) continue

    let rating = 5
    let preferredPosition: Position | null = null

    // Extract position token if present (GK, DEF, MID, FWD)
    const posMatch = cleaned.match(/\b(GK|DEF|MID|FWD)\b/i)
    if (posMatch) {
      preferredPosition = posMatch[1].toUpperCase() as Position
      cleaned = cleaned.replace(posMatch[0], ' ')
    }

    // Clean empty/trailing parens or commas left behind after extracting position
    cleaned = cleaned.replace(/\(\s*,\s*/g, '(').replace(/,\s*\)/g, ')').replace(/\(\s*\)/g, '').trim()

    // Extract rating token if present (0-10, optional decimal) at end or in parens
    const ratingMatch = cleaned.match(/(?:^|[\s(\-[:])(10(?:\.0)?|[0-9](?:\.[0-9])?)\s*\)?$/)
    if (ratingMatch) {
      const parsed = Number(ratingMatch[1])
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 10) {
        rating = Math.round(parsed * 10) / 10
        cleaned = cleaned.slice(0, ratingMatch.index).trim()
      }
    }

    // Clean trailing punctuation like "-", "(", ":", ")"
    cleaned = cleaned
      .replace(/[\s(\-:,)]+$/, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!cleaned || !/[a-z0-9]/i.test(cleaned)) continue

    const key = cleaned.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    additions.push({ name: cleaned, rating, preferredPosition })
  }

  return additions
}
