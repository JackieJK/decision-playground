// Support ticket routing · 3 fields
import type { Preset } from './common'
import { e, b } from './common'

export const routing: Preset = {
  id: 'routing', name: 'Support ticket routing · 3 fields',
  blurb: 'State plus three questions: a choice, a yes/no and a priority score.',
  instructions: 'Answer each question about this support request from its state.',
  schema: {
    category: e(['billing', 'technical', 'cancellation', 'other'], 'What type of support request is this?'),
    urgent: b('Does this need urgent handling?'),
    priority: e(['low', 'medium', 'high', 'critical'], 'Rate support priority.'),
  },
  context: JSON.stringify({message: 'I was charged twice and need this fixed today.', customerPlan: 'Pro', accountAgeDays: 420}, null, 2),
};
