export interface KitPalette {
  id: string
  label: string
  hex: string
  soft: string
  text: string
}

export const KIT_PALETTES: KitPalette[] = [
  { id: 'emerald', label: 'Pitch Green', hex: '#0f7a4d', soft: '#e6f5ee', text: '#ffffff' },
  { id: 'orange', label: 'Neon Bibs', hex: '#e86a24', soft: '#fff0e6', text: '#ffffff' },
  { id: 'sky', label: 'Sky Blue', hex: '#1d78b8', soft: '#e8f4fc', text: '#ffffff' },
  { id: 'plum', label: 'Royal Plum', hex: '#7c3f91', soft: '#f4ecf8', text: '#ffffff' },
  { id: 'gold', label: 'Gold Bibs', hex: '#d49a1a', soft: '#fdf6e2', text: '#17231c' },
  { id: 'crimson', label: 'Crimson', hex: '#c7383e', soft: '#fcebec', text: '#ffffff' },
  { id: 'slate', label: 'Obsidian', hex: '#28363e', soft: '#eceff1', text: '#ffffff' },
]

export function getKitPalette(colorId?: string, fallbackIndex = 0): KitPalette {
  if (colorId) {
    const found = KIT_PALETTES.find((k) => k.id === colorId)
    if (found) return found
  }
  return KIT_PALETTES[fallbackIndex % KIT_PALETTES.length]
}
