import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Amount, Button, Card, Empty, Field, MoneyInput, Sheet, TextInput } from '../components/ui'
import { ScreenHeader } from '../components/ScreenHeader'
import { savePocket } from '../data/repo'
import { newId, nowIso } from '../domain/ids'
import { parseDigits } from '../domain/money'
import { POCKET_COLORS, type Pocket } from '../domain/types'
import { useLedger } from '../lib/useLedger'
import { useEntities } from '../state/AppProvider'

// Shows all pockets/envelopes so users can track money set aside for goals.
export function PocketsScreen() {
  const { t } = useTranslation()
  const { entities } = useEntities()
  const ledger = useLedger()
  const [open, setOpen] = useState(false)
  if (!entities?.household || !ledger) return null
  const pockets = entities.pockets.filter((p) => !p.archivedAt)

  return (
    <div className="px-4 pb-8 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8">
      <ScreenHeader
        title={t('pockets.title')}
        action={<Button onClick={() => setOpen(true)}>{t('pockets.add')}</Button>}
      />
      {pockets.length === 0 ? (
        <Empty
          illustration="pockets"
          title={t('pockets.emptyTitle')}
          body={t('pockets.empty')}
        />
      ) : (
        <div className="grid gap-3">
          {pockets.map((pocket) => {
            const balance = ledger.pockets.get(pocket.id) ?? 0
            const pct =
              pocket.target && pocket.target > 0
                ? Math.min(100, Math.round((balance / pocket.target) * 100))
                : null
            return (
              <Card key={pocket.id}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ background: pocket.color }}
                    />
                    <p className="font-semibold">{pocket.name}</p>
                  </div>
                  <Amount value={balance} className="text-xl" />
                </div>
                {pocket.target ? (
                  <>
                    <p className="mt-1 text-sm text-muted">
                      {t('pockets.target')}: <Amount value={pocket.target} />
                    </p>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-teal-soft">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: pocket.color }}
                      />
                    </div>
                  </>
                ) : null}
              </Card>
            )
          })}
        </div>
      )}
      <PocketForm
        open={open}
        householdId={entities.household.id}
        onClose={() => setOpen(false)}
      />
    </div>
  )
}

// Sheet used to create a new pocket with an optional target and accent color.
function PocketForm({
  open,
  householdId,
  onClose,
}: {
  open: boolean
  householdId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [color, setColor] = useState(POCKET_COLORS[0])

  // Saves the new pocket and closes the sheet once the required data is present.
  async function save() {
    if (!name.trim()) return
    const now = nowIso()
    const pocket: Pocket = {
      id: newId(),
      householdId,
      name: name.trim(),
      target: target ? parseDigits(target) : null,
      color,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    await savePocket(pocket)
    setName('')
    setTarget('')
    onClose()
  }

  return (
    <Sheet open={open} title={t('pockets.add')} onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Field label={t('common.name')}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('pockets.target')}>
          <MoneyInput value={target} onChange={setTarget} placeholder="$0" />
        </Field>
        <div className="flex gap-2">
          {POCKET_COLORS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setColor(item)}
              className="h-10 w-10 rounded-full"
              style={{
                background: item,
                boxShadow: color === item ? '0 0 0 3px var(--ink)' : undefined,
              }}
            />
          ))}
        </div>
        <Button className="w-full" type="submit">
          {t('common.save')}
        </Button>
      </form>
    </Sheet>
  )
}
