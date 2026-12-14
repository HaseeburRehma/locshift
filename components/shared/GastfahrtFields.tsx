'use client'

/**
 * Gastfahrt zum / vom Dienst — travel time in hours + minutes inside one
 * shift (change request Dec 2026, point 4). Values are minutes.
 */

import React, { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { formatHoursClock } from '@/lib/time/format'
import { travelFields, travelMinutes } from '@/lib/time/travel'

interface Props {
  toMinutes: number
  fromMinutes: number
  onChange: (toMinutes: number, fromMinutes: number) => void
  locale?: 'de' | 'en'
}

export function GastfahrtFields({ toMinutes, fromMinutes, onChange, locale = 'de' }: Props) {
  const L = (de: string, en: string) => (locale === 'de' ? de : en)
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-3">
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(13.5rem,1fr))]">
        <Duration label={L('Gastfahrt zum Dienst', 'Guest trip to duty')} value={toMinutes} onChange={(v) => onChange(v, fromMinutes)} L={L} />
        <Duration label={L('Gastfahrt vom Dienst', 'Guest trip from duty')} value={fromMinutes} onChange={(v) => onChange(toMinutes, v)} L={L} />
      </div>
      <p className="flex items-center justify-between text-sm font-bold text-violet-700">
        <span>{L('Gastfahrt gesamt', 'Guest trips total')}</span>
        <span className="tabular-nums">{formatHoursClock((toMinutes + fromMinutes) / 60)} {L('Std.', 'h')}</span>
      </p>
      <p className="text-[11px] text-slate-400">{L('Zählt nicht zu den Arbeitsstunden, wird separat ausgewiesen.', 'Not counted as working hours, shown separately.')}</p>
    </div>
  )
}

function Duration({ label, value, onChange, L }: { label: string; value: number; onChange: (v: number) => void; L: (de: string, en: string) => string }) {
  const [text, setText] = useState(() => travelFields(value))
  // Another shift was opened or a value came from outside.
  useEffect(() => {
    setText((t) => (travelMinutes(t.hours, t.minutes) === value ? t : travelFields(value)))
  }, [value])
  const edit = (next: { hours: string; minutes: string }) => {
    setText(next)
    onChange(travelMinutes(next.hours, next.minutes))
  }
  const digits = (s: string) => s.replace(/\D/g, '')
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-xs font-semibold text-slate-600">{label}</legend>
      {/* 90 min rolls over to 1 h 30 when the field is left. */}
      <div className="flex items-center gap-2" onBlur={() => setText(travelFields(value))}>
        <Input inputMode="numeric" maxLength={2} placeholder="0" value={text.hours} onChange={(e) => edit({ ...text, hours: digits(e.target.value) })} className="h-11 w-16 rounded-xl text-center font-bold tabular-nums bg-white" aria-label={`${label} – ${L('Stunden', 'hours')}`} />
        <span className="text-xs font-bold text-slate-400">{L('Std.', 'h')}</span>
        <Input inputMode="numeric" maxLength={3} placeholder="0" value={text.minutes} onChange={(e) => edit({ ...text, minutes: digits(e.target.value) })} className="h-11 w-16 rounded-xl text-center font-bold tabular-nums bg-white" aria-label={`${label} – ${L('Minuten', 'minutes')}`} />
        <span className="text-xs font-bold text-slate-400">Min.</span>
      </div>
    </fieldset>
  )
}
