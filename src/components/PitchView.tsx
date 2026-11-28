import { useMemo, useState } from 'react'
import type { Player, Team } from '../types'
import { getKitPalette } from '../utils/kits'
import { normalizePosition, ratingValue } from '../utils/randomize'

export interface PitchSwapTarget {
  zone: 'team'
  teamIndex: number
  playerIndex: number
}

interface PitchViewProps {
  teams: Team[]
  captainId: string
  swapMode: boolean
  selectedSlot: { zone: 'team' | 'bench'; teamIndex?: number; playerIndex: number } | null
  onPlayerClick: (target: PitchSwapTarget) => void
}

interface PositionedEntry {
  player: Player
  playerIndex: number
}

function groupIntoLines(players: Player[]): {
  gk: PositionedEntry[]
  def: PositionedEntry[]
  mid: PositionedEntry[]
  fwd: PositionedEntry[]
} {
  const gk: PositionedEntry[] = []
  const def: PositionedEntry[] = []
  const mid: PositionedEntry[] = []
  const fwd: PositionedEntry[] = []
  const flex: PositionedEntry[] = []

  players.forEach((player, playerIndex) => {
    const pos = normalizePosition(player.preferredPosition)
    const entry = { player, playerIndex }
    if (pos === 'GK') gk.push(entry)
    else if (pos === 'DEF') def.push(entry)
    else if (pos === 'MID') mid.push(entry)
    else if (pos === 'FWD') fwd.push(entry)
    else flex.push(entry)
  })

  // Distribute unpositioned players cleanly across DEF -> MID -> FWD
  flex.forEach((entry, idx) => {
    if (def.length <= mid.length && def.length <= fwd.length) {
      def.push(entry)
    } else if (mid.length <= fwd.length) {
      mid.push(entry)
    } else if (idx % 2 === 0) {
      fwd.push(entry)
    } else {
      mid.push(entry)
    }
  })

  return { gk, def, mid, fwd }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

export function PitchView({
  teams,
  captainId,
  swapMode,
  selectedSlot,
  onPlayerClick,
}: PitchViewProps) {
  const [pairIndices, setPairIndices] = useState<[number, number]>([0, 1])

  const safeTopIdx = pairIndices[0] < teams.length ? pairIndices[0] : 0
  const safeBottomIdx =
    pairIndices[1] < teams.length && pairIndices[1] !== safeTopIdx
      ? pairIndices[1]
      : teams.length > 1
        ? safeTopIdx === 0
          ? 1
          : 0
        : 0

  const topTeam = teams[safeTopIdx]
  const bottomTeam = teams[safeBottomIdx]

  const topKit = getKitPalette(topTeam?.color, safeTopIdx)
  const bottomKit = getKitPalette(bottomTeam?.color, safeBottomIdx)

  const topLines = useMemo(
    () => (topTeam ? groupIntoLines(topTeam.players) : null),
    [topTeam],
  )
  const bottomLines = useMemo(
    () => (bottomTeam ? groupIntoLines(bottomTeam.players) : null),
    [bottomTeam],
  )

  const renderLine = (
    entries: PositionedEntry[],
    team: Team,
    teamIndex: number,
    kitHex: string,
    kitText: string,
  ) => {
    if (!entries.length) return null
    return (
      <div className="pitch-line">
        {entries.map(({ player, playerIndex }) => {
          const isCaptain = player.id === captainId || team.captainId === player.id
          const isSelected =
            selectedSlot?.zone === 'team' &&
            selectedSlot.teamIndex === teamIndex &&
            selectedSlot.playerIndex === playerIndex
          const pos = normalizePosition(player.preferredPosition)
          return (
            <button
              type="button"
              key={player.id}
              className={`pitch-token ${swapMode ? 'swappable' : ''} ${
                isSelected ? 'swap-selected' : ''
              }`}
              onClick={() =>
                onPlayerClick({ zone: 'team', teamIndex, playerIndex })
              }
              title={`${player.name} (${ratingValue(player).toFixed(1)})`}
            >
              <span
                className="pitch-jersey"
                style={{ backgroundColor: kitHex, color: kitText }}
              >
                {getInitials(player.name)}
                {isCaptain && <span className="pitch-cap">★</span>}
              </span>
              <span className="pitch-name">
                {player.name.length > 12 ? `${player.name.slice(0, 11)}…` : player.name}
              </span>
              <span className="pitch-meta">
                {pos ? `${pos} · ` : ''}
                {ratingValue(player).toFixed(1)}
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  if (!topTeam || !bottomTeam || !topLines || !bottomLines) return null

  return (
    <div className="pitch-wrapper">
      {teams.length > 2 && (
        <div className="pitch-team-picker">
          <span>Matchup on pitch:</span>
          <select
            aria-label="Top half team"
            value={safeTopIdx}
            onChange={(e) => setPairIndices([Number(e.target.value), safeBottomIdx])}
          >
            {teams.map((t, idx) => (
              <option key={t.id} value={idx}>
                {t.name}
              </option>
            ))}
          </select>
          <strong>vs</strong>
          <select
            aria-label="Bottom half team"
            value={safeBottomIdx}
            onChange={(e) => setPairIndices([safeTopIdx, Number(e.target.value)])}
          >
            {teams.map((t, idx) => (
              <option key={t.id} value={idx}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="pitch-board">
        <div className="pitch-markings" aria-hidden="true">
          <div className="pitch-box top" />
          <div className="pitch-halfline" />
          <div className="pitch-circle" />
          <div className="pitch-box bottom" />
        </div>

        <div className="pitch-half top-half">
          <div className="pitch-team-banner" style={{ borderColor: topKit.hex }}>
            <span className="kit-dot" style={{ background: topKit.hex }} />
            <strong>{topTeam.name}</strong>
          </div>
          {renderLine(topLines.gk, topTeam, safeTopIdx, topKit.hex, topKit.text)}
          {renderLine(topLines.def, topTeam, safeTopIdx, topKit.hex, topKit.text)}
          {renderLine(topLines.mid, topTeam, safeTopIdx, topKit.hex, topKit.text)}
          {renderLine(topLines.fwd, topTeam, safeTopIdx, topKit.hex, topKit.text)}
        </div>

        <div className="pitch-half bottom-half">
          {renderLine(bottomLines.fwd, bottomTeam, safeBottomIdx, bottomKit.hex, bottomKit.text)}
          {renderLine(bottomLines.mid, bottomTeam, safeBottomIdx, bottomKit.hex, bottomKit.text)}
          {renderLine(bottomLines.def, bottomTeam, safeBottomIdx, bottomKit.hex, bottomKit.text)}
          {renderLine(bottomLines.gk, bottomTeam, safeBottomIdx, bottomKit.hex, bottomKit.text)}
          <div className="pitch-team-banner bottom" style={{ borderColor: bottomKit.hex }}>
            <span className="kit-dot" style={{ background: bottomKit.hex }} />
            <strong>{bottomTeam.name}</strong>
          </div>
        </div>
      </div>
    </div>
  )
}
