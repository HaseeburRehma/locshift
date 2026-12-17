'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TimeAccount, TimeEntry } from '@/lib/types'
import { groupByMonth } from '@/lib/times/calculations'
import { DEFAULT_MIN_HOURS_MONTH } from '@/lib/reports/monthly-report'
import { useUser } from '@/lib/user-context'
import { fetchAllPages } from '@/lib/supabase/paginate'
import { useCoalescedRefetch } from '@/hooks/useCoalescedRefetch'
import { hideInternal } from '@/lib/profiles/internal'

export function useOrganizationTimeAccounts() {
  const [accounts, setAccounts] = useState<TimeAccount[]>([])
  const [loading, setLoading] = useState(true)
  const { profile } = useUser()
  const supabase = createClient()
  const suffix = useRef(Math.random().toString(36).slice(2, 8))

  const fetchAccounts = useCallback(async (isSilent = false) => {
    if (!profile?.organization_id) return
    if (!isSilent) setLoading(true)

    // 1. Fetch all employees in the organization
    const { data: employees, error: empError } = await hideInternal(
      supabase
        .from('profiles')
        .select('id, full_name, role, min_hours_month')
        .eq('organization_id', profile.organization_id)
        .eq('role', 'employee'),
      profile,
    )

    if (empError) {
      console.error('[useOrgTimeAccounts] Emp fetch error:', empError)
      setLoading(false)
      return
    }

    // 2. Time entries of the current year (the period the time account
    //    shows), paged past PostgREST's 1000-row cap.
    const year = new Date().getFullYear()
    const orgId = profile.organization_id
    const { data: entries, error: entriesError } = await fetchAllPages<TimeEntry>(
      (from, to) =>
        supabase
          .from('time_entries')
          // Same month grouping as the employee's own time account; Ist
          // excludes planned placeholders and Gastfahrten (spec §5).
          .select('id, employee_id, date, net_hours, is_planned, is_gastfahrt')
          .eq('organization_id', orgId)
          .gte('date', `${year}-01-01`)
          .lte('date', `${year}-12-31`)
          .order('date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to),
    )

    if (entriesError) {
      console.error('[useOrgTimeAccounts] Entries fetch error:', entriesError)
      setLoading(false)
      return
    }

    const entriesByEmployee = new Map<string, TimeEntry[]>()
    for (const e of entries) {
      const list = entriesByEmployee.get(e.employee_id)
      if (list) list.push(e)
      else entriesByEmployee.set(e.employee_id, [e])
    }

    // 3. Map to TimeAccount interface: target = Mindeststunden/Monat per
    //    month (default 160), balance = sum of the monthly differences.
    const calculatedAccounts: TimeAccount[] = (employees as { id: string; full_name: string | null; min_hours_month: number | null }[]).map(emp => {
      const target_hours = emp.min_hours_month == null ? DEFAULT_MIN_HOURS_MONTH : Number(emp.min_hours_month)
      const months = groupByMonth(entriesByEmployee.get(emp.id) ?? [], target_hours)

      return {
        employee_id: emp.id,
        full_name: emp.full_name || 'Unnamed Employee',
        target_hours,
        actual_hours: months.reduce((sum, m) => sum + m.actualHours, 0),
        balance: months.reduce((sum, m) => sum + m.difference, 0),
      }
    })

    setAccounts(calculatedAccounts)
    setLoading(false)
  }, [profile?.organization_id, supabase])

  const scheduleRefresh = useCoalescedRefetch(() => fetchAccounts(true))

  useEffect(() => {
    fetchAccounts()

    if (!profile?.organization_id) return

    // Real-time synchronization for operational accounts list
    // Syncs when any time entry in the organization changes (bursts coalesced)
    const channel = supabase
      .channel(`org-time-accounts-sync-${profile.organization_id}-${suffix.current}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'time_entries',
        filter: `organization_id=eq.${profile.organization_id}`
      }, () => scheduleRefresh())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [profile?.organization_id, fetchAccounts, supabase, scheduleRefresh])

  return { accounts, loading, refresh: fetchAccounts }
}
