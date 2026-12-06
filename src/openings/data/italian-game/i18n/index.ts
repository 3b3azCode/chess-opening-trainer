import type { ContentCatalog } from '@/openings/content-keys'
import { blackburneShillingAr } from './blackburne-shilling.ar'
import { evansGambitAr } from './evans-gambit.ar'
import { friedLiverAr } from './fried-liver.ar'
import { fundamentalsAr } from './fundamentals.ar'
import { giuocoPianissimoAr } from './giuoco-pianissimo.ar'
import { giuocoPianoAr } from './giuoco-piano.ar'
import { hungarianDefenseAr } from './hungarian-defense.ar'
import { motifsAr } from './motifs.ar'
import { openingAr } from './opening.ar'
import { otherResponsesAr } from './other-responses.ar'
import { themesAr } from './themes.ar'
import { twoKnightsAr } from './two-knights.ar'

/**
 * Arabic translation of the Italian Game content (keys from collectContentStrings).
 * Chess notation stays in Latin letters; the completeness test keeps it in step with the data.
 */
export const italianGameAr: ContentCatalog = {
  ...openingAr,
  ...motifsAr,
  ...themesAr,
  ...fundamentalsAr,
  ...giuocoPianoAr,
  ...giuocoPianissimoAr,
  ...evansGambitAr,
  ...twoKnightsAr,
  ...friedLiverAr,
  ...hungarianDefenseAr,
  ...blackburneShillingAr,
  ...otherResponsesAr,
}
