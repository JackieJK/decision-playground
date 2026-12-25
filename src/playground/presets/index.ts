// The preset picker, in order. One file per preset under this directory.
import type { Preset } from './common'
import { arena } from './arena'
import { routing } from './routing'
import { routingBulk } from './routingBulk'
import { screenshotRouting } from './screenshotRouting'
import { imageClassification } from './imageClassification'
import { ticket } from './ticket'
import { home } from './home'
import { rover } from './rover'
import { arm } from './arm'
import { squadCommander } from './squadCommander'
import { zhNews } from './zhNews'
import { zhSupportIntent } from './zhSupportIntent'
import { zhReview } from './zhReview'
import { zhModeration } from './zhModeration'
import { zhResume } from './zhResume'
import { ragPassage } from './ragPassage'

export const PRESETS: Preset[] = [
  arena,
  routing,
  routingBulk,
  screenshotRouting,
  imageClassification,
  ticket,
  home,
  rover,
  arm,
  squadCommander,
  zhNews,
  zhSupportIntent,
  zhReview,
  zhModeration,
  zhResume,
  ragPassage,
]
