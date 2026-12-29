// Ringtones made in code, so no sound files are needed.
let ctx: AudioContext | null = null
let timer: ReturnType<typeof setInterval> | null = null
let vib: ReturnType<typeof setInterval> | null = null
const ac = () => (ctx ??= new AudioContext())

function beep(freqs: number[], ms: number, vol = 0.12, at = 0) {
  try {
    const c = ac()
    if (c.state === 'suspended') void c.resume()
    const g = c.createGain()
    g.connect(c.destination)
    const t = c.currentTime + at / 1000
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.02)
    g.gain.setValueAtTime(vol, t + ms / 1000 - 0.04)
    g.gain.linearRampToValueAtTime(0, t + ms / 1000)
    for (const f of freqs) {
      const o = c.createOscillator()
      o.type = 'sine'; o.frequency.value = f
      o.connect(g); o.start(t); o.stop(t + ms / 1000)
    }
  } catch { /* no sound available */ }
}

export function ring(kind: 'in' | 'out') {
  stopRing()
  const play = kind === 'in'
    ? () => { beep([784, 988], 180); beep([784, 988], 180, 0.12, 260); beep([1175], 260, 0.1, 520) }
    : () => beep([440, 480], 1200, 0.06)
  play()
  timer = setInterval(play, kind === 'in' ? 2200 : 3500)
  if (kind === 'in' && navigator.vibrate) { navigator.vibrate([400, 300, 400]); vib = setInterval(() => navigator.vibrate?.([400, 300, 400]), 2200) }
}
export function stopRing() {
  if (timer) clearInterval(timer)
  if (vib) clearInterval(vib)
  timer = vib = null
  navigator.vibrate?.(0)
}
export function tone(kind: 'join' | 'end' | 'sent') {
  if (kind === 'join') { beep([660], 120, 0.08); beep([880], 160, 0.08, 130) }
  if (kind === 'end') { beep([660], 140, 0.08); beep([440], 200, 0.08, 150) }
  if (kind === 'sent') beep([1200], 60, 0.03)
}
