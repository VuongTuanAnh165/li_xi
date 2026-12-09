import { ref } from 'vue'

export type SoundKey = 'scan' | 'shake' | 'drumroll' | 'troll_brake' | 'jackpot'

const SOUND_PATHS: Record<SoundKey, string> = {
  scan: '/sounds/scan.mp3',
  shake: '/sounds/shake.mp3',
  drumroll: '/sounds/drumroll.mp3',
  troll_brake: '/sounds/troll_brake.mp3',
  jackpot: '/sounds/jackpot.mp3',
}

// Module-level singleton state so child components (e.g. FakeoutReveal)
// reuse the exact HTMLAudioElements unlocked by the parent page's user gesture.
const isUnlocked = ref(false)
const isMuted = ref(false)
const pool = new Map<SoundKey, HTMLAudioElement>()

function ensurePool(): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return
  if (pool.size > 0) return

  for (const [key, src] of Object.entries(SOUND_PATHS) as Array<[SoundKey, string]>) {
    try {
      const audio = new Audio(src)
      audio.preload = 'auto'
      audio.setAttribute('playsinline', 'true')
      pool.set(key, audio)
    } catch {
      // Safe fallback if browser blocks Audio construction
    }
  }
}

export function useSound() {
  function unlockAudio(): void {
    ensurePool()
    if (isUnlocked.value) return

    for (const audio of pool.values()) {
      try {
        const prevMuted = audio.muted
        audio.muted = true
        const p = audio.play()
        if (p && typeof p.then === 'function') {
          p.then(() => {
            audio.pause()
            audio.currentTime = 0
            audio.muted = prevMuted
            isUnlocked.value = true
          }).catch(() => {
            audio.muted = prevMuted
          })
        } else {
          audio.pause()
          audio.currentTime = 0
          audio.muted = prevMuted
          isUnlocked.value = true
        }
      } catch {
        // Ignore unlock errors on restricted WebViews
      }
    }
  }

  function play(key: SoundKey, opts?: { loop?: boolean; volume?: number; restart?: boolean }): void {
    if (isMuted.value) return
    ensurePool()
    const audio = pool.get(key)
    if (!audio) return

    try {
      audio.loop = opts?.loop ?? false
      audio.volume = opts?.volume ?? 0.9
      if (opts?.restart !== false) {
        audio.currentTime = 0
      }
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {})
      }
    } catch {
      // Never crash game flow due to audio restrictions
    }
  }

  function stop(key: SoundKey): void {
    const audio = pool.get(key)
    if (!audio) return
    try {
      audio.pause()
      audio.currentTime = 0
      audio.loop = false
    } catch {
      // ignore
    }
  }

  function stopAll(): void {
    for (const key of pool.keys()) {
      stop(key)
    }
  }

  function toggleMute(): boolean {
    isMuted.value = !isMuted.value
    if (isMuted.value) {
      stopAll()
    }
    return isMuted.value
  }

  return {
    isUnlocked,
    isMuted,
    unlockAudio,
    play,
    stop,
    stopAll,
    toggleMute,
  }
}
