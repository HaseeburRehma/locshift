import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TimeEntry, MonthlyTimeData } from '@/lib/types'
import { useUser } from '@/lib/user-context'
import { groupByMonth } from '@/lib/times/calculations'
import { DEFAULT_MIN_HOURS_MONTH } from '@/lib/reports/monthly-report'
import { fetchAllPages } from '@/lib/supabase/paginate'
import { useCoalescedRefetch } from '@/hooks/useCoalescedRefetch'

type Supabase = ReturnType<typeof createClient>

/**
 * Time entries of one employee for one calendar year (the period the time
 * account shows: "Stundensaldo (lfd. Jahr)"), paged past PostgREST's
 * 1000-row cap, plus the employee's Mindeststunden/Monat (monthly target).
 */
export async function fetchEmployeeYear(supabase: Supabase, employeeId: string, year = new Date().getFullYear()) {
  const [entries, prof] = await Promise.all([
    fetchAllPages<TimeEntry>((from, to) =>
      supabase
        .from('time_entries')
        .select('*')
        .eq('employee_id', employeeId)
        .gte('date', `${year}-01-01`)
        .lte('date', `${year}-12-31`)
        .order('date', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to),
    ),
    supabase.from('profiles').select('min_hours_month').eq('id', employeeId).maybeSingle(),
  ])
  const raw = (prof.data as { min_hours_month: number | null } | null)?.min_hours_month
  const minHoursMonth = raw == null ? DEFAULT_MIN_HOURS_MONTH : Number(raw)
  return { entries: entries.data, minHoursMonth, error: entries.error ?? prof.error }
}

export function useTimeAccount(employeeId?: string, year?: number) {
  const [monthlyData, setMonthlyData] = useState<MonthlyTimeData[]>([])
  const [totalBalance, setTotalBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  const { profile } = useUser()
  const supabase = createClient()

  const targetId = employeeId || profile?.id
  const targetYear = year ?? new Date().getFullYear()

  const fetchAccount = async (silent = false) => {
    if (!targetId || !profile?.organization_id) return
    if (!silent) setLoading(true)
    const { entries, minHoursMonth, error } = await fetchEmployeeYear(supabase, targetId, targetYear)
    if (!error) {
      const grouped = groupByMonth(entries, minHoursMonth)
      setMonthlyData(grouped)
      setTotalBalance(grouped.reduce((sum, m) => sum + m.difference, 0))
    } else {
      console.error('[useTimeAccount] Fetch error:', error)
    }
    setLoading(false)
  }

  const scheduleRefresh = useCoalescedRefetch(() => fetchAccount(true))

  useEffect(() => {
    if (!targetId || !profile?.organization_id) return

    fetchAccount()

    // Real-time synchronization (bursts coalesced)
    const channel = supabase
      .channel(`time-account-${targetId}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'time_entries',
        filter: `employee_id=eq.${targetId}`
      }, () => scheduleRefresh())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, targetYear, profile?.organization_id, supabase, scheduleRefresh])

  return { monthlyData, totalBalance, loading }
}
