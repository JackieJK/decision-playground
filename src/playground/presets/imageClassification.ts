// Image classification · 8 fields
import type { Preset } from './common'
import { e, b, int } from './common'

export const imageClassification: Preset = {
  id: 'image-classification', name: 'Image classification · 8 fields',
  blurb: 'Attach any image: the LLM run classifies the pixels in tokens; /v1/systemone only sees the text context.',
  instructions: `You classify the image that comes with the request. The pixels are the evidence: the subject, the setting, the framing, and any text or UI in the frame.
kind: the main subject. animal for a living creature, person when a human is the subject, object for a product, vehicle or tool, document for a page of text, screenshot for a capture of a device or application UI, scene for a landscape or room with no clear subject.
scene: the setting behind the subject. screen for a screenshot, studio for a product shot on a plain backdrop, indoor, outdoor, unknown otherwise.
is_screenshot: true when the image is a capture of a device or application UI.
has_visible_text: true when legible text is anywhere in the frame, including button labels and error messages.
text_language: the language of that text; none when there is no text.
people_count: the number of people whose face or body is visible, capped at 5; 0 when nobody is shown.
image_quality: low for blur, compression artefacts or bad lighting, medium for a usable but imperfect shot, high for a clean shot.
is_photo: true for a camera photo, false for an illustration, render or screenshot.`,
  schema: {
    kind: e(['animal', 'person', 'object', 'document', 'screenshot', 'scene'], 'The main subject of the image.'),
    scene: e(['screen', 'studio', 'indoor', 'outdoor', 'unknown'], 'The setting behind the subject.'),
    is_screenshot: b('true when the image captures a device or application UI.'),
    has_visible_text: b('true when legible text is anywhere in the frame.'),
    text_language: e(['none', 'en', 'de', 'fr', 'es', 'other'], 'Language of the visible text; none when there is no text.'),
    people_count: int(0, 5, 1, 'Visible people, capped at 5.'),
    image_quality: e(['low', 'medium', 'high'], 'Sharpness and lighting of the shot.'),
    is_photo: b('true for a camera photo, false for an illustration, render or screenshot.'),
  },
  context: JSON.stringify({
    asset: 'upload-4821.jpg',
    caption: '',
    camera: 'iPhone 15 Pro',
    dimensions: '2310x3072',
    orientation: 'portrait',
    source: 'support widget',
  }, null, 2),
};
