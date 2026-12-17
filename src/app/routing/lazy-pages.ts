/**
 * App routes are code-split, so the public landing page and the sign-in pages download none of
 * the app (boards, training, review, engine glue). Each page is a React.lazy component that
 * renders the real component directly once its module has loaded; `preloadAppRoutes` loads
 * them all up front (tests that render the whole app, or a warm-up after sign-in).
 */
import { createElement, lazy } from 'react'
import type { ComponentType } from 'react'
import { matchPath } from 'react-router-dom'
import { loadContent } from '@/i18n/content'
import { useLocaleStore } from '@/i18n/locale.store'
import { importOrReload } from './stale-build'

type LazyPage = ComponentType & { preload: () => Promise<void> }

/**
 * `content`: the page shows opening content, so its translation (loadContent: nothing for English,
 * one download for Arabic) arrives with the page instead of after it.
 */
function lazyPage<M>(load: () => Promise<M>, pick: (module: M) => ComponentType, { content = false } = {}): LazyPage {
  let loaded: ComponentType | null = null
  const resolve = async (): Promise<ComponentType> => {
    if (content) await loadContent(useLocaleStore.getState().locale).catch(() => undefined)
    loaded ??= pick(await importOrReload(load))
    return loaded
  }
  const Lazy = lazy(async () => ({ default: await resolve() }))
  const Page = (() => createElement(loaded ?? Lazy)) as unknown as LazyPage
  Page.preload = async () => {
    await resolve()
  }
  return Page
}

export const LandingPage = lazyPage(() => import('@/features/landing/LandingPage'), (m) => m.LandingPage)
export const PublicAppLayout = lazyPage(() => import('@/features/landing/PublicAppLayout'), (m) => m.PublicAppLayout)
export const AppLayout = lazyPage(() => import('@/components/layout/AppLayout'), (m) => m.AppLayout)
export const HomePage = lazyPage(() => import('@/app/pages/HomePage'), (m) => m.HomePage, { content: true })
export const OpeningLibraryPage = lazyPage(() => import('@/app/pages/OpeningLibraryPage'), (m) => m.OpeningLibraryPage, { content: true })
export const OpeningDetailPage = lazyPage(() => import('@/app/pages/OpeningDetailPage'), (m) => m.OpeningDetailPage, { content: true })
export const OpeningExplorerPage = lazyPage(() => import('@/app/pages/OpeningExplorerPage'), (m) => m.OpeningExplorerPage, { content: true })
export const FreeAnalysisPage = lazyPage(() => import('@/app/pages/FreeAnalysisPage'), (m) => m.FreeAnalysisPage)
export const GameImportPage = lazyPage(() => import('@/app/pages/GameImportPage'), (m) => m.GameImportPage)
export const LearnPage = lazyPage(() => import('@/app/pages/LearnPage'), (m) => m.LearnPage, { content: true })
export const PracticePage = lazyPage(() => import('@/app/pages/PracticePage'), (m) => m.PracticePage, { content: true })
export const PuzzlesPage = lazyPage(() => import('@/features/puzzles/PuzzlesPage'), (m) => m.PuzzlesPage)
export const PlayPage = lazyPage(() => import('@/features/play/PlayPage'), (m) => m.PlayPage)
export const ProgressPage = lazyPage(() => import('@/features/progress/ProgressPage'), (m) => m.ProgressPage, { content: true })
export const SettingsPage = lazyPage(() => import('@/features/settings/SettingsPage'), (m) => m.SettingsPage)
export const AdminPage = lazyPage(() => import('@/features/admin/AdminPage'), (m) => m.AdminPage)
export const AccountPage = lazyPage(() => import('@/features/account/AccountPage'), (m) => m.AccountPage)

const ALL: readonly LazyPage[] = [
  AppLayout, PublicAppLayout, HomePage, OpeningLibraryPage, OpeningDetailPage, OpeningExplorerPage, FreeAnalysisPage,
  GameImportPage, LearnPage, PracticePage, PuzzlesPage, PlayPage, ProgressPage, SettingsPage, AccountPage, AdminPage,
]

export async function preloadAppRoutes(): Promise<void> {
  await Promise.all(ALL.map((page) => page.preload()))
}

const BY_PATH: readonly (readonly [string, LazyPage])[] = [
  ['/', HomePage], ['/openings', OpeningLibraryPage], ['/openings/:openingId', OpeningDetailPage],
  ['/openings/:openingId/explore', OpeningExplorerPage], ['/learn', LearnPage], ['/practice', PracticePage], ['/puzzles', PuzzlesPage],
  ['/play', PlayPage], ['/analysis', GameImportPage], ['/analysis/free', FreeAnalysisPage],
  ['/progress', ProgressPage], ['/settings', SettingsPage], ['/account', AccountPage], ['/admin', AdminPage],
]

/** The modules the first app screen at `pathname` needs. */
export function firstScreen(pathname: string): readonly LazyPage[] {
  const page = BY_PATH.find(([path]) => matchPath(path, pathname) !== null)?.[1]
  return page === undefined ? [] : [AppLayout, page]
}

/**
 * Starts those downloads at once, next to the account check. Otherwise they wait for each other:
 * account library, then layout, then page. Only a head start: what is shown is AppGate's decision,
 * and a failed download is reported when the page itself is rendered. Not for visitors: measured,
 * an early landing page download showed its heading about 0.4 s LATER (see Phase 9.2).
 */
export function preloadFirstScreen(pathname: string): void {
  for (const page of firstScreen(pathname)) page.preload().catch(() => undefined)
}
