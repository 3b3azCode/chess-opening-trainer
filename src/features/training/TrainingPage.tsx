import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { TrainingSetup } from '@/components/training/TrainingSetup'
import { useI18n } from '@/i18n'
import { getRepertoire, listOpenings } from '@/openings/repertoire.registry'
import { chessStore } from '@/stores/chess.store'
import { sessionReviewItems } from '@/training/session-summary.service'
import { configFromParams, configToParams, defaultConfig, validateConfig } from '@/training/training.config'
import type { TrainingConfig } from '@/training/training.types'
import { TrainingSessionView } from './TrainingSessionView'

interface TrainingPageProps {
  /** /learn hosts Learn mode; /practice hosts guided practice, drills and mistake reviews. */
  page: 'learn' | 'practice'
}

/**
 * Training route. The URL holds the configuration (so Library buttons and reloads reproduce
 * a session); `run=1` starts it, otherwise the setup form is shown prefilled. A mistake review
 * cannot live in the URL (it carries positions), so it is kept in page state.
 */
export function TrainingPage({ page }: TrainingPageProps) {
  const { m } = useI18n()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const paramsKey = params.toString()
  const fallbackOpening = listOpenings()[0]?.id ?? ''
  const fromUrl = useMemo(
    () => configFromParams(new URLSearchParams(paramsKey), page === 'learn' ? 'learn' : 'guided', fallbackOpening),
    [paramsKey, page, fallbackOpening],
  )
  const [review, setReview] = useState<TrainingConfig | null>(null)
  const [runKey, setRunKey] = useState(0)

  const repertoire = getRepertoire(fromUrl.openingId)
  const run = params.get('run') === '1'
  const urlIssues = validateConfig(fromUrl, repertoire)
  const active = review ?? (run && urlIssues.length === 0 ? fromUrl : null)

  if (repertoire === null) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="text-fg-muted" role="alert">{m.training.setup.unknownOpening}</p>
        <Link to="/openings" className="mt-4 inline-block font-semibold text-accent hover:underline">
          {m.training.setup.backToLibrary}
        </Link>
      </div>
    )
  }

  const start = (config: TrainingConfig): void => {
    setReview(null)
    const next = configToParams(config)
    next.set('run', '1')
    setParams(next)
    setRunKey((key) => key + 1)
  }
  const showSetup = (): void => {
    setReview(null)
    const next = new URLSearchParams(paramsKey)
    next.delete('run')
    setParams(next)
  }

  if (active === null) {
    return (
      <TrainingSetup
        key={paramsKey}
        initial={fromUrl}
        modes={page === 'learn' ? ['learn'] : ['guided', 'drill']}
        onStart={start}
      />
    )
  }

  return (
    <TrainingSessionView
      config={active}
      runKey={runKey}
      onRetry={() => setRunKey((key) => key + 1)}
      onReview={
        page === 'practice'
          ? (session) => {
              const state = session.getState()
              setReview({
                ...defaultConfig(state.config.openingId, 'review', state.config.side),
                scope: state.config.scope,
                engineFeedback: state.config.engineFeedback,
                showBadges: state.config.showBadges,
                opponentDelayMs: state.config.opponentDelayMs,
                hintsEnabled: true,
                reviewItems: sessionReviewItems(state),
              })
              setRunKey((key) => key + 1)
            }
          : null
      }
      onPracticeVariation={
        page === 'learn'
          ? (variationId) => {
              const next = configToParams({ ...defaultConfig(active.openingId, 'guided', active.side), scope: { kind: 'variation', variationId } })
              next.set('run', '1')
              navigate(`/practice?${next.toString()}`)
            }
          : null
      }
      onAnother={showSetup}
      onAnalysis={(pgn) => {
        // The analysis board is the app-wide free movement board.
        chessStore.getState().loadPgn(pgn)
        navigate('/analysis/free')
      }}
      onSetup={showSetup}
    />
  )
}
