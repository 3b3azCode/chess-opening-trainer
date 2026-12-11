/** Public landing page (signed-out visitors). Batch L1: shell and entry points; sections follow. */
import { Link } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { useDocumentLocale, useI18n } from '@/i18n'
import { PublicControls } from './PublicControls'

export function LandingPage() {
  const { m } = useI18n()
  useDocumentLocale()
  const nav = m.landing.nav
  const hero = m.landing.hero
  return (
    <div className="h-full overflow-y-auto bg-app" data-testid="landing">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5 rounded-lg font-semibold" aria-label={nav.home}>
          <Logo size={32} />
          <span className="tracking-tight">Opening Trainer</span>
        </Link>
        <div className="flex items-center gap-2">
          <PublicControls className="hidden sm:flex" />
          <Link to="/login" className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-fg-muted hover:text-fg">
            {nav.signIn}
          </Link>
          <Link to="/signup" className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-on-accent hover:bg-accent-hover">
            {nav.getStarted}
          </Link>
        </div>
      </header>
      <main>
        <section className="mx-auto flex max-w-5xl flex-col items-start gap-6 px-4 py-24 sm:px-8">
          <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">
            <span className="block">{hero.titleTop}</span>
            <span className="block text-accent">{hero.titleBottom}</span>
          </h1>
          <p className="max-w-xl text-lg text-fg-muted">{hero.body}</p>
          <Link to="/signup" className="inline-flex h-12 items-center rounded-full bg-accent px-6 font-semibold text-on-accent hover:bg-accent-hover">
            {hero.primary}
          </Link>
        </section>
      </main>
    </div>
  )
}
