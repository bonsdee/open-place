const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8080/api').replace(/\/$/, '')
const TOKEN_KEY = 'openplace_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// Free hosting sleeps when idle; the first request can take up to a minute. Tell the UI when a request is slow.
let slowCount = 0
const SLOW_MS = 3500
const setSlow = (delta) => {
  slowCount = Math.max(0, slowCount + delta)
  window.dispatchEvent(new CustomEvent('openplace:slow', { detail: slowCount > 0 }))
}

/** Fire-and-forget ping so a sleeping server starts waking up as soon as the site opens. */
export function warmUp() {
  fetch(BASE + '/health', { cache: 'no-store' }).catch(() => {})
}

async function request(method, path, body) {
  let markedSlow = false
  const timer = setTimeout(() => { markedSlow = true; setSlow(1) }, SLOW_MS)
  try {
    return await doRequest(method, path, body)
  } finally {
    clearTimeout(timer)
    if (markedSlow) setSlow(-1)
  }
}

async function doRequest(method, path, body) {
  const headers = { 'Content-Type': 'application/json' }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.")
  }

  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    if (res.status === 401 && token) {
      tokenStore.clear()
      window.dispatchEvent(new Event('openplace:logout'))
    }
    const err = new Error(data?.message || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
}
