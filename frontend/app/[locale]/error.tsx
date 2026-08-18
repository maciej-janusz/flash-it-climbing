'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/Button'
import { AlertTriangle } from 'lucide-react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useTranslations('Error')

  useEffect(() => {
    console.error(error)
    Sentry.captureException(error)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <AlertTriangle className="w-16 h-16 text-flash-primary mb-6" />
      <h2 className="text-2xl font-bold text-white mb-4">{t('title')}</h2>
      <p className="text-flash-text-muted mb-8">{t('description')}</p>
      <Button onClick={() => reset()}>{t('retry')}</Button>
    </div>
  )
}
