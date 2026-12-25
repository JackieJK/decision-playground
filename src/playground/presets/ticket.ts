// Support ticket triage · 12 fields
import type { Preset } from './common'
import { e, b } from './common'

export const ticket: Preset = {
  id: 'ticket', name: 'Support ticket triage · 12 fields',
  blurb: 'Route and label an inbound customer email.',
  instructions: `You triage customer support email for a SaaS product (plans: free, pro, enterprise).
priority: P1 = service down or data loss for a paying customer; P2 = a paying customer blocked on a feature; P3 = question or minor bug; P4 = feedback.
escalate_to: billing for charges and refunds, engineering for bugs and outages, legal for data or contract requests, none otherwise.
refund_eligible: charged within the last 30 days and the charge was a mistake or the service failed.
churn_risk: the customer threatens to cancel or mentions a competitor.
sla_hours: P1 = 1, P2 = 4, P3 = 24, P4 = 72.`,
  schema: {
    category: e(['billing', 'bug', 'outage', 'how_to', 'feature_request', 'account', 'data_request'], 'The main topic of the email.'),
    priority: e(['P1', 'P2', 'P3', 'P4'], 'Priority per the rules.'),
    sla_hours: e(['1', '4', '24', '72'], 'Response deadline that matches the priority.'),
    sentiment: e(['very_negative', 'negative', 'neutral', 'positive'], 'The customer\'s tone.'),
    plan: e(['free', 'pro', 'enterprise', 'unknown'], 'The customer\'s plan if stated or implied.'),
    escalate_to: e(['none', 'billing', 'engineering', 'legal'], 'Team to escalate to.'),
    refund_eligible: b('Per the refund rule.'),
    churn_risk: b('Per the churn rule.'),
    contains_pii: b('true if the email includes a card number, phone number or home address.'),
    language: e(['en', 'de', 'fr', 'es', 'other'], 'The language the email is written in.'),
    reply_tone: e(['apologetic', 'neutral', 'upbeat'], 'apologetic for negative sentiment, upbeat for positive, neutral otherwise.'),
    needs_human: b('true for P1, P2, legal or churn risk; false when an automated answer is enough.'),
  },
  context: `From: Maria Keller <m.keller@northwind-logistics.com>
Subject: Charged twice AND the export is broken — seriously?

Hi, we're on the Enterprise plan. On the 3rd you charged our card twice for the annual renewal ($4,800 each).
On top of that, since yesterday the CSV export returns an empty file for every report, so my team can't close the month.
If this isn't fixed this week we're moving to Acme Analytics. Call me at +1 415 555 0142.`,
};
