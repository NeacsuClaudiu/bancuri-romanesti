// Cererea de notă din aplicație (fereastra Google Play „Dă o notă", fără să ieși din app).
// O cerem doar în momente bune: după ce omul a citit destule bancuri și închide
// cititorul, sau imediat după ce a trimis un banc. Google limitează oricum câte
// ferestre apar, dar și noi păstrăm distanța ca să nu deranjăm.

import { Capacitor } from '@capacitor/core'
import { InAppReview } from '@capacitor-community/in-app-review'

const LAST_KEY = 'bancuri-review-last'
const COUNT_KEY = 'bancuri-review-count'
const MIN_READS = 20
const GAP_MS = 45 * 24 * 60 * 60 * 1000
const MAX_ASKS = 4

function num(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    return 0
  }
}

export async function maybeAskReview(readCount: number, sharedCount = 0): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  if (readCount < MIN_READS && sharedCount < 1) return
  if (num(COUNT_KEY) >= MAX_ASKS) return
  if (Date.now() - num(LAST_KEY) < GAP_MS) return
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()))
    localStorage.setItem(COUNT_KEY, String(num(COUNT_KEY) + 1))
  } catch {
    /* ignore */
  }
  try {
    await InAppReview.requestReview()
  } catch {
    /* fără Play Services / app instalată din afara magazinului: nimic */
  }
}
