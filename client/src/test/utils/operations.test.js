import { describe, expect, it } from 'vitest'
import {
  groupRoomsByStatus, toDateInput, tomorrowInput, formatMoney, parseRuleList, buildPrintableReport,
} from '../../hotelOwner/utils/operations'
import API_ENDPOINTS from '../../config/endpoints'

describe('owner operations helpers', () => {
  it('groups rooms into the five board states and maps legacy values', () => {
    const groups = groupRoomsByStatus([
      { _id: '1', housekeepingStatus: 'dirty' },
      { _id: '2', housekeepingStatus: 'clean' },
      { _id: '3', housekeepingStatus: 'in_progress' },
      { _id: '4', housekeepingStatus: 'inspection' },
      { _id: '5', housekeepingStatus: 'maintenance' },
      { _id: '6', housekeepingStatus: 'unknown' },
    ])
    expect(Object.keys(groups)).toEqual(['dirty', 'cleaning', 'inspected', 'ready', 'maintenance'])
    expect(groups.ready.map((r) => r._id)).toEqual(['2'])
    expect(groups.cleaning.map((r) => r._id)).toEqual(['3'])
    expect(groups.inspected.map((r) => r._id)).toEqual(['4'])
    expect(groups.dirty).toHaveLength(1)
    expect(groups.maintenance).toHaveLength(1)
  })

  it('produces date-input strings and tomorrow is after today', () => {
    expect(toDateInput(new Date('2026-06-01T23:30:00Z'))).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(tomorrowInput() > toDateInput()).toBe(true)
  })

  it('formats money and falls back for an unknown currency', () => {
    expect(formatMoney(12.5, 'USD')).toContain('12.50')
    expect(formatMoney('bad', 'USD')).toContain('0.00')
  })

  it('validates owner-edited pricing rule lists', () => {
    expect(parseRuleList('[]', 'season')).toEqual([])
    expect(parseRuleList('[{ "minNights": 7, "discount": 0.1 }]', 'los')).toHaveLength(1)
    expect(parseRuleList('[{ "minNights": 7, "discount": 2 }]', 'los')).toHaveProperty('error')
    expect(parseRuleList('[{ "name": "x", "start": "Jun 1", "end": "08-31", "multiplier": 1 }]', 'season')).toHaveProperty('error')
    expect(parseRuleList('{ nope', 'season')).toHaveProperty('error')
  })

  it('escapes printable report content', () => {
    const html = buildPrintableReport('Tax <report>', 'Revenue $100', [{ status: '<script>' }])
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;report&gt;')
  })

  it('exposes every operations endpoint', () => {
    const ops = API_ENDPOINTS.operations
    for (const key of ['frontDesk', 'guestSearch', 'walkIn', 'assignRoom', 'checkIn', 'checkOut', 'housekeeping', 'pricing', 'reports', 'analytics']) {
      expect(ops[key]).toMatch(/^\/api\/operations\//)
    }
    expect(ops.bookingStatus('abc')).toBe('/api/operations/front-desk/abc/status')
    expect(ops.housekeepingRoom('r1')).toBe('/api/operations/housekeeping/r1')
  })
})
