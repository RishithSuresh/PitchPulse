import type { GeneratedResult } from '../types'
import { getKitPalette } from './kits'
import { computeBalanceStats, ratingValue } from './randomize'

export interface ShareTextOptions {
  matchName?: string
  matchDate?: string
  captainId?: string
  includeRatings?: boolean
  theme?: 'light' | 'dark'
}

export function formatTeamsText(
  result: GeneratedResult,
  options: ShareTextOptions = {},
): string {
  const { matchName, matchDate, captainId, includeRatings = false } = options
  const lines: string[] = []
  const header = matchName?.trim() || 'KickSplit Match Teams'
  lines.push(`⚽ ${header}${matchDate ? ` (${matchDate})` : ''}`)
  lines.push('')

  result.teams.forEach((team) => {
    const avg = team.players.length
      ? (
          team.players.reduce((sum, p) => sum + ratingValue(p), 0) / team.players.length
        ).toFixed(1)
      : '0.0'
    const teamHeader = includeRatings
      ? `${team.name} (${team.players.length} · avg ${avg})`
      : `${team.name} (${team.players.length})`
    lines.push(teamHeader)
    team.players.forEach((player, idx) => {
      const isCaptain = player.id === captainId || team.captainId === player.id
      const pos = player.preferredPosition ? ` [${player.preferredPosition}]` : ''
      const rating = includeRatings ? ` · ${ratingValue(player).toFixed(1)}` : ''
      lines.push(`${idx + 1}. ${player.name}${pos}${isCaptain ? ' ★C' : ''}${rating}`)
    })
    lines.push('')
  })

  if (result.unassigned.length > 0) {
    lines.push(`Subs / Unassigned: ${result.unassigned.map((p) => p.name).join(', ')}`)
  }

  return lines.join('\n').trim()
}

export function downloadTeamSheetPng(
  result: GeneratedResult,
  options: ShareTextOptions = {},
): void {
  const { matchName, matchDate, captainId, theme = 'dark' } = options
  const isDark = theme === 'dark'
  const stats = computeBalanceStats(result)
  const teamCount = result.teams.length
  const cols = teamCount <= 2 ? teamCount : teamCount === 4 ? 2 : Math.min(3, teamCount)
  const rows = Math.ceil(teamCount / cols)
  const maxPlayers = Math.max(1, ...result.teams.map((t) => t.players.length))

  const cardWidth = 340
  const gap = 20
  const padX = 40
  const width = padX * 2 + cols * cardWidth + (cols - 1) * gap
  const headerHeight = 130
  const cardHeaderHeight = 68
  const rowLineHeight = 30
  const cardHeight = cardHeaderHeight + maxPlayers * rowLineHeight + 28
  const subsHeight = result.unassigned.length > 0 ? 72 : 0
  const footerHeight = 52
  const height = headerHeight + rows * cardHeight + (rows - 1) * gap + subsHeight + footerHeight + 24

  const canvas = document.createElement('canvas')
  const scale = 2
  canvas.width = width * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.scale(scale, scale)

  // Background
  ctx.fillStyle = isDark ? '#0b1117' : '#eef3f0'
  ctx.fillRect(0, 0, width, height)

  // Header Banner
  ctx.fillStyle = isDark ? '#121c26' : '#093d28'
  ctx.fillRect(0, 0, width, headerHeight)

  // Electric volt bar
  ctx.fillStyle = '#d4ff28'
  ctx.fillRect(0, headerHeight - 5, width, 5)

  ctx.fillStyle = '#d4ff28'
  ctx.font = '700 12px "DM Sans", sans-serif'
  ctx.fillText('KICKSPLIT · MATCH DAY TEAM SHEET', padX, 38)

  ctx.fillStyle = '#f3f7fa'
  ctx.font = '700 28px "Space Grotesk", sans-serif'
  ctx.fillText((matchName?.trim() || 'Match Teams').slice(0, 36), padX, 74)

  ctx.fillStyle = isDark ? '#93a7b8' : '#b7d4c6'
  ctx.font = '500 13px "DM Sans", sans-serif'
  const metaParts = [
    matchDate || new Date().toLocaleDateString(),
    `${result.teams.reduce((s, t) => s + t.players.length, 0)} players`,
    `${teamCount} teams`,
    `Fairness ${stats.fairnessScore}%`,
  ]
  ctx.fillText(metaParts.join('  ·  '), padX, 102)

  // Team Cards
  result.teams.forEach((team, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    const x = padX + col * (cardWidth + gap)
    const y = headerHeight + 24 + row * (cardHeight + gap)
    const accent = getKitPalette(team.color, index).hex

    ctx.fillStyle = isDark ? '#131d27' : '#ffffff'
    ctx.fillRect(x, y, cardWidth, cardHeight)
    ctx.strokeStyle = isDark ? '#253545' : '#d3e0d8'
    ctx.lineWidth = 1
    ctx.strokeRect(x, y, cardWidth, cardHeight)

    ctx.fillStyle = accent
    ctx.fillRect(x, y, cardWidth, 5)

    ctx.fillStyle = isDark ? '#f3f7fa' : '#0e1c16'
    ctx.font = '700 19px "Space Grotesk", sans-serif'
    ctx.fillText(team.name.slice(0, 20), x + 18, y + 36)

    ctx.fillStyle = isDark ? '#93a7b8' : '#4f6359'
    ctx.font = '600 12px "DM Sans", sans-serif'
    ctx.fillText(
      `${team.players.length} players · avg ${stats.teamAverages[index].toFixed(1)}`,
      x + 18,
      y + 56,
    )

    ctx.strokeStyle = isDark ? '#233240' : '#e4ece7'
    ctx.beginPath()
    ctx.moveTo(x + 18, y + 68)
    ctx.lineTo(x + cardWidth - 18, y + 68)
    ctx.stroke()

    team.players.forEach((player, pIdx) => {
      const py = y + 94 + pIdx * rowLineHeight
      const isCaptain = player.id === captainId || team.captainId === player.id

      ctx.fillStyle = isDark ? '#687d90' : '#7b8e83'
      ctx.font = '600 12px "Space Grotesk", sans-serif'
      ctx.fillText(String(pIdx + 1).padStart(2, '0'), x + 18, py)

      ctx.fillStyle = isCaptain ? (isDark ? '#d4ff28' : '#0b6e44') : isDark ? '#f3f7fa' : '#0e1c16'
      ctx.font = isCaptain ? '700 14px "DM Sans", sans-serif' : '500 14px "DM Sans", sans-serif'
      const posLabel = player.preferredPosition ? ` [${player.preferredPosition}]` : ''
      const capLabel = isCaptain ? ' ★' : ''
      ctx.fillText(`${player.name}${posLabel}${capLabel}`.slice(0, 26), x + 44, py)

      ctx.fillStyle = '#12b872'
      ctx.font = '700 12px "DM Sans", sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(ratingValue(player).toFixed(1), x + cardWidth - 18, py)
      ctx.textAlign = 'left'
    })
  })

  if (result.unassigned.length > 0) {
    const sy = headerHeight + 24 + rows * cardHeight + (rows - 1) * gap + 16
    ctx.fillStyle = isDark ? '#261b17' : '#fdf0e7'
    ctx.fillRect(padX, sy, width - padX * 2, 46)
    ctx.fillStyle = isDark ? '#ff9868' : '#a14c22'
    ctx.font = '700 12px "DM Sans", sans-serif'
    ctx.fillText(
      `Subs / Unassigned: ${result.unassigned.map((p) => p.name).join(', ')}`.slice(0, 95),
      padX + 16,
      sy + 28,
    )
  }

  ctx.fillStyle = isDark ? '#738799' : '#4f6359'
  ctx.font = '500 11px "DM Sans", sans-serif'
  ctx.fillText('Generated with KickSplit', padX, height - 18)

  const link = document.createElement('a')
  const safeName = (matchName?.trim() || 'kicksplit-teams')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  link.download = `${safeName || 'kicksplit-teams'}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}
