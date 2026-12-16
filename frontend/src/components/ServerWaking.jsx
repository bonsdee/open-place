import { useEffect, useState } from 'react'

/** Small notice while a request is slow (the free server waking up). */
export default function ServerWaking() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const on = (e) => setSlow(e.detail)
    window.addEventListener('openplace:slow', on)
    return () => window.removeEventListener('openplace:slow', on)
  }, [])
  if (!slow) return null
  return (
    <div className="waking" role="status" aria-live="polite">
      <span className="waking-spin" aria-hidden="true" />
      <div>
        <strong>Waking up the server…</strong>
        <div className="small">After a quiet spell this can take up to a minute. Hang tight, it'll continue on its own.</div>
      </div>
    </div>
  )
}
