'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button, Checkbox, LoadingState } from '@boffmedia/ui'
import { NotificationsService, NotificationPreference } from '@/services/api/boffmedia/notificationsService'

interface NotificationPreferencesProps {
  onClose?: () => void
}

/** Notification preferences editor. Shows all notification types with mute/email opt-out toggles. */
export function NotificationPreferences({ onClose }: NotificationPreferencesProps) {
  const t = useTranslations()
  const [preferences, setPreferences] = useState<NotificationPreference[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const response = await NotificationsService.getPreferences()
        if (response.success && response.data) {
          setPreferences(response.data.preferences)
        }
      } catch (error) {
        console.error('Failed to load notification preferences:', error)
      } finally {
        setLoading(false)
      }
    }

    loadPreferences()
  }, [])

  const handleToggleMute = async (type: string, isMuted: boolean) => {
    setSaving(type)
    try {
      const response = await NotificationsService.updatePreference(
        type as any,
        !isMuted,
      )
      if (response.success && response.data) {
        setPreferences((prev) =>
          prev.map((p) =>
            p.type === type ? { ...p, isMuted: !isMuted } : p,
          ),
        )
      }
    } catch (error) {
      console.error(`Failed to update preference for ${type}:`, error)
    } finally {
      setSaving(null)
    }
  }

  if (loading) {
    return <LoadingState size="inline" />
  }

  return (
    <div className="space-y-4 p-4">
      <div className="space-y-1">
        <h3 className="font-display text-16 font-bold uppercase tracking-display text-txt">{t('notifications.preferences')}</h3>
        <p className="text-12 leading-[1.45] text-txt-muted">
          {t('notifications.preferences_description')}
        </p>
      </div>

      <ul className="space-y-3 border-t border-line pt-3">
        {preferences.map((pref) => (
          <li key={pref.type} className="space-y-2">
            <div className="text-13 font-medium text-txt">
              {t(`notifications.type_${pref.type}`)}
            </div>
            <Checkbox
              className="ml-2 text-12"
              checked={pref.isMuted}
              onChange={() => handleToggleMute(pref.type, pref.isMuted)}
              disabled={saving === pref.type}
              label={t('notifications.mute_this_type')}
            />
          </li>
        ))}
      </ul>

      {onClose && (
        <Button size="sm" onClick={onClose} className="w-full">
          {t('common.primitives.close')}
        </Button>
      )}
    </div>
  )
}
