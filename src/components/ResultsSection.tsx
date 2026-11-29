import { useMemo, useState } from 'react'
import type { CaptainMode, GeneratedResult, Player } from '../types'
import { getKitPalette } from '../utils/kits'
import { computeBalanceStats, normalizePosition, ratingValue } from '../utils/randomize'
import { downloadTeamSheetPng, formatTeamsText } from '../utils/share'
import { encodeSharePayload } from '../utils/storage'
import { PitchView } from './PitchView'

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
  theme: 'light' | 'dark'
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
  theme,
  onSetCaptainId,
  onUpdateResult,
  onReroll,
  onStartTimer,
}: ResultsSectionProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'pitch'>('cards')
  const [copiedText, setCopiedText] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [includeRatings, setIncludeRatings] = useState(false)
  const [swapMode, setSwapMode] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<SwapTarget | null>(null)
  const [coinWinner, setCoinWinner] = useState<string | null>(null)

  const stats = useMemo(() => computeBalanceStats(result), [result])

  const assignedPlayers = useMemo(
    () => result.teams.flatMap((t) => t.players),
    [result.teams],
  )
  const captain = players.find((p) => p.id === captainId)

  const buildShareText = () =>
    formatTeamsText(result, {
      matchName,
      matchDate,
      captainId,
      includeRatings,
    })

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(buildShareText())
    setCopiedText(true)
    window.setTimeout(() => setCopiedText(false), 1600)
  }

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(buildShareText())}`
    window.open(url, '_blank', 'noopener,noreferrer')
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
    try {
      await navigator.share({
        title: matchName || 'KickSplit Match Teams',
        text: buildShareText(),
      })
    } catch {
      // User cancelled native share sheet
    }
  }

  const handleFlipCoin = () => {
    if (result.teams.length === 0) return
    const winner = result.teams[Math.floor(Math.random() * result.teams.length)]
    setCoinWinner(`${winner.name} wins kickoff`)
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

  const maxAvg = Math.max(1, ...stats.teamAverages)

  return (
    <section className="results" id="match-results">
      <div className="results-heading">
        <div>
          <div className="eyebrow">MATCH LINEUP / READY TO PLAY</div>
          <h2>{matchName || 'Your Match Teams'}</h2>
          {matchDate && <p className="result-date">Scheduled for {matchDate}</p>}
          {captainMode !== 'per-team' && captain && (
            <p className="captain-result">
              ★ Captain: <strong>{captain.name}</strong>
            </p>
          )}
        </div>
        <div className="result-actions">
          <div className="view-switch" role="group" aria-label="Results view mode">
            <button
              type="button"
              className={viewMode === 'cards' ? 'active' : ''}
              onClick={() => setViewMode('cards')}
            >
              Cards
            </button>
            <button
              type="button"
              className={viewMode === 'pitch' ? 'active' : ''}
              onClick={() => setViewMode('pitch')}
            >
              Pitch View
            </button>
          </div>
          <button
            type="button"
            className={swapMode ? 'active-action' : ''}
            onClick={() => {
              setSwapMode((v) => !v)
              setSelectedSlot(null)
            }}
          >
            {swapMode ? 'Done swapping' : '⇄ Swap'}
          </button>
          <button type="button" onClick={onReroll}>
            ↻ Re-roll
          </button>
          <button type="button" onClick={handleFlipCoin}>
            🪙 {coinWinner ?? 'Coin toss'}
          </button>
          <button type="button" className="whatsapp-btn" onClick={handleWhatsAppShare}>
            WhatsApp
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
              downloadTeamSheetPng(result, { matchName, matchDate, captainId, theme })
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
            Kick off match →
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
            ? 'Now tap a second player (on any team, pitch, or subs bench) to swap places.'
            : 'Swap mode active: tap any player to select them.'}
        </div>
      )}

      <div className="fairness-card">
        <div className="fairness-top">
          <div>
            <span className="step">BALANCE METER</span>
            <strong>
              {stats.fairnessScore}% Fair Match · Spread {stats.avgSpread.toFixed(2)} pts
            </strong>
          </div>
          <div className="fairness-right">
            <label className="copy-rating-toggle">
              <input
                type="checkbox"
                checked={includeRatings}
                onChange={(e) => setIncludeRatings(e.target.checked)}
              />
              Include ratings in text
            </label>
            <span className="assigned-status">
              {assignedPlayers.length} assigned
              {result.unassigned.length ? ` · ${result.unassigned.length} subs` : ''}
            </span>
          </div>
        </div>
        <div className="fairness-track" aria-hidden="true">
          <div
            className="fairness-fill"
            style={{ width: `${stats.fairnessScore}%` }}
          />
        </div>
        <div className="team-strength-bars">
          {result.teams.map((t, idx) => {
            const kit = getKitPalette(t.color, idx)
            const avg = stats.teamAverages[idx] ?? 0
            return (
              <div className="strength-item" key={t.id}>
                <span className="strength-label">
                  <span className="kit-dot" style={{ background: kit.hex }} />
                  {t.name}
                </span>
                <div className="strength-bar-bg">
                  <div
                    className="strength-bar-fill"
                    style={{
                      width: `${Math.round((avg / Math.max(10, maxAvg)) * 100)}%`,
                      background: kit.hex,
                    }}
                  />
                </div>
                <strong>{avg.toFixed(1)}</strong>
              </div>
            )
          })}
        </div>
      </div>

      {viewMode === 'pitch' ? (
        <PitchView
          teams={result.teams}
          captainId={captainId}
          swapMode={swapMode}
          selectedSlot={selectedSlot}
          onPlayerClick={handlePlayerClick}
        />
      ) : (
        <div className="team-grid">
          {result.teams.map((team, index) => {
            const kit = getKitPalette(team.color, index)
            const avg = stats.teamAverages[index] ?? 0
            const posCounts = stats.positionCounts[index]
            const posTags = posCounts
              ? (Object.entries(posCounts) as Array<[string, number]>)
                  .filter(([, count]) => count > 0)
                  .map(([pos, count]) => `${count} ${pos}`)
                  .join(' · ')
              : ''
            return (
              <article
                className="team-card"
                key={team.id}
                style={{ borderTopColor: kit.hex }}
              >
                <div className="team-card-heading">
                  <span
                    className="team-kit-pill"
                    style={{ background: kit.hex, color: kit.text }}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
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
                            <span className={`pos-badge pos-${pos.toLowerCase()}`}>
                              {pos}
                            </span>
                          )}
                          <span className="result-rating">
                            {ratingValue(item).toFixed(1)}
                          </span>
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
      )}

      {result.unassigned.length > 0 && (
        <div className="unassigned">
          <strong>Subs Bench ({result.unassigned.length}):</strong>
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
