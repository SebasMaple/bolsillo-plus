import { useTranslation } from 'react-i18next'
import { Card } from '../components/ui'
import { ScreenHeader } from '../components/ScreenHeader'

// Small in-app guide that explains the app's mental model and key actions.
export function GuideScreen() {
  const { t } = useTranslation()
  const points = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] as const
  return (
    <div className="px-4 pb-8 pt-6">
      <ScreenHeader title={t('guide.title')} />
      <div className="mt-1 grid gap-3">
        {points.map((key) => (
          <Card key={key}>
            <p>{t(`guide.${key}`)}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
