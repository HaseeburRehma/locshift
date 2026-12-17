import { TimeEntry, MonthlyTimeData } from '../types'
import { berlinDateKey } from '../time/berlin'
import { DEFAULT_MIN_HOURS_MONTH } from '../reports/monthly-report'

/**
 * Counts working days (Mon-Fri) in a specific month
 */
export function countWorkingDays(year: number, month: number): number {
  const startDate = new Date(year, month - 1, 1)
  const endDate = new Date(year, month, 0)
  let count = 0
  
  const current = new Date(startDate)
  while (current <= endDate) {
    const day = current.getDay()
    if (day !== 0 && day !== 6) { // skip Sat & Sun
      count++
    }
    current.setDate(current.getDate() + 1)
  }
  return count
}

/**
 * Groups time entries by month. The monthly target (Soll) is the employee's
 * Mindeststunden/Monat (profiles.min_hours_month, default 160) — the same
 * fixed value the monthly statement uses; absences never reduce it.
 * Months after the current German month get no target yet (planned
 * placeholders there must not show up as a deficit).
 */
export function groupByMonth(
  entries: TimeEntry[],
  targetHours: number = DEFAULT_MIN_HOURS_MONTH,
  currentMonthKey: string = berlinDateKey().slice(0, 7),
): MonthlyTimeData[] {
  const months: Record<string, MonthlyTimeData> = {}

  // 1. Process entries
  entries.forEach(entry => {
    // entry.date is a calendar date ("YYYY-MM-DD"); new Date() would read it
    // as UTC midnight and shift it into the previous month west of UTC.
    const key = String(entry.date).slice(0, 7)

    if (!months[key]) {
      const year = Number(key.slice(0, 4))
      const month = Number(key.slice(5, 7))
      months[key] = {
        key,
        year,
        month,
        workingDays: countWorkingDays(year, month),
        scheduledHours: key > currentMonthKey ? 0 : targetHours,
        actualHours: 0,
        difference: 0,
        entries: []
      }
    }

    // Ist = worked time only: planned placeholders and Gastfahrten (billing
    // spec §5, reported separately) do not count.
    if (!entry.is_planned && !entry.is_gastfahrt) months[key].actualHours += Number(entry.net_hours) || 0
    months[key].entries.push(entry)
  })

  // 2. Finalize calculations
  return Object.values(months)
    .map(m => ({ 
      ...m, 
      difference: m.actualHours - m.scheduledHours 
    }))
    .sort((a, b) => b.key.localeCompare(a.key)) // Sorted by newest month first
}
