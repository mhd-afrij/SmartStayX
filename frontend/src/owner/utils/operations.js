// operations.js — pure helpers shared by the owner operations pages.
export const HOUSEKEEPING_STATES = [
  { key: 'dirty', label: 'Dirty' },
  { key: 'cleaning', label: 'Cleaning' },
  { key: 'inspected', label: 'Inspected' },
  { key: 'ready', label: 'Ready' },
  { key: 'maintenance', label: 'Maintenance' },
]

export const BED_TYPES = [
  { value: 'unknown', label: 'Not specified' },
  { value: 'single', label: 'Single' },
  { value: 'double', label: 'Double' },
  { value: 'twin', label: 'Twin' },
  { value: 'queen', label: 'Queen' },
  { value: 'king', label: 'King' },
  { value: 'suite', label: 'Suite' },
]

// Legacy server values are presented on the five-state board.
const LEGACY = { clean: 'ready', in_progress: 'cleaning', inspection: 'inspected' }
const boardStatus = (status) => LEGACY[status] || status

export const groupRoomsByStatus = (rooms = []) => {
  const groups = HOUSEKEEPING_STATES.reduce((acc, state) => ({ ...acc, [state.key]: [] }), {})
  for (const room of rooms) {
    const key = boardStatus(room.housekeepingStatus)
    if (groups[key]) groups[key].push(room)
  }
  return groups
}

// yyyy-mm-dd in local time — the shape the date inputs and Zod validator expect.
export const toDateInput = (date = new Date()) => {
  const d = new Date(date)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const tomorrowInput = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return toDateInput(d)
}

export const formatMoney = (value, currency = 'USD') => {
  const amount = Number(value) || 0
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

// Parses an owner-edited JSON rule list; returns null with the reason when invalid.
export const parseRuleList = (text, kind) => {
  if (!String(text).trim()) return []
  try {
    const parsed = JSON.parse(text)
    if (!Array.isArray(parsed)) return { error: 'Must be a JSON array' }
    if (kind === 'los') {
      if (parsed.some((r) => !Number.isInteger(r.minNights) || r.minNights < 1 || typeof r.discount !== 'number' || r.discount < 0 || r.discount > 1)) {
        return { error: 'Each tier needs minNights ≥ 1 and discount 0–1' }
      }
    } else if (parsed.some((r) => !r.name || !/^\d{2}-\d{2}$/.test(r.start || '') || !/^\d{2}-\d{2}$/.test(r.end || '') || typeof r.multiplier !== 'number' || r.multiplier < 0.1)) {
      return { error: 'Each season needs name, MM-DD start/end and multiplier ≥ 0.1' }
    }
    return parsed
  } catch {
    return { error: 'Invalid JSON' }
  }
}

// Builds a printable HTML document for the browser's Save-as-PDF flow.
export const buildPrintableReport = (title, summary, rows) => {
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const cells = rows.map((row) => `<tr>${Object.values(row).map((value) => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')
  const headers = rows.length ? Object.keys(rows[0]) : []
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title>
<style>body{font-family:Arial,sans-serif;margin:2rem;color:#18130d}h1{font-size:1.4rem}table{width:100%;border-collapse:collapse;margin-top:1rem}th,td{border:1px solid #bbb;padding:.5rem;text-align:left}th{background:#efe7d6}p{color:#5c4a32}</style>
</head><body><h1>${escape(title)}</h1><p>${escape(summary)}</p><table><thead><tr>${headers.map((h) => `<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${cells}</tbody></table></body></html>`
}
