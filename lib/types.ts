// ──────────────────────────────────────────────────────────
// LOKSHIFT CORE TYPES
// ──────────────────────────────────────────────────────────

import { 
  LeadRow, 
  TechnicianRow, 
  JobRow, 
  MatchResult as MatchResultDB, 
  QualificationResult as QualificationResultDB,
  UserRole as DBUserRole
} from './types/database.types'

export type UserRole = DBUserRole | 'employee' | 'administrator'
export type Lead = LeadRow & {
  technician?: TechnicianRow;
}
export type Technician = TechnicianRow & {
  jobs?: JobRow[];
}
export type Job = JobRow & {
  lead?: LeadRow;
  technician?: TechnicianRow;
}
export type MatchResult = MatchResultDB
export type QualificationResult = QualificationResultDB

export const EVENT_COLORS = {
  birthday:   '#A78BFA',  // purple
  meeting:    '#60A5FA',  // blue
  shift:      '#F472B6',  // pink
  sick_leave: '#10B981',  // green (emerald-500)
  event:      '#0064E0',  // default blue
  holiday:    '#F59E0B',  // yellow (amber-500)
  other:      '#94A3B8',  // gray
} as const

export interface Profile {
  id: string
  organization_id: string | null
  full_name: string | null
  email: string | null
  role: UserRole
  avatar_url: string | null
  is_active: boolean
  /** Internal test/support account, hidden from client views (QA cleanup). */
  is_internal?: boolean | null
  onboarding_completed: boolean
  must_change_password?: boolean
  target_hours: number
  working_time_model_id?: string | null
  last_lat: number | null
  last_lng: number | null
  last_location_update: string | null
  created_at: string
  updated_at: string
}

export interface WorkingTimeModel {
  id: string
  organization_id: string
  name: string
  description: string | null
  target_hours_per_week: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Organization {
  id: string
  name: string
  slug: string
  logo_url: string | null
  settings: Record<string, any>
  // Phase 2 #11 — configurable Spesen (meal allowance) rates
  spesen_rate_partial?: number
  spesen_rate_full?: number
  created_at: string
  updated_at: string
}

export interface Customer {
  id: string
  organization_id: string
  name: string
  address: string | null
  contact_person: string | null
  contact_info: string | null // Legacy field
  email: string | null
  phone: string | null
  notes: string | null
  latitude: number | null
  longitude: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Plan {
  id: string
  organization_id: string
  /** null = unbesetzte Schicht */
  employee_id: string | null
  creator_id: string
  customer_id: string | null
  start_time: string
  end_time: string
  route: string | null
  location: string | null
  notes: string | null
  /** Schichtbezeichnung, z. B. "D-ZILB SN 2" */
  shift_name?: string | null
  status: 'draft' | 'assigned' | 'confirmed' | 'rejected' | 'cancelled'
  rejection_reason: string | null
  // Phase 2 #11 — overnight stay + hotel
  overnight_stay?: boolean
  hotel_address?: string | null
  // Phase 3 #1 — Start / destination Betriebsstellen
  start_location_id?: string | null
  destination_location_id?: string | null
  // Phase 3 #10 — Gastfahrt
  is_gastfahrt?: boolean
  /** Gastfahrt zum / vom Dienst in minutes — separate from net_hours. */
  gastfahrt_to_minutes?: number
  gastfahrt_from_minutes?: number
  created_at: string
  updated_at: string
  // Joined fields
  employee?: Profile
  customer?: Customer
  start_location?: OperationalLocation | null
  destination_location?: OperationalLocation | null
}

// Phase 3 #1 — Operational locations (Betriebsstellen)
export type OperationalLocationType = 'depot' | 'station' | 'yard' | 'workshop' | 'office' | 'other'

export interface OperationalLocation {
  id: string
  organization_id: string
  name: string
  short_code: string | null
  type: OperationalLocationType
  address: string | null
  latitude: number | null
  longitude: number | null
  is_active: boolean
  notes: string | null
  // CR #1 follow-up — optional contact number per Betriebsstelle
  phone_number?: string | null
  /** RIL100 import (billing spec section 9). */
  ril100_type?: string | null
  ril100_status?: string | null
  plc_code?: string | null
  /** Station number (IBNR), unique per organisation. */
  ibnr?: string | null
  /** "RIL100 30.10.2026" for imported rows, null when created in the app. */
  source?: string | null
  created_at: string
  updated_at: string
}

// Phase 2 #8 — Shift templates
export interface ShiftTemplate {
  id: string
  organization_id: string
  creator_id: string
  name: string
  customer_id: string | null
  start_time: string      // 'HH:MM'
  end_time: string        // 'HH:MM'
  duration_days: number
  route: string | null
  location: string | null
  overnight_stay: boolean
  hotel_address: string | null
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  customer?: { id: string; name: string }
}

export interface TimeEntry {
  id: string
  organization_id: string
  employee_id: string
  plan_id?: string
  customer_id?: string
  date: string                    // 'YYYY-MM-DD'
  start_time: string              // ISO timestamp
  end_time: string                // ISO timestamp
  break_minutes: number
  /** Always recalculated by the DB trigger time_entries_normalize. */
  net_hours: number
  notes?: string
  location?: string
  latitude?: number | null
  longitude?: number | null
  is_verified: boolean
  verified_by?: string
  verified_at?: string | null
  /** Who created the row (≠ employee_id → entered on behalf). */
  entered_by?: string | null
  /** null = draft (editable by the employee). */
  submitted_at?: string | null
  submitted_by?: string | null
  /** Originally clocked times — immutable. */
  clock_start_time?: string | null
  clock_end_time?: string | null
  /** Set when a submitted entry was changed afterwards. */
  corrected_at?: string | null
  /** Transport field: reason for the current change (→ audit log). */
  change_reason?: string | null
  is_on_break?: boolean             // Real-time status
  current_break_start?: string     // ISO timestamp
  total_break_seconds?: number     // Accumulated
  /** Real break times [{start,end}] — clock breaks are recorded by the DB. */
  break_periods?: { start: string; end: string }[] | null
  // Phase 2 #11 — overnight stay + meal allowance (Spesen)
  overnight_stay?: boolean
  hotel_address?: string | null
  meal_allowance?: number
  // Phase 2 #3 — planned (future) entries
  is_planned?: boolean
  // Phase 3 #1 — Start / destination Betriebsstellen
  start_location_id?: string | null
  destination_location_id?: string | null
  // Phase 3 #10 — Gastfahrt
  is_gastfahrt?: boolean
  /** Gastfahrt zum / vom Dienst in minutes — separate from net_hours. */
  gastfahrt_to_minutes?: number
  gastfahrt_from_minutes?: number
  created_at: string
  updated_at: string
  // Joined
  employee?: Profile
  customer?: { id: string; name: string }
  verifier?: { id: string; full_name: string | null; email?: string | null }
  enterer?: { id: string; full_name: string | null; email?: string | null } | null
  plan?: {
    id?: string
    start_time?: string
    end_time?: string
    shift_name?: string | null
    route?: string | null
    location?: string
    customer?: { id: string; name: string }
  } | null
  start_location?: OperationalLocation | null
  destination_location?: OperationalLocation | null
}

export interface MonthlyTimeData {
  key: string                     // 'YYYY-MM'
  year: number
  month: number
  workingDays: number
  scheduledHours: number
  actualHours: number
  difference: number              // positive = overtime, negative = deficit
  entries: TimeEntry[]
}

export interface TimeEntryFormData {
  date: string
  startTime: string              // 'HH:MM'
  endTime: string                // 'HH:MM'
  breakMinutes: number
  /** "Pause ab" (German wall-clock "HH:MM"); '' = time of the break unknown. */
  breakStart?: string
  /**
   * Break times to store in time_entries.break_periods. undefined = leave the
   * stored ones (e.g. clock breaks) untouched.
   */
  breakPeriods?: { start: string; end: string }[]
  customerId?: string
  location?: string
  notes?: string
  // Phase 2 #11
  overnightStay?: boolean
  hotelAddress?: string
  // Phase 2 #3 — user-explicit flag for future/planned entries
  isPlanned?: boolean
  // Phase 3 #1 — Start / destination Betriebsstellen
  startLocationId?: string | null
  destinationLocationId?: string | null
  // Phase 3 #10 — Gastfahrt
  isGastfahrt?: boolean
  /** Gastfahrt zum / vom Dienst in minutes. */
  gastToMinutes?: number
  gastFromMinutes?: number
  // Client CR May 2026 — Admin/Dispatcher may enter a shift on behalf
  // of another employee. When set, the row is inserted with
  // employee_id = employeeId; ignored on the employee self-entry path.
  employeeId?: string
  /** Planned shift the entry belongs to (pre-fills times + details). */
  planId?: string | null
  /** Required when dispatch/admin changes an already submitted entry. */
  changeReason?: string
  /** Dispatch/admin: approve right away when saving. */
  approveNow?: boolean
}

export type CorrectionStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

/** Fields an employee may propose in a correction request. */
export interface CorrectionValues {
  date?: string
  start_time?: string
  end_time?: string
  break_minutes?: number
  notes?: string | null
  overnight_stay?: boolean
  meal_allowance?: number
}

export interface TimeEntryCorrection {
  id: string
  organization_id: string
  entry_id: string
  employee_id: string
  requested_by: string
  requested_at: string
  reason: string
  original: CorrectionValues
  proposed: CorrectionValues
  status: CorrectionStatus
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
  // Joined
  employee?: { id: string; full_name: string | null; email?: string | null; is_internal?: boolean | null } | null
  reviewer?: { id: string; full_name: string | null; email?: string | null } | null
  entry?: TimeEntry | null
}

export interface TimeEntryAuditRow {
  id: string
  entry_id: string
  organization_id: string
  employee_id: string | null
  action: 'created' | 'clocked_in' | 'clocked_out' | 'submitted' | 'approved' | 'unapproved' | 'updated' | 'correction_applied' | 'deleted'
  changed_by: string | null
  changed_at: string
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  reason: string | null
  changer?: { id: string; full_name: string } | null
}

export interface TimeAccount {
  employee_id: string
  full_name: string
  target_hours: number
  actual_hours: number
  balance: number
}

export interface PerDiem {
  id: string
  organization_id: string
  employee_id: string
  plan_id?: string | null          // Linked mission plan
  date: string
  task: string | null
  start_date: string | null
  end_date: string | null
  num_days: number
  rate: number
  hourly_rate?: number             // New: hourly charge rate
  working_hours?: number           // New: hours worked
  departure_time: string | null
  return_time: string | null
  country: string
  amount: number
  status: 'submitted' | 'approved' | 'rejected'
  notes: string | null
  created_at: string
  updated_at: string
  // Joined fields
  plan?: Plan
  employee?: { id: string; full_name: string | null } | null
}

export type HolidayBonusType =
  | 'holiday_pay'
  | 'christmas'
  | 'vacation'
  | 'performance'
  | 'other'

export type SpecialPaymentDistribution = 'once' | 'monthly' | 'prorata'

/** Sonderzahlung (table holiday_bonuses — renamed in the UI). */
export interface HolidayBonus {
  id: string
  organization_id: string
  employee_id: string
  /** Bezeichnung / Anlass */
  title: string | null
  amount: number
  /** Category (Urlaubsgeld, Weihnachtsgeld, …) */
  bonus_type: HolidayBonusType
  /** once → billing_month; monthly / prorata → period_start … period_end */
  distribution: SpecialPaymentDistribution
  /** First day of the billing month (distribution = once). */
  billing_month: string | null
  period_start: string | null
  period_end: string | null
  /** Bemerkung zur Vereinbarung */
  notes: string | null
  created_by?: string | null
  created_at: string
  updated_at?: string
}

export interface ChatConversation {
  id: string
  organization_id: string
  name: string | null
  avatar_url?: string | null
  is_group: boolean
  created_by: string
  created_at: string
  updated_at: string
  // Joined fields
  members?: ChatMember[]
  last_message?: ChatMessage
  messages?: ChatMessage[]
  unread_count?: number
}

export interface ChatMember {
  conversation_id: string
  user_id: string
  role: 'admin' | 'member'
  joined_at: string
  last_read_at: string
  profile?: Profile
}

export interface ChatMessage {
  id: string
  conversation_id: string
  sender_id: string
  content: string | null
  attachment_url: string | null
  attachment_type?: 'image' | 'file' | 'audio' | null
  attachment_name?: string | null
  is_deleted?: boolean
  created_at: string
  // Joined fields
  sender?: Profile
}

export interface UserWithProfile {
  id: string
  email: string
  profile: Profile | null
}

import { NotificationRow, MessageRow } from './types/database.types'

export type Notification = NotificationRow
export type Message = MessageRow

export type CalendarEventType = 'event' | 'shift' | 'birthday' | 'meeting' | 'sick_leave' | 'holiday' | 'other'

export interface CalendarEvent {
  id: string
  organization_id: string
  creator_id: string
  title: string
  description: string | null
  event_type: CalendarEventType
  start_time: string        // ISO timestamp
  end_time: string          // ISO timestamp
  is_all_day: boolean
  color: string
  location: string | null
  // Phase 4 #7 — reminder configuration (NULL = no reminder)
  reminder_minutes_before?: number | null
  reminder_sent_at?: string | null
  created_at: string
  updated_at: string
  // Optional joined fields
  creator?: Profile
  members?: { user: Profile }[]
}

export interface CalendarEventMember {
  event_id: string
  user_id: string
  profile?: Profile
}

export interface CalendarEventFormData {
  title: string
  description?: string
  event_type: CalendarEventType
  start_time: string
  end_time: string
  is_all_day: boolean
  color: string
  location?: string
  member_ids: string[]
  // Phase 4 #7 — reminder picker (NULL/undefined = none)
  reminder_minutes_before?: number | null
}

// Phase 4 #7 — canonical reminder-picker options (minutes)
export const REMINDER_OPTIONS: { value: number | null; label_de: string; label_en: string }[] = [
  { value: null,   label_de: 'Keine Erinnerung', label_en: 'No reminder' },
  { value: 15,     label_de: '15 Min. vorher',   label_en: '15 min before' },
  { value: 30,     label_de: '30 Min. vorher',   label_en: '30 min before' },
  { value: 60,     label_de: '1 Stunde vorher',  label_en: '1 hour before' },
  { value: 1440,   label_de: '1 Tag vorher',     label_en: '1 day before' },
  { value: 10080,  label_de: '1 Woche vorher',   label_en: '1 week before' },
]
