// llama-server client. The server must allow the page's origin (llama-server answers CORS by default).
//
// Decisions go to /v1/systemone, the endpoint llama-server serves for native decision models. It takes
// one state and a map of questions per request, so a request with several contexts becomes one call per
// context, run one after another; the timings reported here are the browser's fetch times, because the
// endpoint returns no server timings.

import { questionsFromSchema, type QuestionSet } from './schema'

export interface ModelInfo {
  id: string
  status?: string // router mode only: loaded, loading, unloaded
}

export async function listModels(server: string): Promise<ModelInfo[]> {
  const res = await fetch(`${server}/v1/models`)
  if (!res.ok) throw new Error(`models: HTTP ${res.status}`)
  const data = await res.json()
  return (data.data || []).map((m: { id: string; status?: { value?: string } }) => ({ id: m.id, status: m.status?.value }))
}

export interface DecisionRequest {
  instructions: string
  contexts: string[]
  schema: Record<string, unknown>
}

export interface SystemOneBody {
  [key: string]: unknown
  model: string
  state: string
  questions: QuestionSet['questions']
}

// The endpoint has no separate instructions slot, so the fixed prompt leads the state.
export function systemOneBody(model: string, instructions: string, context: string, questions: QuestionSet['questions']): SystemOneBody {
  const head = instructions.trim()
  return { model, state: head ? `${head}\n\n${context}` : context, questions }
}

export interface DecisionField {
  value: unknown
  probability: number
  confidence?: number
  probabilities?: Record<string, number>
  p_true?: number
  expected?: number
}

export interface DecisionItem {
  decision: Record<string, unknown>
  fields: Record<string, DecisionField>
  usage: { input_tokens: number }
}

export interface DecisionResponse {
  results: DecisionItem[]
  usage: { input_tokens: number }
  timing: { total_ms: number; per_decision_ms: number } // fetch time measured in the browser
}

interface Answer {
  type?: string
  choice?: string
  noul?: number
  score?: number
  probabilities?: Record<string, number>
  confidence?: number
}

interface SystemOneResponse {
  model?: string
  answers: Record<string, Answer>
  usage?: { input_tokens?: number; output_tokens?: number }
}

export interface ApiRequest {
  url: string
  body: Record<string, unknown>
}

async function errorText(res: Response): Promise<string> {
  const text = await res.text()
  try {
    return JSON.parse(text).error?.message || text
  } catch {
    return text || res.statusText
  }
}

const best = (p: Record<string, number> | undefined): [string, number] => {
  let key = ''
  let value = -1
  for (const [k, v] of Object.entries(p || {})) {
    if (v > value) {
      key = k
      value = v
    }
  }
  return [key, Math.max(value, 0)]
}

function interpret(set: QuestionSet, answers: Record<string, Answer>): DecisionItem {
  const decision: Record<string, unknown> = {}
  const fields: Record<string, DecisionField> = {}
  for (const [name, spec] of Object.entries(set.fields)) {
    const a = answers[name]
    if (!a) continue
    if (spec.type === 'boolean') {
      const p = a.noul ?? 0
      decision[name] = p >= 0.5
      fields[name] = { value: p >= 0.5, probability: Math.max(p, 1 - p), p_true: p, probabilities: { true: p, false: 1 - p } }
    } else if (spec.type === 'enum') {
      const [key, prob] = best(a.probabilities)
      const value = a.choice ?? key
      decision[name] = value
      fields[name] = { value, probability: a.choice && a.probabilities ? a.probabilities[a.choice] ?? prob : prob, confidence: a.confidence, probabilities: a.probabilities }
    } else {
      const levels = spec.levels!
      const [key, prob] = best(a.probabilities)
      const index = Math.min(Math.max(Math.round(a.score ?? Number(key)), 0), levels.length - 1)
      const step = levels.length > 1 ? levels[1] - levels[0] : 0
      const value = levels[index]
      decision[name] = value
      fields[name] = {
        value,
        probability: a.probabilities?.[String(index)] ?? prob,
        confidence: a.confidence,
        probabilities: a.probabilities,
        expected: Number((levels[0] + step * (a.score ?? index)).toFixed(10)),
      }
    }
  }
  return { decision, fields, usage: { input_tokens: 0 } }
}

export async function decide(server: string, model: string, req: DecisionRequest, signal?: AbortSignal): Promise<DecisionResponse> {
  const set = questionsFromSchema(req.schema)
  const contexts = req.contexts.filter((c) => c !== undefined)
  if (!contexts.length) throw new Error('no context to decide on')
  const results: DecisionItem[] = []
  let tokens = 0
  let total = 0
  for (const context of contexts) {
    const body = systemOneBody(model, req.instructions, context, set.questions)
    const t0 = performance.now()
    const res = await fetch(`${server}/v1/systemone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
    total += performance.now() - t0
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await errorText(res)}`)
    const data: SystemOneResponse = await res.json()
    const item = interpret(set, data.answers || {})
    item.usage.input_tokens = data.usage?.input_tokens ?? 0
    tokens += item.usage.input_tokens
    results.push(item)
  }
  return { results, usage: { input_tokens: tokens }, timing: { total_ms: total, per_decision_ms: total / results.length } }
}

export interface ChatTimings {
  prompt_n?: number
  prompt_ms?: number
  predicted_n?: number
  predicted_ms?: number
  predicted_per_second?: number
}

export interface ChatResult {
  content: string
  timings: ChatTimings | null
  usage: { prompt_tokens?: number; completion_tokens?: number } | null
}

// Streams a chat completion; onDelta gets each content / reasoning piece as it arrives.
export async function streamChat(
  req: ApiRequest,
  onDelta: (content: string, reasoning: string) => void,
  signal?: AbortSignal,
): Promise<ChatResult> {
  const res = await fetch(req.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req.body),
    signal,
  })
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}: ${await errorText(res)}`)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  const out: ChatResult = { content: '', timings: null, usage: null }
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let nl
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (payload === '[DONE]') continue
      let msg
      try {
        msg = JSON.parse(payload)
      } catch {
        continue
      }
      if (msg.error) throw new Error(msg.error.message || 'stream error')
      if (msg.timings) out.timings = msg.timings
      if (msg.usage) out.usage = msg.usage
      const delta = msg.choices?.[0]?.delta || {}
      const piece = delta.content || ''
      const reason = delta.reasoning_content || ''
      if (piece || reason) {
        out.content += piece
        onDelta(piece, reason)
      }
    }
  }
  return out
}
