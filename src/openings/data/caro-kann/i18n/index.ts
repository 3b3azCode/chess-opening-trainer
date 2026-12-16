import type { ContentCatalog } from '@/openings/content-keys'
import { advanceAr } from './advance.ar'
import { advanceSystemsAr } from './advance-systems.ar'
import { classicalAr } from './classical.ar'
import { exchangeAr } from './exchange.ar'
import { fundamentalsAr } from './fundamentals.ar'
import { motifsAr, openingAr, themesAr } from './opening.ar'
import { otherSystemsAr } from './other-systems.ar'

/**
 * Arabic translation of the Caro-Kann content (keys from collectContentStrings).
 * Chess notation stays in Latin letters; the completeness test keeps it in step with the data.
 */
export const caroKannAr: ContentCatalog = {
  ...openingAr,
  ...motifsAr,
  ...themesAr,
  ...fundamentalsAr,
  ...classicalAr,
  ...advanceAr,
  ...advanceSystemsAr,
  ...exchangeAr,
  ...otherSystemsAr,
}
