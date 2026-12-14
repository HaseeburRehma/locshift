/** Change request Rheinmaasrail, Dec 2026 — the four points with the client's own examples. */
import { describe, expect, it } from 'vitest'
import { buildMonthlyReport, type ReportEntry } from '@/lib/reports/monthly-report'
import { buildMonthOverview } from '@/lib/reports/overview-report'
import { formatHoursClock } from '@/lib/time/format'
import { toInstantIso } from '@/lib/time/shift-hours'
import { travelFields, travelMinutes } from '@/lib/time/travel'
import { missingShiftFields } from '@/lib/times/required-fields'

let n = 0
const shift = (date: string, to: number, from: number, extra: Partial<ReportEntry> = {}): ReportEntry => ({
  id: `e${++n}`, employee_id: 'u1', date, start_time: toInstantIso(date, '08:00'), end_time: toInstantIso(date, '16:00'),
  break_minutes: 0, net_hours: 8, is_verified: true, submitted_at: toInstantIso(date, '17:00'),
  gastfahrt_to_minutes: to, gastfahrt_from_minutes: from, ...extra,
})
const report = (entries: ReportEntry[], more = {}) =>
  buildMonthlyReport({ employee: { id: 'u1', name: 'test 1' }, month: '2026-12', entries, ...more })

describe('Point 4 – guest trips inside the shift', () => {
  const r = report([shift('2026-12-01', 75, 45), shift('2026-12-02', 30, 60)], {
    pay: [{ validFrom: '2026-01-01', hourlyWage: 20, guestHourlyWage: 12 }],
  })
  const rows = r.days.flatMap((d) => d.rows)
  it('worked example: 1h15 + 45min = 2:00, 30min + 1h00 = 1:30, month 3:30', () => {
    expect(rows.map((x) => formatHoursClock(x.gastfahrtHours))).toEqual(['2:00', '1:30'])
    expect(formatHoursClock(r.totals.gastfahrtHours)).toBe('3:30')
  })
  it('worked hours stay separate', () => {
    expect(rows.map((x) => x.workHours)).toEqual([8, 8])
    expect(r.totals.workHours).toBe(16)
    expect(r.totals.actualHours).toBe(16)
  })
  it('paid with the Gastfahrt wage, no surcharges', () => {
    expect(r.totals.gastfahrtAmount).toBe(42)
    expect(r.totals.baseAmount).toBe(320)
    expect(r.totals.surchargeTotal).toBe(0)
  })
  it('one-way and empty', () => {
    const x = report([shift('2026-12-01', 50, 0), shift('2026-12-02', 0, 20), shift('2026-12-03', 0, 0), shift('2026-12-04', 0, 0, { gastfahrt_to_minutes: null, gastfahrt_from_minutes: undefined })])
    expect(x.days.flatMap((d) => d.rows).map((y) => formatHoursClock(y.gastfahrtHours))).toEqual(['0:50', '0:20', '0:00', '0:00'])
    expect(formatHoursClock(x.totals.gastfahrtHours)).toBe('1:10')
  })
  it('minutes ≥ 60 roll over; odd minutes add up exactly over a month', () => {
    expect(travelMinutes('', '90')).toBe(90)
    expect(travelFields(90)).toEqual({ hours: '1', minutes: '30' })
    expect(travelFields(travelMinutes('1', '75'))).toEqual({ hours: '2', minutes: '15' })
    expect(travelMinutes('', '')).toBe(0)
    expect(travelFields(0)).toEqual({ hours: '', minutes: '' })
    expect(travelMinutes('99', '999')).toBe(1440)
    const days = Array.from({ length: 31 }, (_, i) => shift(`2026-12-${String(i + 1).padStart(2, '0')}`, 7, 13 + (i % 3)))
    const minutes = days.reduce((s, d) => s + d.gastfahrt_to_minutes! + d.gastfahrt_from_minutes!, 0)
    expect(formatHoursClock(report(days).totals.gastfahrtHours)).toBe(formatHoursClock(minutes / 60))
  })
  it('every minute value displays exactly as entered', () => {
    for (let m = 0; m <= 1440; m++) {
      const x = report([shift('2026-12-01', m, 0)])
      expect(formatHoursClock(x.totals.gastfahrtHours)).toBe(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`)
    }
  })
  it('an old entry marked as Gastfahrt still counts as guest hours', () => {
    const x = report([shift('2026-12-01', 30, 0, { is_gastfahrt: true })])
    expect(formatHoursClock(x.totals.gastfahrtHours)).toBe('8:30')
    expect(x.totals.workHours).toBe(0)
  })
  it('the overview shows the same total', () => {
    const o = buildMonthOverview({ month: '2026-12', employees: [{ id: 'u1', name: 'test 1' }], entries: [shift('2026-12-01', 75, 45), shift('2026-12-02', 30, 60)] })
    expect(formatHoursClock(o.totals.gastfahrtHours)).toBe('3:30')
    expect(o.totals.workHours).toBe(16)
  })
})

describe('Point 1 – required fields', () => {
  const ok = { date: '2026-12-01', startTime: '08:00', endTime: '16:00' }
  it('complete → nothing to report', () => expect(missingShiftFields(ok)).toEqual([]))
  it('one missing field is named', () => {
    expect(missingShiftFields({ ...ok, endTime: '' })).toEqual([{ field: 'endTime', message: 'Bitte trage die Endzeit ein.' }])
  })
  it('all missing fields at once, in screen order', () => {
    expect(missingShiftFields({ date: '', startTime: ' ', endTime: '' }).map((m) => m.field)).toEqual(['date', 'startTime', 'endTime'])
  })
  it('unreadable times are named too', () => {
    expect(missingShiftFields({ ...ok, startTime: '8 Uhr', endTime: '25:00' }).map((m) => m.message)).toEqual(['Bitte prüfe die Startzeit (HH:MM).', 'Bitte prüfe die Endzeit (HH:MM).'])
  })
})

describe('Point 3 – minimum hours per month', () => {
  it('160 in a 28-day and a 31-day month, also with absences', () => {
    for (const month of ['2026-02', '2026-12']) {
      expect(report([], { month }).totals.targetHours).toBe(160)
      expect(report([], { month, absences: [{ employee_id: 'u1', start_date: `${month}-02`, end_date: `${month}-13`, kind: 'vacation' }] }).totals.targetHours).toBe(160)
    }
  })
  it('editable per employee, also 0; actual vs. target', () => {
    const r = report([shift('2026-12-01', 60, 0)], { minHoursMonth: 120 })
    expect(r.totals.targetHours).toBe(120)
    expect(r.totals.differenceHours).toBe(-112)
    expect(report([], { minHoursMonth: 0 }).totals.targetHours).toBe(0)
  })
})
