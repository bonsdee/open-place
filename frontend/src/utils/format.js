const pad = (n) => String(n).padStart(2, '0')

/** "2026-12-06" -> Date at local midnight (avoids UTC shift). */
export const parseDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const toISODate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const fmtDate = (iso) =>
  parseDate(iso).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })

export const fmtDateLong = (iso) =>
  parseDate(iso).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

export const fmtTime = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${pad(m)} ${suffix}`
}

export const fmtTimeRange = (s, e) => `${fmtTime(s)} – ${fmtTime(e)}`

export const fmtFee = (fee) => {
  const n = Number(fee)
  if (!n) return 'Free'
  return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })
}

export const monthShort = (iso) => parseDate(iso).toLocaleDateString('en-PH', { month: 'short' }).toUpperCase()
export const dayNum = (iso) => parseDate(iso).getDate()

export const isPast = (iso) => iso < toISODate(new Date())

/** Local Date for a session's date + "HH:mm[:ss]" time. */
export const sessionDate = (dateIso, time) => {
  const d = parseDate(dateIso)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d
}

export const hasEnded = (s, now = new Date()) => sessionDate(s.date, s.endTime) <= now

/** "Starts in 2h 15m", "Tomorrow, 6 PM", "In 3 days", "Happening now". */
export function countdown(s, now = new Date()) {
  const start = sessionDate(s.date, s.startTime)
  const end = sessionDate(s.date, s.endTime)
  if (now >= end) return 'Finished'
  if (now >= start) return 'Happening now'
  const mins = Math.round((start - now) / 60000)
  if (mins < 60) return `Starts in ${mins} min`
  if (mins < 24 * 60 && start.getDate() === now.getDate()) {
    const h = Math.floor(mins / 60), m = mins % 60
    return `Today · starts in ${h}h${m ? ` ${m}m` : ''}`
  }
  const days = Math.round((parseDate(s.date) - parseDate(toISODate(now))) / 86400000)
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}

export const greeting = (now = new Date()) => {
  const h = now.getHours()
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 0 })

export const mapsUrl = (address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

/** Downloads an .ics file so the player can add a session to their calendar. */
export function downloadIcs(s) {
  const pad2 = (n) => String(n).padStart(2, '0')
  const stamp = (d) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`
  const esc = (t = '') => t.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n')
  const now = new Date()
  const utc = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Open Place//EN', 'BEGIN:VEVENT',
    `UID:session-${s.id}@openplace`, `DTSTAMP:${utc}`,
    `DTSTART:${stamp(sessionDate(s.date, s.startTime))}`, `DTEND:${stamp(sessionDate(s.date, s.endTime))}`,
    `SUMMARY:${esc(`${s.title} · ${s.courtName}`)}`,
    `LOCATION:${esc(`${s.courtAddress}, ${s.courtCity}`)}`,
    `DESCRIPTION:${esc(`Open play pickleball. Fee: ${fmtFee(s.fee)} (pay at the venue).`)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `open-place-${s.date}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** "2026-12-16T23:59:00" (local date-time from the API) -> "Wed, Dec 16 · 11:59 PM" */
export const fmtDateTime = (iso) => {
  if (!iso) return ''
  const [d, t] = iso.split('T')
  return `${fmtDate(d)} · ${fmtTime(t.slice(0, 5))}`
}

/** Minutes:seconds left until an ISO instant, or null if passed. */
export const timeLeft = (isoInstant, now = new Date()) => {
  if (!isoInstant) return null
  const ms = new Date(isoInstant) - now
  if (ms <= 0) return null
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000)
  return `${m}:${String(s).padStart(2, '0')}`
}

export const REG_STATUS = {
  PENDING_PAYMENT: ['badge-wait', 'Awaiting payment'],
  CONFIRMED: ['badge-ok', 'Registered'],
  EXPIRED: ['', 'Expired'],
  CANCELLED: ['', 'Cancelled'],
  REFUND_DUE: ['badge-bad', 'Refund due'],
}

export const METHOD_LABEL = { gcash: 'GCash', paymaya: 'Maya', card: 'Card', qrph: 'QR Ph', grab_pay: 'GrabPay', dob: 'Online banking' }
