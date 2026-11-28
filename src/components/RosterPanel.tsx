import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Player, Position, SavedSquad } from '../types'
import { normalizePosition, parseBulkPlayers, ratingValue } from '../utils/randomize'

const CATEGORIES = [
  { label: 'Beginner', min: 0, cls: 'category-beginner' },
  { label: 'Developing', min: 2, cls: 'category-developing' },
  { label: 'Solid', min: 4, cls: 'category-solid' },
  { label: 'Strong', min: 6, cls: 'category-strong' },
  { label: 'Elite', min: 8, cls: 'category-elite' },
]

const POS_CYCLE: Array<Position | null> = [null, 'GK', 'DEF', 'MID', 'FWD']

const categoryFor = (rating: number) =>
  [...CATEGORIES].reverse().find((item) => rating >= item.min) ?? CATEGORIES[0]

const DEMO_POOL: Array<{ name: string; rating: number; pos: Position }> = [
  { name: 'Marcus', rating: 8.5, pos: 'GK' },
  { name: 'Devon', rating: 8.0, pos: 'GK' },
  { name: 'Liam', rating: 7.5, pos: 'DEF' },
  { name: 'Mateo', rating: 7.0, pos: 'DEF' },
  { name: 'Noah', rating: 8.0, pos: 'DEF' },
  { name: 'Ethan', rating: 6.5, pos: 'DEF' },
  { name: 'Tariq', rating: 7.0, pos: 'MID' },
  { name: 'Kenji', rating: 9.0, pos: 'MID' },
  { name: 'Lucas', rating: 7.5, pos: 'MID' },
  { name: 'Hugo', rating: 6.5, pos: 'MID' },
  { name: 'Soren', rating: 9.0, pos: 'FWD' },
  { name: 'Caleb', rating: 6.0, pos: 'FWD' },
  { name: 'Rico', rating: 8.0, pos: 'FWD' },
  { name: 'Zane', rating: 7.5, pos: 'FWD' },
]

interface RosterPanelProps {
  players: Player[]
  squads: SavedSquad[]
  message: string
  onSetPlayers: (updater: (current: Player[]) => Player[]) => void
  onSetMessage: (msg: string) => void
  onSaveSquad: (name: string) => void
  onLoadSquad: (squad: SavedSquad, mode: 'replace' | 'merge') => void
  onDeleteSquad: (id: string) => void
}

type SortMode = 'order' | 'rating-desc' | 'position' | 'name'

export function RosterPanel({
  players,
  squads,
  message,
  onSetPlayers,
  onSetMessage,
  onSaveSquad,
  onLoadSquad,
  onDeleteSquad,
}: RosterPanelProps) {
  const [name, setName] = useState('')
  const [bulk, setBulk] = useState('')
  const [showBulk, setShowBulk] = useState(false)
  const [query, setQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortMode>('order')
  const [squadName, setSquadName] = useState('')
  const [showSquads, setShowSquads] = useState(false)

  const addNames = (raw: string) => {
    const existing = new Set(players.map((p) => p.name.toLowerCase()))
    const additions = parseBulkPlayers(raw, existing)
    if (additions.length) {
      onSetPlayers((current) => [
        ...current,
        ...additions.map((item) => ({
          id: crypto.randomUUID(),
          name: item.name,
          rating: item.rating,
          active: true,
          skillRating: null,
          preferredPosition: item.preferredPosition,
        })),
      ])
      onSetMessage(
        `${additions.length} player${additions.length === 1 ? '' : 's'} added.`,
      )
    } else if (raw.trim()) {
      onSetMessage('Those names are already on the roster.')
    }
  }

  const loadDemo = (count: number) => {
    const slice = DEMO_POOL.slice(0, count)
    onSetPlayers(() =>
      slice.map((s) => ({
        id: crypto.randomUUID(),
        name: s.name,
        rating: s.rating,
        active: true,
        skillRating: null,
        preferredPosition: s.pos,
      })),
    )
    onSetMessage(`Loaded ${slice.length}-player demo squad.`)
  }

  const activePlayers = useMemo(
    () => players.filter((p) => p.active !== false),
    [players],
  )

  const visible = useMemo(() => {
    const filtered = players.filter((item) =>
      item.name.toLowerCase().includes(query.toLowerCase()),
    )
    if (sortBy === 'order') return filtered
    const copy = [...filtered]
    if (sortBy === 'rating-desc') {
      return copy.sort((a, b) => ratingValue(b) - ratingValue(a))
    }
    if (sortBy === 'name') {
      return copy.sort((a, b) => a.name.localeCompare(b.name))
    }
    const posRank: Record<string, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 }
    return copy.sort((a, b) => {
      const pa = normalizePosition(a.preferredPosition)
      const pb = normalizePosition(b.preferredPosition)
      return (pa ? posRank[pa] : 4) - (pb ? posRank[pb] : 4)
    })
  }, [players, query, sortBy])

  const average = activePlayers.length
    ? activePlayers.reduce((total, item) => total + ratingValue(item), 0) /
      activePlayers.length
    : 0

  const tierCounts = useMemo(() => {
    const counts = new Map<string, number>()
    CATEGORIES.forEach((c) => counts.set(c.label, 0))
    activePlayers.forEach((p) => {
      const cat = categoryFor(ratingValue(p)).label
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    })
    return counts
  }, [activePlayers])

  const posSummary = useMemo(() => {
    const counts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, FWD: 0 }
    activePlayers.forEach((p) => {
      const pos = normalizePosition(p.preferredPosition)
      if (pos) counts[pos] += 1
    })
    return (Object.entries(counts) as Array<[Position, number]>)
      .filter(([, count]) => count > 0)
      .map(([pos, count]) => `${count} ${pos}`)
      .join(' · ')
  }, [activePlayers])

  const handleSaveSquad = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = squadName.trim()
    if (!trimmed || players.length === 0) return
    onSaveSquad(trimmed)
    setSquadName('')
  }

  const cyclePosition = (playerId: string, currentPos?: string | null) => {
    const norm = normalizePosition(currentPos)
    const idx = POS_CYCLE.indexOf(norm)
    const nextPos = POS_CYCLE[(idx + 1) % POS_CYCLE.length]
    onSetPlayers((current) =>
      current.map((entry) =>
        entry.id === playerId ? { ...entry, preferredPosition: nextPos } : entry,
      ),
    )
  }

  const nudgeRating = (playerId: string, delta: number) => {
    onSetPlayers((current) =>
      current.map((entry) =>
        entry.id === playerId
          ? {
              ...entry,
              rating: Math.max(
                0,
                Math.min(10, Math.round((ratingValue(entry) + delta) * 10) / 10),
              ),
            }
          : entry,
      ),
    )
  }

  const toggleAllActive = () => {
    const allIn = activePlayers.length === players.length
    onSetPlayers((current) => current.map((p) => ({ ...p, active: !allIn })))
  }

  return (
    <section className="panel roster-panel">
      <div className="panel-heading">
        <div>
          <span className="step">01 · SQUAD ROLL CALL</span>
          <h2>Players</h2>
        </div>
        <div className="panel-heading-actions">
          <button
            type="button"
            className={`pill-toggle ${showBulk ? 'active' : ''}`}
            onClick={() => setShowBulk((v) => !v)}
          >
            Paste list
          </button>
          <button
            type="button"
            className={`pill-toggle ${showSquads ? 'active' : ''}`}
            onClick={() => setShowSquads((v) => !v)}
          >
            Saved squads {squads.length > 0 ? `(${squads.length})` : ''}
          </button>
          <span className="count-pill">
            {activePlayers.length}/{players.length} in
          </span>
        </div>
      </div>

      {showSquads && (
        <div className="squads-drawer">
          <form className="squad-save-row" onSubmit={handleSaveSquad}>
            <input
              aria-label="Squad name"
              value={squadName}
              onChange={(e) => setSquadName(e.target.value)}
              placeholder="Save roster as group (e.g. Thursday 5v5)..."
            />
            <button
              type="submit"
              className="secondary-button"
              disabled={!squadName.trim() || players.length === 0}
            >
              Save squad
            </button>
          </form>
          {squads.length === 0 ? (
            <p className="squad-empty">
              No saved squads yet. Save your regular group for instant weekly roll call.
            </p>
          ) : (
            <div className="squad-list">
              {squads.map((sq) => (
                <div className="squad-item" key={sq.id}>
                  <div>
                    <strong>{sq.name}</strong>
                    <span>{sq.players.length} players</span>
                  </div>
                  <div className="squad-item-actions">
                    <button type="button" onClick={() => onLoadSquad(sq, 'replace')}>
                      Load
                    </button>
                    <button type="button" onClick={() => onLoadSquad(sq, 'merge')}>
                      + Merge
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${sq.name}`}
                      onClick={() => onDeleteSquad(sq.id)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <form
        className="add-row"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          addNames(name)
          setName('')
        }}
      >
        <input
          aria-label="Player name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Quick add: e.g. Alex 8.5 GK"
        />
        <button type="submit" className="primary-small">
          Add <span>+</span>
        </button>
      </form>

      {showBulk && (
        <div className="bulk-row">
          <textarea
            aria-label="Bulk player names"
            value={bulk}
            onChange={(event) => setBulk(event.target.value)}
            placeholder="Paste WhatsApp list (e.g. '1. Alex 8.5 GK', comma or newline separated)"
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              addNames(bulk)
              setBulk('')
              setShowBulk(false)
            }}
          >
            Import list
          </button>
        </div>
      )}

      {message && (
        <p className="status" aria-live="polite">
          {message}
        </p>
      )}

      {players.length > 0 && (
        <div className="roster-insights">
          <div>
            <strong>{average.toFixed(1)}</strong>
            <span>avg skill</span>
          </div>
          <div>
            <strong>{activePlayers.length}</strong>
            <span>playing</span>
          </div>
          {posSummary && (
            <div className="pos-summary">
              <strong>Positions</strong>
              <span>{posSummary}</span>
            </div>
          )}
          <div className="category-dots" title="Skill tier breakdown (active players)">
            {CATEGORIES.map((cat) => {
              const count = tierCounts.get(cat.label) ?? 0
              if (count === 0) return null
              return (
                <span
                  key={cat.label}
                  className={`category-dot ${cat.cls}`}
                  title={`${count} ${cat.label}`}
                >
                  {count}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {players.length > 2 && (
        <div className="roster-controls">
          <div className="roster-search">
            <input
              aria-label="Search roster"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter players..."
            />
            <span>
              {visible.length}/{players.length}
            </span>
          </div>
          <button type="button" className="pill-toggle" onClick={toggleAllActive}>
            {activePlayers.length === players.length ? 'All out' : 'All in'}
          </button>
          <select
            aria-label="Sort roster"
            className="roster-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
          >
            <option value="order">Added</option>
            <option value="rating-desc">Rating ↓</option>
            <option value="position">Position</option>
            <option value="name">A–Z</option>
          </select>
        </div>
      )}

      {players.length === 0 ? (
        <div className="empty-roster">
          <div className="empty-pitch-icon">⚽</div>
          <strong>Your match roster is empty</strong>
          <p>
            Add players above, paste a group chat list, or load a ready-to-play demo squad:
          </p>
          <div className="empty-demo-buttons">
            <button type="button" className="primary-small" onClick={() => loadDemo(10)}>
              Load 5v5 Squad (10)
            </button>
            <button type="button" className="secondary-button" onClick={() => loadDemo(14)}>
              Load 7v7 Squad (14)
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="roster-list">
            {visible.map((item) => {
              const isActive = item.active !== false
              const val = ratingValue(item)
              const cat = categoryFor(val)
              const pos = normalizePosition(item.preferredPosition)
              return (
                <div
                  className={`player-row ${isActive ? '' : 'is-out'}`}
                  key={item.id}
                >
                  <button
                    type="button"
                    className={`attendance-pill ${isActive ? 'in' : 'out'}`}
                    onClick={() =>
                      onSetPlayers((current) =>
                        current.map((entry) =>
                          entry.id === item.id
                            ? { ...entry, active: entry.active === false }
                            : entry,
                        ),
                      )
                    }
                    title={isActive ? 'Playing today (tap to mark out)' : 'Sitting out (tap to mark in)'}
                  >
                    {isActive ? 'IN' : 'OUT'}
                  </button>

                  <input
                    className="player-name-input"
                    aria-label={`Edit ${item.name}`}
                    value={item.name}
                    onChange={(event) =>
                      onSetPlayers((current) =>
                        current.map((entry) =>
                          entry.id === item.id ? { ...entry, name: event.target.value } : entry,
                        ),
                      )
                    }
                  />

                  <button
                    type="button"
                    className={`pos-chip ${pos ? `pos-${pos.toLowerCase()}` : ''}`}
                    onClick={() => cyclePosition(item.id, item.preferredPosition)}
                    title="Tap to cycle position (GK / DEF / MID / FWD)"
                  >
                    {pos || 'POS'}
                  </button>

                  <div className="rating-stepper" title={`${cat.label} (${val.toFixed(1)})`}>
                    <button
                      type="button"
                      aria-label={`Decrease rating for ${item.name}`}
                      onClick={() => nudgeRating(item.id, -0.5)}
                    >
                      −
                    </button>
                    <input
                      aria-label={`Points for ${item.name}`}
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      value={item.rating}
                      onChange={(event) =>
                        onSetPlayers((current) =>
                          current.map((entry) =>
                            entry.id === item.id
                              ? {
                                  ...entry,
                                  rating: Math.max(
                                    0,
                                    Math.min(10, Math.round(Number(event.target.value) * 10) / 10),
                                  ),
                                }
                              : entry,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      aria-label={`Increase rating for ${item.name}`}
                      onClick={() => nudgeRating(item.id, 0.5)}
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="remove-button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() =>
                      onSetPlayers((current) => current.filter((entry) => entry.id !== item.id))
                    }
                  >
                    ×
                  </button>
                </div>
              )
            })}
          </div>
          <button
            type="button"
            className="clear-button"
            onClick={() => {
              if (window.confirm('Clear all players from the roster?')) {
                onSetPlayers(() => [])
                onSetMessage('Roster cleared.')
              }
            }}
          >
            Clear all players
          </button>
        </>
      )}
    </section>
  )
}
