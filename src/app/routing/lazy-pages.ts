/**
 * App routes are code-split, so the public landing page and the sign-in pages download none of
 * the app (boards, training, review, engine glue). Each page is a React.lazy component that
 * renders the real component directly once its module has loaded; `preloadAppRoutes` loads
 * them all up front (tests that render the whole app, or a warm-up after sign-in).
 */
import { createElement, lazy } from 'react'
import type { ComponentType } from 'react'

type LazyPage = ComponentType & { preload: () => Promise<void> }

function lazyPage<M>(load: () => Promise<M>, pick: (module: M) => ComponentType): LazyPage {
  let loaded: ComponentType | null = null
  const resolve = async (): Promise<ComponentType> => {
    loaded ??= pick(await load())
    return loaded
  }
  const Lazy = lazy(async () => ({ default: await resolve() }))
  const Page = (() => createElement(loaded ?? Lazy)) as unknown as LazyPage
  Page.preload = async () => {
    await resolve()
  }
  return Page
}

export const AppLayout = lazyPage(() => import('@/components/layout/AppLayout'), (m) => m.AppLayout)
export const HomePage = lazyPage(() => import('@/app/pages/HomePage'), (m) => m.HomePage)
export const OpeningLibraryPage = lazyPage(() => import('@/app/pages/OpeningLibraryPage'), (m) => m.OpeningLibraryPage)
export const OpeningDetailPage = lazyPage(() => import('@/app/pages/OpeningDetailPage'), (m) => m.OpeningDetailPage)
export const OpeningExplorerPage = lazyPage(() => import('@/app/pages/OpeningExplorerPage'), (m) => m.OpeningExplorerPage)
export const FreeAnalysisPage = lazyPage(() => import('@/app/pages/FreeAnalysisPage'), (m) => m.FreeAnalysisPage)
export const GameImportPage = lazyPage(() => import('@/app/pages/GameImportPage'), (m) => m.GameImportPage)
export const LearnPage = lazyPage(() => import('@/app/pages/LearnPage'), (m) => m.LearnPage)
export const PracticePage = lazyPage(() => import('@/app/pages/PracticePage'), (m) => m.PracticePage)
export const PlayPage = lazyPage(() => import('@/features/play/PlayPage'), (m) => m.PlayPage)
export const ProgressPage = lazyPage(() => import('@/features/progress/ProgressPage'), (m) => m.ProgressPage)
export const SettingsPage = lazyPage(() => import('@/features/settings/SettingsPage'), (m) => m.SettingsPage)
export const AccountPage = lazyPage(() => import('@/features/account/AccountPage'), (m) => m.AccountPage)

const ALL: readonly LazyPage[] = [
  AppLayout, HomePage, OpeningLibraryPage, OpeningDetailPage, OpeningExplorerPage, FreeAnalysisPage,
  GameImportPage, LearnPage, PracticePage, PlayPage, ProgressPage, SettingsPage, AccountPage,
]

export async function preloadAppRoutes(): Promise<void> {
  await Promise.all(ALL.map((page) => page.preload()))
}
