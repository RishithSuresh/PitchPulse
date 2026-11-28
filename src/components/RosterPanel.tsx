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

const POSITIONS: Array<Position | ''> = ['', 'GK', 'DEF', 'MID', 'FWD']

const categoryFor = (rating: number) =>
  [...CATEGORIES].reverse().find((item) => rating >= item.min) ?? CATEGORIES[0]

const SAMPLE_PLAYERS: Array<{ name: string; rating: number; pos: Position }> = [
  { name: 'Marcus', rating: 8.4, pos: 'GK' },
  { name: 'Devon', rating: 7.9, pos: 'GK' },
  { name: 'Liam', rating: 7.6, pos: 'DEF' },
  { name: 'Mateo', rating: 6.8, pos: 'DEF' },
  { name: 'Noah', rating: 8.1, pos: 'DEF' },
  { name: 'Tariq', rating: 6.5, pos: 'MID' },
  { name: 'Kenji', rating: 8.8, pos: 'MID' },
  { name: 'Lucas', rating: 7.2, pos: 'MID' },
  { name: 'Soren', rating: 9.0, pos: 'FWD' },
  { name: 'Caleb', rating: 6.1, pos: 'FWD' },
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

  const loadSample = () => {
    onSetPlayers(() =>
      SAMPLE_PLAYERS.map((s) => ({
        id: crypto.randomUUID(),
        name: s.name,
        rating: s.rating,
        skillRating: null,
        preferredPosition: s.pos,
      })),
    )
    onSetMessage('Loaded 10-player sample squad.')
  }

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

  const average = players.length
    ? players.reduce((total, item) => total + ratingValue(item), 0) / players.length
    : 0

  const tierCounts = useMemo(() => {
    const counts = new Map<string, number>()
    CATEGORIES.forEach((c) => counts.set(c.label, 0))
    players.forEach((p) => {
      const cat = categoryFor(ratingValue(p)).label
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    })
    return counts
  }, [players])

  const posSummary = useMemo(() => {
    const counts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, FWD: 0 }
    players.forEach((p) => {
      const pos = normalizePosition(p.preferredPosition)
      if (pos) counts[pos] += 1
    })
    return (Object.entries(counts) as Array<[Position, number]>)
      .filter(([, count]) => count > 0)
      .map(([pos, count]) => `${count} ${pos}`)
      .join(' · ')
  }, [players])

  const handleSaveSquad = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = squadName.trim()
    if (!trimmed || players.length === 0) return
    onSaveSquad(trimmed)
    setSquadName('')
  }

  return (
    <section className="panel roster-panel">
      <div className="panel-heading">
        <div>
          <span className="step">01</span>
          <h2>Players</h2>
        </div>
        <div className="panel-heading-actions">
          <button
            type="button"
            className="pill-toggle"
            onClick={() => setShowSquads((v) => !v)}
          >
            Squads {squads.length > 0 ? `(${squads.length})` : ''}
          </button>
          <span className="count-pill">{players.length} players</span>
        </div>
      </div>

      {showSquads && (
        <div className="squads-drawer">
          <form className="squad-save-row" onSubmit={handleSaveSquad}>
            <input
              aria-label="Squad name"
              value={squadName}
              onChange={(e) => setSquadName(e.target.value)}
              placeholder="Save current roster as squad..."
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
              No saved squads yet. Add players and save your regular group for one-tap reuse.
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
          placeholder="Add player (e.g. Alex 8.5 GK)"
        />
        <button type="submit" className="primary-small">
          Add player <span>+</span>
        </button>
      </form>

      <div className="bulk-row">
        <textarea
          aria-label="Bulk player names"
          value={bulk}
          onChange={(event) => setBulk(event.target.value)}
          placeholder="Paste roster (names, or '1. Alex 8.5 GK', comma/line separated)"
        />
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            addNames(bulk)
            setBulk('')
          }}
        >
          Add list
        </button>
      </div>

      {message && (
        <p className="status" aria-live="polite">
          {message}
        </p>
      )}

      {players.length > 0 && (
        <div className="roster-insights">
          <div>
            <strong>{average.toFixed(1)}</strong>
            <span>avg points</span>
          </div>
          <div>
            <strong>{players.length}</strong>
            <span>ready</span>
          </div>
          {posSummary && (
            <div className="pos-summary">
              <strong>Positions</strong>
              <span>{posSummary}</span>
            </div>
          )}
          <div className="category-dots" title="Player rating tiers">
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

      {players.length > 3 && (
        <div className="roster-controls">
          <div className="roster-search">
            <input
              aria-label="Search roster"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search roster"
            />
            <span>
              {visible.length}/{players.length}
            </span>
          </div>
          <select
            aria-label="Sort roster"
            className="roster-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
          >
            <option value="order">Sort: Added</option>
            <option value="rating-desc">Sort: Points ↓</option>
            <option value="position">Sort: Position</option>
            <option value="name">Sort: A–Z</option>
          </select>
        </div>
      )}

      {players.length === 0 ? (
        <div className="empty-roster">
          <span>⚽</span>
          <strong>No players on the pitch yet</strong>
          <p>Paste a WhatsApp list above or start with a sample 10-player squad.</p>
          <button type="button" className="secondary-button sample-btn" onClick={loadSample}>
            Load sample 10-player squad
          </button>
        </div>
      ) : (
        <>
          <div className="roster-list">
            {visible.map((item) => {
              const cat = categoryFor(ratingValue(item))
              const pos = normalizePosition(item.preferredPosition) ?? ''
              return (
                <div className="player-row" key={item.id}>
                  <span className="player-number">
                    {String(players.indexOf(item) + 1).padStart(2, '0')}
                  </span>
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
                  <select
                    aria-label={`Position for ${item.name}`}
                    className={`pos-select ${pos ? `pos-${pos.toLowerCase()}` : ''}`}
                    value={pos}
                    onChange={(event) =>
                      onSetPlayers((current) =>
                        current.map((entry) =>
                          entry.id === item.id
                            ? {
                                ...entry,
                                preferredPosition: (event.target.value || null) as Position | null,
                              }
                            : entry,
                        ),
                      )
                    }
                  >
                    {POSITIONS.map((p) => (
                      <option key={p || 'none'} value={p}>
                        {p || 'POS'}
                      </option>
                    ))}
                  </select>
                  <label className="player-rating">
                    <span title={cat.label}>{cat.label}</span>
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
                  </label>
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
