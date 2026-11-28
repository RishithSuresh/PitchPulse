export function playWhistle(kind: 'half' | 'full' | 'goal' = 'full'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()

    const beep = (start: number, duration: number, freq: number, gainPeak = 0.16) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = kind === 'goal' ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration + 0.02)
    }

    const now = ctx.currentTime
    if (kind === 'goal') {
      beep(now, 0.12, 587)
      beep(now + 0.13, 0.22, 880)
    } else if (kind === 'half') {
      beep(now, 0.35, 2400, 0.1)
    } else {
      beep(now, 0.22, 2500, 0.12)
      beep(now + 0.28, 0.22, 2500, 0.12)
      beep(now + 0.56, 0.48, 2550, 0.14)
    }
  } catch {
    // Audio playback may be blocked if no user gesture or unsupported
  }
}
