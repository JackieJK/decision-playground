// Screenshot routing · 5 fields
import type { Preset } from './common'
import { e, b } from './common'

export const screenshotRouting: Preset = {
  id: 'screenshot-routing', name: 'Screenshot routing · 5 fields',
  blurb: 'Attach a screenshot under Context: the LLM run reads the screen, the decision run gets the text only.',
  instructions: `You route an inbound customer message and, when one is attached, the screenshot that came with it.
The screenshot is the strongest evidence: decide from the screen it shows, its error text and its button labels before the wording of the message.
category: the product area of the screen. billing for payment, invoice, refund and checkout screens; technical for error pages, crashes and blank screens; account for login, 2FA and profile screens; cancellation when the customer wants to stop the plan; other when nothing matches.
escalate_to: billing when the screen or the message is about money, engineering for error pages and blank screens, trust_safety for fraud or abuse, none when the queue can handle it.
priority: critical for a failed payment or data loss, high when the customer is blocked, normal for questions, low for feedback.
error_code_visible: true only when the screenshot shows an error code or a stack trace.
sla_hours: critical = 1, high = 4, normal = 24, low = 72.`,
  schema: {
    category: e(['billing', 'technical', 'account', 'cancellation', 'other'], 'Product area shown in the screenshot, or implied by the message when no screenshot is attached.'),
    escalate_to: e(['none', 'billing', 'engineering', 'trust_safety'], 'Team per the rules.'),
    priority: e(['low', 'normal', 'high', 'critical'], 'Priority per the rules.'),
    error_code_visible: b('true only when the screenshot shows an error code or stack trace.'),
    sla_hours: e(['1', '4', '24', '72'], 'Deadline that matches the priority.'),
  },
  context: JSON.stringify({
    message: 'Tried again this morning and it still does the same thing. Our launch is on Friday, can someone look at this today?',
    screenshotAttached: true,
    customerPlan: 'Business',
    accountAgeDays: 260,
    previousTickets: 3,
  }, null, 2),
};
