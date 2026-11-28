import { describe, expect, it } from 'vitest'
import {
  computeBalanceStats,
  generateTeams,
  parseBulkPlayers,
} from './randomize'
import { decodeSharePayload, encodeSharePayload } from './storage'
import type { PairRule, Player } from '../types'

const players = (count: number): Player[] =>
  Array.from({ length: count }, (_, index) => ({
    id: String(index),
    name: `Player ${index}`,
    rating: ((index % 5) + 1) * 2,
  }))

it.each([
  [10, 2],
  [11, 2],
  [17, 2],
  [20, 3],
  [21, 3],
  [22, 4],
])('auto balances %i players across %i teams', (count, teamCount) => {
  const result = generateTeams(players(count), teamCount, 'auto', undefined, [], () => 0.5)
  const sizes = result.teams.map((team) => team.players.length)
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
  expect(result.unassigned).toHaveLength(0)
  expect(
    new Set(result.teams.flatMap((team) => team.players.map((player) => player.id))).size,
  ).toBe(count)
})

describe('custom team sizes', () => {
  it('returns unassigned players instead of silently dropping them', () => {
    const result = generateTeams(players(18), 2, 'custom', 7, [], () => 0.5)
    expect(result.teams.map((team) => team.players)).toHaveLength(2)
    expect(result.teams.every((team) => team.players).valueOf()).toBeTruthy()
    expect(result.unassigned).toHaveLength(4)
  })

  it('uses custom names and preserves every assigned player exactly once', () => {
    const result = generateTeams(
      players(10),
      2,
      'custom',
      5,
      ['Red', 'Blue'],
      () => 0,
    )
    expect(result.teams.map((team) => team.name)).toEqual(['Red', 'Blue'])
    expect(result.teams.flatMap((team) => team.players)).toHaveLength(10)
  })
})

it('rejects too few players', () => {
  expect(() => generateTeams(players(3), 5, 'auto')).toThrow(
    'You need at least 5 players',
  )
})

it('quality balances teams while preserving exact team sizes', () => {
  const ratedPlayers = players(12).map((player, index) => ({
    ...player,
    rating: index < 6 ? 10 : 1,
  }))
  const result = generateTeams(
    ratedPlayers,
    3,
    'auto',
    undefined,
    [],
    () => 0.5,
    'quality',
  )
  const scores = result.teams.map((team) =>
    team.players.reduce((total, player) => total + player.rating, 0),
  )
  expect(result.teams.map((team) => team.players.length)).toEqual([4, 4, 4])
  expect(Math.max(...scores) - Math.min(...scores)).toBeLessThanOrEqual(4)
  expect(result.unassigned).toHaveLength(0)
})

describe('balanced points & positions + pair rules', () => {
  it('distributes goalkeepers and defenders evenly across teams', () => {
    const roster: Player[] = [
      { id: 'gk1', name: 'GK1', rating: 8, preferredPosition: 'GK' },
      { id: 'gk2', name: 'GK2', rating: 7, preferredPosition: 'GK' },
      { id: 'd1', name: 'D1', rating: 8, preferredPosition: 'DEF' },
      { id: 'd2', name: 'D2', rating: 6, preferredPosition: 'DEF' },
      { id: 'm1', name: 'M1', rating: 9, preferredPosition: 'MID' },
      { id: 'm2', name: 'M2', rating: 7, preferredPosition: 'MID' },
      { id: 'f1', name: 'F1', rating: 8, preferredPosition: 'FWD' },
      { id: 'f2', name: 'F2', rating: 6, preferredPosition: 'FWD' },
    ]
    const result = generateTeams(
      roster,
      2,
      'auto',
      undefined,
      ['Greens', 'Ambers'],
      () => 0.3,
      'balanced',
    )
    const stats = computeBalanceStats(result)
    expect(stats.positionCounts[0].GK).toBe(1)
    expect(stats.positionCounts[1].GK).toBe(1)
    expect(stats.positionCounts[0].DEF).toBe(1)
    expect(stats.positionCounts[1].DEF).toBe(1)
    expect(stats.fairnessScore).toBeGreaterThanOrEqual(80)
  })

  it('respects keep-apart and play-together pair rules', () => {
    const roster = players(8)
    const rules: PairRule[] = [
      { id: 'r1', type: 'apart', playerIds: ['0', '1'] },
      { id: 'r2', type: 'together', playerIds: ['2', '3'] },
    ]
    const result = generateTeams(
      roster,
      2,
      'auto',
      undefined,
      [],
      () => 0.25,
      'quality',
      rules,
    )
    const teamOf = (id: string) =>
      result.teams.findIndex((t) => t.players.some((p) => p.id === id))
    expect(teamOf('0')).not.toBe(teamOf('1'))
    expect(teamOf('2')).toBe(teamOf('3'))
  })
})

describe('parseBulkPlayers', () => {
  it('parses numbered lists, positions, and decimal ratings while skipping duplicates', () => {
    const parsed = parseBulkPlayers(
      '1. Alex 8.5 GK\n2) Sam (7.2, DEF)\n- Jordan\nAlex 9.0',
      new Set(['Jordan']),
    )
    expect(parsed).toEqual([
      { name: 'Alex', rating: 8.5, preferredPosition: 'GK' },
      { name: 'Sam', rating: 7.2, preferredPosition: 'DEF' },
    ])
  })
})

describe('share link encoding', () => {
  it('round-trips a shared draw payload safely including unicode names', () => {
    const payload = {
      matchName: 'Thursday 5-a-side ⚽',
      matchDate: '2026-11-28',
      captainId: '0',
      result: generateTeams(players(6), 2, 'auto', undefined, ['Bibs', 'No Bibs'], () => 0.5),
    }
    const encoded = encodeSharePayload(payload)
    const decoded = decodeSharePayload(encoded)
    expect(decoded?.matchName).toBe(payload.matchName)
    expect(decoded?.result.teams).toHaveLength(2)
    expect(decoded?.result.teams[0].name).toBe('Bibs')
  })
})
