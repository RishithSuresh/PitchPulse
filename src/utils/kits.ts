export interface KitPalette {
  id: string
  label: string
  hex: string
  soft: string
  text: string
}

export const KIT_PALETTES: KitPalette[] = [
  { id: 'emerald', label: 'Turf Emerald', hex: '#12b872', soft: '#0f2d23', text: '#ffffff' },
  { id: 'orange', label: 'Neon Bibs', hex: '#ff6b2b', soft: '#331d14', text: '#ffffff' },
  { id: 'sky', label: 'Electric Blue', hex: '#1da1f2', soft: '#102638', text: '#ffffff' },
  { id: 'plum', label: 'Royal Violet', hex: '#a855f7', soft: '#261736', text: '#ffffff' },
  { id: 'gold', label: 'Volt Gold', hex: '#facc15', soft: '#2e2910', text: '#0b1117' },
  { id: 'crimson', label: 'Strike Red', hex: '#f43f5e', soft: '#33131c', text: '#ffffff' },
  { id: 'white', label: 'Away White', hex: '#e2e8f0', soft: '#232d38', text: '#0b1117' },
]

export function getKitPalette(colorId?: string, fallbackIndex = 0): KitPalette {
  if (colorId) {
    const found = KIT_PALETTES.find((k) => k.id === colorId)
    if (found) return found
  }
  return KIT_PALETTES[fallbackIndex % KIT_PALETTES.length]
}
