/** Stockfish settings (Phase 8.2). Applied between searches by the engine service; device-only. */
import { useState } from 'react'
import { useI18n } from '@/i18n'
import { availableThreads, DEFAULT_ENGINE_PREFS, ENGINE_PREF_RANGES, HASH_CHOICES } from '@/stores/engine-prefs'
import { engineStore, useEngineStore } from '@/stores/engine.store'
import { ChoiceCards, SettingsSection, SliderRow } from './controls'

export function EngineSection() {
  const { m } = useI18n()
  const t = m.settings.engine
  const config = useEngineStore((state) => state.config)
  const [maxThreads] = useState(availableThreads)
  const { configure } = engineStore.getState()
  const threads = Math.min(config.threads, maxThreads)
  const { multiPv, standardDepth, deepDepth } = ENGINE_PREF_RANGES

  return (
    <SettingsSection title={t.title} hint={t.hint}>
      <div className="flex flex-col gap-1">
        {maxThreads > 1 && (
          <SliderRow label={t.threads} value={threads} min={1} max={maxThreads} step={1} display={String(threads)} onChange={(value) => configure({ threads: value })} />
        )}
        <p className="text-sm text-fg-muted">{maxThreads > 1 ? t.threadsHint(maxThreads) : t.singleThread}</p>
      </div>
      <div>
        <ChoiceCards
          legend={t.hash}
          value={String(config.hashMb)}
          choices={HASH_CHOICES.map((size) => ({ value: String(size), label: `${size} MB` }))}
          onChange={(value) => configure({ hashMb: Number(value) })}
        />
        <p className="mt-2.5 text-sm text-fg-muted">{t.hashHint}</p>
      </div>
      <div className="flex flex-col gap-1">
        <SliderRow label={t.lines} value={config.multiPv} min={multiPv.min} max={multiPv.max} step={1} display={String(config.multiPv)} onChange={(value) => configure({ multiPv: value })} />
        <SliderRow label={t.standardDepth} value={config.standardDepth} min={standardDepth.min} max={standardDepth.max} step={1} display={String(config.standardDepth)} onChange={(value) => configure({ standardDepth: value })} />
        <SliderRow label={t.deepDepth} value={config.deepDepth} min={deepDepth.min} max={deepDepth.max} step={1} display={String(config.deepDepth)} onChange={(value) => configure({ deepDepth: value })} />
        <p className="text-sm text-fg-muted">{t.depthHint}</p>
      </div>
      <button type="button" onClick={() => configure(DEFAULT_ENGINE_PREFS)} className="min-h-11 self-start rounded-lg border border-line px-4 text-sm font-semibold transition-colors hover:bg-elevated">
        {t.reset}
      </button>
    </SettingsSection>
  )
}
