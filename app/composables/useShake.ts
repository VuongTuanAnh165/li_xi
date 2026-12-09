import { onUnmounted, ref } from 'vue'

export function isRestrictedWebView(ua: string): boolean {
  return /Zalo|FBAN|FBAV|FB_IAB|Messenger|Line\//i.test(ua)
}

export interface UseShakeOptions {
  onThreshold10?: () => void
  onComplete?: () => void
  onStepPulse?: () => void
}

export function useShake(options: UseShakeOptions = {}) {
  const progress = ref(0)
  const mode = ref<'motion' | 'tap'>('motion')
  const isRunning = ref(false)

  let permissionState: 'unknown' | 'granted' | 'denied' = 'unknown'
  let threshold10Fired = false
  let completedFired = false
  let lastMotionAt = 0
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null
  let holdTimer: ReturnType<typeof setInterval> | null = null
  let activeMotionListener: ((e: DeviceMotionEvent) => void) | null = null

  function bumpProgress(delta: number) {
    if (!isRunning.value || completedFired) return
    progress.value = Math.min(100, Math.round((progress.value + delta) * 10) / 10)
    options.onStepPulse?.()

    if (!threshold10Fired && progress.value >= 10) {
      threshold10Fired = true
      options.onThreshold10?.()
    }
    if (!completedFired && progress.value >= 100) {
      completedFired = true
      stop()
      options.onComplete?.()
    }
  }

  /**
   * Must be invoked synchronously inside a user click/pointerdown handler for iOS Safari.
   */
  function requestPermissionSync(): void {
    if (typeof window === 'undefined') return
    if (isRestrictedWebView(navigator.userAgent || '')) {
      mode.value = 'tap'
      permissionState = 'denied'
      return
    }

    const dm = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>
    } | undefined

    if (dm && typeof dm.requestPermission === 'function') {
      try {
        dm.requestPermission()
          .then((res) => {
            permissionState = res === 'granted' ? 'granted' : 'denied'
            if (permissionState === 'denied') {
              mode.value = 'tap'
            }
          })
          .catch(() => {
            permissionState = 'denied'
            mode.value = 'tap'
          })
      } catch {
        permissionState = 'denied'
        mode.value = 'tap'
      }
    } else if (dm) {
      permissionState = 'granted'
    } else {
      permissionState = 'denied'
      mode.value = 'tap'
    }
  }

  function start(): void {
    if (typeof window === 'undefined' || isRunning.value) return
    isRunning.value = true
    progress.value = 0
    threshold10Fired = false
    completedFired = false

    if (
      isRestrictedWebView(navigator.userAgent || '') ||
      permissionState === 'denied' ||
      !('DeviceMotionEvent' in window)
    ) {
      mode.value = 'tap'
      return
    }

    mode.value = 'motion'
    let sawSensorEvent = false

    activeMotionListener = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity || e.acceleration
      if (!acc) return
      const x = acc.x ?? 0
      const y = acc.y ?? 0
      const z = acc.z ?? 0
      const mag = Math.sqrt(x * x + y * y + z * z)
      if (mag > 0) {
        sawSensorEvent = true
      }
      // Shake threshold above normal gravity (~9.8 m/s^2)
      if (mag > 14.5) {
        const now = Date.now()
        if (now - lastMotionAt > 110) {
          lastMotionAt = now
          bumpProgress(8.5)
        }
      }
    }

    window.addEventListener('devicemotion', activeMotionListener, { passive: true })

    // Auto-fallback to tap mode if no sensor event arrives within 1000ms (Desktop / Zalo / blocked)
    fallbackTimer = setTimeout(() => {
      if (!sawSensorEvent && isRunning.value && progress.value < 15) {
        mode.value = 'tap'
      }
    }, 1000)
  }

  function triggerManualTap(): void {
    bumpProgress(12.5)
  }

  function setManualHolding(active: boolean): void {
    if (holdTimer) {
      clearInterval(holdTimer)
      holdTimer = null
    }
    if (active && isRunning.value && !completedFired) {
      bumpProgress(6)
      holdTimer = setInterval(() => {
        bumpProgress(4.5)
      }, 120)
    }
  }

  function stop(): void {
    isRunning.value = false
    if (fallbackTimer) {
      clearTimeout(fallbackTimer)
      fallbackTimer = null
    }
    if (holdTimer) {
      clearInterval(holdTimer)
      holdTimer = null
    }
    if (activeMotionListener && typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', activeMotionListener)
      activeMotionListener = null
    }
  }

  onUnmounted(stop)

  return {
    progress,
    mode,
    isRunning,
    requestPermissionSync,
    start,
    stop,
    triggerManualTap,
    setManualHolding,
  }
}
