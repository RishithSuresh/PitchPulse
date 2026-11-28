import { useMemo, useState } from 'react'
import type { CaptainMode, GeneratedResult, Player } from '../types'
import { computeBalanceStats, normalizePosition, ratingValue } from '../utils/randomize'
import { downloadTeamSheetPng, formatTeamsText } from '../utils/share'
import { encodeSharePayload } from '../utils/storage'

interface SwapTarget {
  zone: 'team' | 'bench'
  teamIndex?: number
  playerIndex: number
}

interface ResultsSectionProps {
  result: GeneratedResult
  players: Player[]
  matchName: string
  matchDate: string
  captainMode: CaptainMode
  captainId: string
  onSetCaptainId: (id: string) => void
  onUpdateResult: (next: GeneratedResult) => void
  onReroll: () => void
  onStartTimer: () => void
}

export function ResultsSection({
  result,
  players,
  matchName,
  matchDate,
  captainMode,
  captainId,
  onSetCaptainId,
  onUpdateResult,
  onReroll,
  onStartTimer,
}: ResultsSectionProps) {
  const [copiedText, setCopiedText] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [includeRatings, setIncludeRatings] = useState(false)
  const [swapMode, setSwapMode] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<SwapTarget | null>(null)

  const stats = useMemo(() => computeBalanceStats(result), [result])

  const assignedPlayers = useMemo(
    () => result.teams.flatMap((t) => t.players),
    [result.teams],
  )
  const captain = players.find((p) => p.id === captainId)

  const handleCopyText = async () => {
    const text = formatTeamsText(result, {
      matchName,
      matchDate,
      captainId,
      includeRatings,
    })
    await navigator.clipboard.writeText(text)
    setCopiedText(true)
    window.setTimeout(() => setCopiedText(false), 1600)
  }

  const handleCopyShareLink = async () => {
    const token = encodeSharePayload({
      matchName: matchName || 'KickSplit Match',
      matchDate,
      captainId,
      result,
    })
    const url = `${window.location.origin}${window.location.pathname}#draw=${token}`
    await navigator.clipboard.writeText(url)
    setCopiedLink(true)
    window.setTimeout(() => setCopiedLink(false), 1800)
  }

  const handleNativeShare = async () => {
    if (!navigator.share) return
    const text = formatTeamsText(result, {
      matchName,
      matchDate,
      captainId,
      includeRatings,
    })
    try {
      await navigator.share({
        title: matchName || 'KickSplit Match Teams',
        text,
      })
    } catch {
      // User cancelled native share sheet
    }
  }

  const handlePlayerClick = (target: SwapTarget) => {
    if (!swapMode) return
    if (!selectedSlot) {
      setSelectedSlot(target)
      return
    }
    if (
      selectedSlot.zone === target.zone &&
      selectedSlot.teamIndex === target.teamIndex &&
      selectedSlot.playerIndex === target.playerIndex
    ) {
      setSelectedSlot(null)
      return
    }

    const nextTeams = result.teams.map((t) => ({ ...t, players: [...t.players] }))
    const nextBench = [...result.unassigned]

    const getPlayer = (slot: SwapTarget): Player =>
      slot.zone === 'team'
        ? nextTeams[slot.teamIndex!].players[slot.playerIndex]
        : nextBench[slot.playerIndex]

    const setPlayer = (slot: SwapTarget, p: Player) => {
      if (slot.zone === 'team') {
        nextTeams[slot.teamIndex!].players[slot.playerIndex] = p
      } else {
        nextBench[slot.playerIndex] = p
      }
    }

    const p1 = getPlayer(selectedSlot)
    const p2 = getPlayer(target)
    setPlayer(selectedSlot, p2)
    setPlayer(target, p1)

    onUpdateResult({ teams: nextTeams, unassigned: nextBench })
    setSelectedSlot(null)
  }

  const totalAssigned = assignedPlayers.length

  return (
    <section className="results">
      <div className="results-heading">
        <div>
          <div className="eyebrow">MATCH TEAMS / GENERATED</div>
          <h2>{matchName || 'Your teams are ready'}</h2>
          {matchDate && <p className="result-date">Scheduled for {matchDate}</p>}
          {captainMode !== 'per-team' && captain && (
            <p className="captain-result">
              ★ Captain: <strong>{captain.name}</strong>
            </p>
          )}
        </div>
        <div className="result-actions">
          <button
            type="button"
            className={swapMode ? 'active-action' : ''}
            onClick={() => {
              setSwapMode((v) => !v)
              setSelectedSlot(null)
            }}
          >
            {swapMode ? 'Done swapping' : '⇄ Swap players'}
          </button>
          <button type="button" onClick={onReroll}>
            ↻ Re-roll
          </button>
          <button type="button" onClick={handleCopyText}>
            {copiedText ? 'Copied!' : 'Copy text'}
          </button>
          <button type="button" onClick={handleCopyShareLink}>
            {copiedLink ? 'Link copied!' : 'Share link'}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTeamSheetPng(result, { matchName, matchDate, captainId })
            }
          >
            Save PNG
          </button>
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button type="button" onClick={handleNativeShare}>
              Share
            </button>
          )}
          <button type="button" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" className="timer-launch-btn" onClick={onStartTimer}>
            Kick off timer →
          </button>
        </div>
      </div>

      {captainMode === 'after' && (
        <div className="after-captain">
          <span>Choose match captain:</span>
          <select
            aria-label="Choose captain after draw"
            value={captainId}
            onChange={(e) => onSetCaptainId(e.target.value)}
          >
            <option value="">Select a player</option>
            {assignedPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {swapMode && (
        <div className="swap-banner" role="status">
          {selectedSlot
            ? 'Now tap a second player (on any team or the subs bench) to swap places.'
            : 'Swap mode active: tap any player to select them.'}
        </div>
      )}

      <div className="summary-bar">
        <span>
          <strong>{totalAssigned}</strong> assigned
        </span>
        <span>
          <strong>{result.teams.length}</strong> teams
        </span>
        <span>
          Fairness{' '}
          <strong className={stats.fairnessScore >= 85 ? 'fair-good' : 'fair-warn'}>
            {stats.fairnessScore}%
          </strong>{' '}
          (avg spread {stats.avgSpread.toFixed(2)})
        </span>
        <label className="copy-rating-toggle">
          <input
            type="checkbox"
            checked={includeRatings}
            onChange={(e) => setIncludeRatings(e.target.checked)}
          />
          Include ratings in copy
        </label>
        <span className="assigned-status">
          {result.unassigned.length
            ? `${result.unassigned.length} on bench`
            : 'All players assigned'}
        </span>
      </div>

      <div className="team-grid">
        {result.teams.map((team, index) => {
          const avg = stats.teamAverages[index] ?? 0
          const posCounts = stats.positionCounts[index]
          const posTags = posCounts
            ? (Object.entries(posCounts) as Array<[string, number]>)
                .filter(([, count]) => count > 0)
                .map(([pos, count]) => `${count} ${pos}`)
                .join(' · ')
            : ''
          return (
            <article className={`team-card team-${index % 6}`} key={team.id}>
              <div className="team-card-heading">
                <span className="team-index">{String(index + 1).padStart(2, '0')}</span>
                <div className="team-card-title">
                  <h3>{team.name}</h3>
                  <span>
                    {team.players.length} players · avg {avg.toFixed(1)}
                  </span>
                  {posTags && <small className="team-pos-tags">{posTags}</small>}
                </div>
              </div>
              <ol>
                {team.players.map((item, pIdx) => {
                  const isCaptain =
                    item.id === captainId || team.captainId === item.id
                  const pos = normalizePosition(item.preferredPosition)
                  const isSelected =
                    selectedSlot?.zone === 'team' &&
                    selectedSlot.teamIndex === index &&
                    selectedSlot.playerIndex === pIdx
                  return (
                    <li
                      key={item.id}
                      className={`${isCaptain ? 'captain-player' : ''} ${
                        swapMode ? 'swappable' : ''
                      } ${isSelected ? 'swap-selected' : ''}`}
                      onClick={() =>
                        handlePlayerClick({
                          zone: 'team',
                          teamIndex: index,
                          playerIndex: pIdx,
                        })
                      }
                    >
                      <span className="result-player-name">{item.name}</span>
                      <span className="result-player-meta">
                        {pos && (
                          <span className={`pos-badge pos-${pos.toLowerCase()}`}>{pos}</span>
                        )}
                        <span className="result-rating">{ratingValue(item).toFixed(1)}</span>
                        {isCaptain && <span className="captain-badge">CAPTAIN</span>}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </article>
          )
        })}
      </div>

      {result.unassigned.length > 0 && (
        <div className="unassigned">
          <strong>Subs / Unassigned ({result.unassigned.length}):</strong>
          {result.unassigned.map((p, idx) => {
            const isSelected =
              selectedSlot?.zone === 'bench' && selectedSlot.playerIndex === idx
            return (
              <span
                key={p.id}
                className={`${swapMode ? 'swappable' : ''} ${
                  isSelected ? 'swap-selected' : ''
                }`}
                onClick={() =>
                  handlePlayerClick({ zone: 'bench', playerIndex: idx })
                }
              >
                {p.name} ({ratingValue(p).toFixed(1)})
              </span>
            )
          })}
        </div>
      )}
    </section>
  )
}
