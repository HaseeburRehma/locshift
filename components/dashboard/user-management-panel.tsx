'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { User, Shield, Briefcase, KeyRound, PowerOff, Power } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { CreateUserModal } from './CreateUserModal'
import { Plus } from 'lucide-react'
import { useConfirm } from '@/components/shared/ConfirmDialog'

const fetcher = (url: string) => fetch(url).then(res => res.json())

export function UserManagementPanel() {
  const { locale } = useTranslation()
  const confirm = useConfirm()
  const [updating, setUpdating] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const { data: users, error, mutate } = useSWR('/api/users', fetcher)

  const deleteUser = async (userId: string) => {
    if (!(await confirm({
      title: locale === 'en' ? 'Delete user?' : 'Benutzer löschen?',
      note: locale === 'en' ? 'This cannot be undone.' : 'Das kann nicht rückgängig gemacht werden.',
      confirmLabel: locale === 'en' ? 'Delete' : 'Löschen',
      cancelLabel: locale === 'en' ? 'Cancel' : 'Abbrechen',
      destructive: true,
    }))) return
    
    setUpdating(userId)
    try {
      const res = await fetch(`/api/users/${userId}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success(locale === 'en' ? 'User deleted' : 'Benutzer gelöscht')
        mutate()
      } else {
        const err = await res.json()
        throw new Error(err.error || 'Failed to delete')
      }
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setUpdating(null)
    }
  }

  const toggleActive = async (userId: string, currentActive: boolean) => {
    setUpdating(userId)
    try {
      const res = await fetch(`/api/users/${userId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !currentActive }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed')
      }
      toast.success(!currentActive
        ? (locale === 'en' ? 'User activated' : 'Benutzer aktiviert')
        : (locale === 'en' ? 'User deactivated' : 'Benutzer deaktiviert'))
      mutate()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setUpdating(null)
    }
  }

  const resetPassword = async (userId: string, email?: string) => {
    if (!email) {
      toast.error(locale === 'en' ? 'User has no email on file' : 'Keine E-Mail hinterlegt')
      return
    }
    if (!(await confirm({
      title: locale === 'en' ? 'Reset password?' : 'Passwort zurücksetzen?',
      details: [email],
      note: locale === 'en'
        ? 'A reset email is sent. The user must set a new password on next login.'
        : 'Eine Reset-E-Mail wird gesendet. Beim nächsten Login muss ein neues Passwort gesetzt werden.',
      confirmLabel: locale === 'en' ? 'Send' : 'Senden',
      cancelLabel: locale === 'en' ? 'Cancel' : 'Abbrechen',
    }))) return

    setUpdating(userId)
    try {
      const res = await fetch(`/api/users/${userId}/reset-password`, { method: 'POST' })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed')
      if (result.emailSent) {
        toast.success(locale === 'en' ? 'Reset email sent' : 'Passwort-Reset-E-Mail gesendet')
      } else {
        toast.warning(locale === 'en'
          ? `Forced password change set, but email failed: ${result.warning ?? 'unknown'}`
          : `Passwortänderung erzwungen, aber E-Mail-Versand fehlgeschlagen: ${result.warning ?? 'unbekannt'}`)
      }
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setUpdating(null)
    }
  }

  const handleRoleChange = async (userId: string, newRole: string) => {
    setUpdating(userId)
    try {
      const res = await fetch('/api/users/role', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: newRole })
      })

      if (res.ok) {
        toast.success(locale === 'en' ? 'Role updated successfully' : 'Rolle erfolgreich aktualisiert')
        mutate()
      } else {
        throw new Error('Failed to update')
      }
    } catch (err) {
      toast.error(locale === 'en' ? 'Failed to update user role' : 'Fehler beim Aktualisieren der Rolle')
    } finally {
      setUpdating(null)
    }
  }

  if (error) return <div className="text-red-500">Failed to load users</div>
  if (!users) return <div className="flex justify-center p-8"><Spinner /></div>

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Shield className="w-4 h-4 text-purple-600" />
      case 'dispatcher': return <Briefcase className="w-4 h-4 text-blue-600" />
      default: return <User className="w-4 h-4 text-slate-600" />
    }
  }

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-800 border-purple-200'
      case 'dispatcher': return 'bg-blue-100 text-blue-800 border-blue-200'
      default: return 'bg-slate-100 text-slate-800 border-slate-200'
    }
  }

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-slate-800" />
            {locale === 'en' ? 'User Roles & Access' : 'Benutzerrollen & Zugriff'}
          </div>
          <Button 
            onClick={() => setIsModalOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white gap-2 h-9 rounded-xl"
          >
            <Plus className="w-4 h-4" />
            {locale === 'en' ? 'Add New User' : 'Benutzer hinzufügen'}
          </Button>
        </CardTitle>
        <CardDescription>
          {locale === 'en' ? 'Manage roles for all registered users on the platform.' : 'Verwalten Sie die Rollen für alle registrierten Benutzer auf der Plattform.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-slate-200">
          <div className="hidden md:grid grid-cols-12 gap-4 p-4 font-medium text-sm text-slate-500 border-b bg-slate-50">
            <div className="col-span-4">{locale === 'en' ? 'User' : 'Benutzer'}</div>
            <div className="col-span-4">{locale === 'en' ? 'Current Role' : 'Aktuelle Rolle'}</div>
            <div className="col-span-4 justify-self-end">{locale === 'en' ? 'Change Role' : 'Rolle ändern'}</div>
          </div>
          <div className="divide-y divide-slate-100">
            {Array.isArray(users) ? (
              users.map((user: any) => (
                <div key={user.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 p-4 items-center">
                  <div className="md:col-span-4 min-w-0">
                    <div className="font-medium text-slate-900 truncate">{user.full_name || (locale === 'en' ? 'Anonymous User' : 'Anonymer Benutzer')}</div>
                    <div className="text-xs text-slate-500 truncate">{user.email || (locale === 'en' ? 'No email associated' : 'Keine E-Mail hinterlegt')}</div>
                  </div>
                  <div className="md:col-span-4 flex items-center gap-2">
                    <Badge variant="outline" className={`flex items-center gap-1.5 px-2 py-0.5 ${getRoleBadge(user.role)}`}>
                      {getRoleIcon(user.role)}
                      <span className="capitalize">{user.role?.replace('_', ' ') || 'Employee'}</span>
                    </Badge>
                  </div>
                  <div className="md:col-span-4 md:justify-self-end flex items-center gap-1 flex-wrap">
                    <select
                      title={locale === 'en' ? 'Select role' : 'Rolle auswählen'}
                      className="text-sm border rounded-md px-3 py-1.5 bg-slate-50 min-w-[140px]"
                      value={user.role || 'employee'}
                      onChange={(e) => handleRoleChange(user.id, e.target.value)}
                      disabled={updating === user.id}
                    >
                      <option value="admin">{locale === 'en' ? 'Administrator' : 'Administrator'}</option>
                      <option value="dispatcher">{locale === 'en' ? 'Dispatcher' : 'Disposition'}</option>
                      <option value="employee">{locale === 'en' ? 'Employee' : 'Mitarbeiter'}</option>
                    </select>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={user.is_active === false
                        ? 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 h-8 w-8 p-0'
                        : 'text-orange-600 hover:text-orange-700 hover:bg-orange-50 h-8 w-8 p-0'}
                      onClick={() => toggleActive(user.id, user.is_active !== false)}
                      disabled={updating === user.id}
                      title={user.is_active === false
                        ? (locale === 'en' ? 'Activate' : 'Aktivieren')
                        : (locale === 'en' ? 'Deactivate' : 'Deaktivieren')}
                    >
                      {user.is_active === false ? <Power className="w-4 h-4" /> : <PowerOff className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-8 w-8 p-0"
                      onClick={() => resetPassword(user.id, user.email)}
                      disabled={updating === user.id}
                      title={locale === 'en' ? 'Send password reset' : 'Passwort-Reset senden'}
                    >
                      <KeyRound className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                      onClick={() => deleteUser(user.id)}
                      disabled={updating === user.id}
                      title={locale === 'en' ? 'Delete user' : 'Benutzer löschen'}
                    >
                      <Plus className="w-4 h-4 rotate-45" />
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-muted-foreground italic">
                {users?.error || (locale === 'en' ? 'No users found or session expired.' : 'Keine Benutzer gefunden oder Sitzung abgelaufen.')}
              </div>
            )}
          </div>
        </div>
      </CardContent>
      <CreateUserModal 
        open={isModalOpen} 
        onClose={(success) => {
          setIsModalOpen(false)
          if (success) mutate()
        }} 
      />
    </Card>
  )
}
