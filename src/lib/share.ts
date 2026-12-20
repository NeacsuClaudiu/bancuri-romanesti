// Share & copy helpers that work on web and inside a Capacitor WebView.

import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { renderJokeImage } from './jokeImage'

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.polarbearstudio.bancuri'
const APP_TAG = `\n\n😂 Mai multe bancuri în Bancuri Românești: ${PLAY_URL}`
const IMAGE_CAPTION = `😂 Mai multe bancuri în Bancuri Românești: ${PLAY_URL}`

type ShareResult = 'shared' | 'copied' | 'cancel'

function isCancel(e: any): boolean {
  const msg = String(e?.message || e || '').toLowerCase()
  return e?.name === 'AbortError' || msg.includes('cancel')
}

/**
 * Trimite bancul ca imagine (cu logo + link spre Play) prin meniul de distribuire
 * al telefonului. Dacă imaginea nu se poate face (banc prea lung, eroare), trimite text.
 * Pe Android, WebView-ul nu are navigator.share, așa că folosim pluginul nativ Share.
 */
export async function shareJoke(text: string, id: string, category?: string): Promise<ShareResult> {
  let dataUrl: string | null = null
  try {
    dataUrl = await renderJokeImage(text, category)
  } catch {
    dataUrl = null
  }

  if (Capacitor.isNativePlatform()) {
    try {
      if (dataUrl) {
        const file = await Filesystem.writeFile({
          path: `banc-${id}.png`,
          data: dataUrl.split(',')[1],
          directory: Directory.Cache,
        })
        await Share.share({ text: IMAGE_CAPTION, files: [file.uri], dialogTitle: 'Trimite bancul' })
      } else {
        await Share.share({ text: text.trim() + APP_TAG, dialogTitle: 'Trimite bancul' })
      }
      return 'shared'
    } catch (e) {
      if (isCancel(e)) return 'cancel'
      // cade pe copiere
    }
    const ok = await copyText(text.trim() + APP_TAG)
    return ok ? 'copied' : 'cancel'
  }

  // Web: încearcă imaginea prin Web Share API cu fișiere, apoi text.
  const nav = navigator as any
  if (dataUrl && nav.share && nav.canShare) {
    try {
      const blob = await (await fetch(dataUrl)).blob()
      const file = new File([blob], `banc-${id}.png`, { type: 'image/png' })
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], text: IMAGE_CAPTION })
        return 'shared'
      }
    } catch (e) {
      if (isCancel(e)) return 'cancel'
    }
  }
  return shareText(text)
}

export function haptic(ms = 12) {
  try {
    if ('vibrate' in navigator) navigator.vibrate(ms)
  } catch {
    /* ignore */
  }
}

export async function shareText(text: string, title = 'Banc'): Promise<ShareResult> {
  const payload = text.trim() + APP_TAG
  if (typeof navigator !== 'undefined' && (navigator as any).share) {
    try {
      await (navigator as any).share({ title, text: payload })
      return 'shared'
    } catch (e: any) {
      if (e && e.name === 'AbortError') return 'cancel'
      // fall through to copy
    }
  }
  const ok = await copyText(payload)
  return ok ? 'copied' : 'cancel'
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through */
  }
  // Legacy fallback
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}
