import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
export const googleEnabled = Boolean(CLIENT_ID)

let scriptPromise
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://accounts.google.com/gsi/client'
      s.async = true
      s.defer = true
      s.onload = resolve
      s.onerror = () => { scriptPromise = null; reject(new Error('load failed')) }
      document.head.appendChild(s)
    })
  }
  return scriptPromise
}

/**
 * "Continue with Google" button (Google Identity Services, popup mode).
 * Calls onCredential(idToken) — the backend verifies the token. Renders nothing if VITE_GOOGLE_CLIENT_ID isn't set.
 */
export default function GoogleButton({ onCredential, text = 'continue_with' }) {
  const ref = useRef(null)
  const cb = useRef(onCredential)
  cb.current = onCredential
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!googleEnabled) return
    let cancelled = false
    loadGoogleScript().then(() => {
      if (cancelled || !ref.current) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (res) => cb.current(res.credential),
        ux_mode: 'popup',
        auto_select: false,
        cancel_on_tap_outside: true,
      })
      const width = Math.max(200, Math.min(400, Math.round(ref.current.offsetWidth)))
      window.google.accounts.id.renderButton(ref.current, {
        type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text, logo_alignment: 'center', width,
      })
    }).catch(() => !cancelled && setFailed(true))
    return () => { cancelled = true }
  }, [text])

  if (!googleEnabled) return null
  if (failed) return <p className="faint small center">Google sign-in couldn't load. Check your connection or ad blocker.</p>
  return <div ref={ref} className="google-btn" />
}

export function OrDivider({ children = 'or' }) {
  return <div className="or-divider"><span>{children}</span></div>
}
