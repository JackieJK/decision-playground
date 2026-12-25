// Decision schemas come in two shapes: compact fields ({name: {type, choices|minimum..., description}})
// or JSON Schema ({properties: {...}}). The form editor round-trips both, keeping keys it doesn't show.
//
// llama-server's /v1/systemone knows three question kinds (choice, score, noul) and at most 10 ordered
// levels per question, so every field is mapped here: enum -> choice, boolean -> noul and
// integer/number -> score over an explicit grid of levels.

export const TYPES = ['enum', 'boolean', 'integer', 'number'] as const
export type FieldType = (typeof TYPES)[number]

export interface FormField {
  name: string
  type: FieldType
  description: string
  choices: string[]
  minimum?: number
  maximum?: number
  step?: number
  extra: Record<string, unknown>
}

export interface FormSchema {
  format: 'compact' | 'jsonschema'
  top: Record<string, unknown>
  fields: FormField[]
}

type Json = Record<string, unknown>

export function parseForm(schema: Json): FormSchema {
  const js = !!schema.properties
  const props = (js ? schema.properties : schema) as Record<string, Json>
  const { properties: _ignored, ...top } = js ? schema : ({} as Json)
  const fields = Object.entries(props).map(([name, f]) => {
    const { type, description, enum: en, choices, minimum, maximum, step, multipleOf, ...extra } = f
    const values = (en || choices || []) as string[]
    const kind = en || choices || type === 'enum' ? 'enum' : (type as string)
    return {
      name,
      type: (TYPES as readonly string[]).includes(kind) ? (kind as FieldType) : 'enum',
      description: (description as string) || '',
      choices: values.map(String),
      minimum: minimum as number | undefined,
      maximum: maximum as number | undefined,
      step: (js ? multipleOf : step) as number | undefined,
      extra,
    }
  })
  return { format: js ? 'jsonschema' : 'compact', top, fields }
}

export function serializeForm(form: FormSchema): Json {
  const js = form.format === 'jsonschema'
  const props: Json = {}
  for (const f of form.fields) {
    if (!f.name) continue
    const o: Json = {}
    if (f.type === 'enum') {
      if (!js) o.type = 'enum'
      o[js ? 'enum' : 'choices'] = f.choices
    } else o.type = f.type
    if (f.type === 'integer' || f.type === 'number') {
      o.minimum = f.minimum
      o.maximum = f.maximum
      const step = f.step ?? (f.type === 'integer' ? 1 : undefined)
      if (step != null) o[js ? 'multipleOf' : 'step'] = step
    }
    if (f.description) o.description = f.description
    props[f.name] = { ...o, ...f.extra }
  }
  return js ? { ...form.top, type: 'object', properties: props } : props
}

// The numeric grid a field is scored on: minimum, then minimum + step, ... up to maximum.
// Null when the range is not an exact grid (or is not numeric at all).
export function levelsOf(f: FormField): number[] | null {
  if (f.type !== 'integer' && f.type !== 'number') return null
  const min = f.minimum
  const max = f.maximum
  const step = f.step ?? (f.type === 'integer' ? 1 : NaN)
  if (min == null || max == null || !Number.isFinite(step) || step <= 0 || max < min) return null
  const count = (max - min) / step
  if (!Number.isFinite(count) || Math.abs(count - Math.round(count)) > 1e-7) return null
  const n = Math.round(count)
  if (n > 255) return null
  const out: number[] = []
  for (let i = 0; i <= n; i++) out.push(Number((min + i * step).toFixed(10)))
  return out
}

export function valueCount(f: FormField): number {
  if (f.type === 'boolean') return 2
  if (f.type === 'enum') return f.choices.length
  return levelsOf(f)?.length ?? NaN
}

export function summary(f: FormField): { text: string; bad: boolean } {
  if (f.type === 'boolean') return { text: 'true · false', bad: false }
  if (f.type === 'enum') return { text: f.choices.length ? f.choices.join(' · ') : 'no values yet', bad: !(f.choices.length >= 2 && f.choices.length <= 255) }
  const levels = levelsOf(f)
  const n = levels?.length ?? NaN
  const bad = !(n >= 2 && n <= 10)
  const range = `${f.minimum ?? '?'} – ${f.maximum ?? '?'} step ${f.step ?? 1}`
  if (!levels) return { text: `${range} · bad grid`, bad: true }
  const text = n > 10 ? `${range} · ${n} levels, max 10` : `${range} · ${n} levels`
  return { text, bad }
}

// --- schema -> /v1/systemone questions ---

export interface Question {
  type: 'choice' | 'score' | 'noul'
  instructions: string
  criteria?: Record<string, null> | string[]
}

export interface QuestionSpec {
  type: FieldType
  levels?: number[] // score grid, in order
}

export interface QuestionSet {
  questions: Record<string, Question>
  fields: Record<string, QuestionSpec>
}

// Requests saved by earlier versions can carry numeric fields too wide for a systemone score.
// Give such a field the smallest step that lands on at most 10 levels, so the JSON itself shows the
// grid it is scored on. Fields that already fit, or have no usable range, are left untouched.
export function fitNumericSteps(schema: Json): Json {
  const js = !!schema.properties
  const props = (js ? schema.properties : schema) as Record<string, Json>
  const next: Record<string, Json> = {}
  for (const [name, raw] of Object.entries(props)) {
    const f = { ...(raw as Json) }
    const kind = f.enum || f.choices ? 'enum' : (f.type as string)
    const key = js ? 'multipleOf' : 'step'
    if (kind === 'integer' || kind === 'number') {
      const min = Number(f.minimum)
      const max = Number(f.maximum)
      const step = Number(f[key] ?? (kind === 'integer' ? 1 : NaN))
      const spread = max - min
      const count = spread / step
      if (Number.isFinite(count) && step > 0 && spread > 0 && Math.abs(count - Math.round(count)) < 1e-7 && Math.round(count) + 1 > 10) {
        const want = Math.ceil(spread / 9)
        let fit: number
        if (kind === 'integer') {
          let s = Math.max(1, want)
          while (s < spread && spread % s !== 0) s++
          fit = s >= spread ? want : s // a prime spread has no smaller divisor; keep a 10-step grid
        } else {
          fit = Number((step * Math.ceil((Math.round(count) + 1) / 10)).toFixed(10))
        }
        f[key] = fit
      }
    }
    next[name] = f
  }
  return js ? { ...schema, properties: next } : next
}

// Throws with the field name when a field cannot be expressed as a systemone question.
export function questionsFromSchema(schema: Json): QuestionSet {
  const questions: Record<string, Question> = {}
  const fields: Record<string, QuestionSpec> = {}
  for (const f of parseForm(schema).fields) {
    if (!f.name) throw new Error('every field needs a name')
    const instructions = f.description.trim()
    if (f.type === 'enum') {
      if (f.choices.length < 2) throw new Error(`field "${f.name}": a choice needs at least 2 values`)
      if (f.choices.length > 255) throw new Error(`field "${f.name}": at most 255 values`)
      questions[f.name] = { type: 'choice', instructions, criteria: Object.fromEntries(f.choices.map((c) => [c, null])) }
      fields[f.name] = { type: 'enum' }
    } else if (f.type === 'boolean') {
      questions[f.name] = { type: 'noul', instructions }
      fields[f.name] = { type: 'boolean' }
    } else {
      const levels = levelsOf(f)
      if (!levels) throw new Error(`field "${f.name}": a range needs minimum, maximum and an exact step`)
      if (levels.length < 2 || levels.length > 10) {
        const need = Math.ceil((f.maximum! - f.minimum!) / 9)
        throw new Error(`field "${f.name}": ${levels.length} levels, /v1/systemone scores 2–10; set step ≥ ${need}`)
      }
      questions[f.name] = { type: 'score', instructions, criteria: levels.map(String) }
      fields[f.name] = { type: f.type, levels }
    }
  }
  if (!Object.keys(questions).length) throw new Error('the schema needs at least one field')
  return { questions, fields }
}

// The same schema as a strict JSON Schema, for the grammar-constrained LLM comparison.
export function toJsonSchema(schema: Json): Json {
  if (schema.properties) {
    return {
      ...schema,
      type: 'object',
      required: schema.required || Object.keys(schema.properties as Json),
      additionalProperties: false,
    }
  }
  const properties: Json = {}
  for (const [name, raw] of Object.entries(schema)) {
    const f = raw as Json
    const p: Json = f.description ? { description: f.description } : {}
    const kind = f.enum ? 'enum' : f.type
    if (kind === 'boolean') p.type = 'boolean'
    else if (kind === 'enum' || kind === 'choice' || kind === 'selection') Object.assign(p, { type: 'string', enum: f.enum || f.choices })
    else if (kind === 'integer') Object.assign(p, { type: 'integer', minimum: f.minimum, maximum: f.maximum })
    else if (kind === 'number') Object.assign(p, { type: 'number', minimum: f.minimum, maximum: f.maximum }, f.step ? { multipleOf: f.step } : {})
    else throw new Error(`field "${name}": unsupported type ${String(f.type)}`)
    properties[name] = p
  }
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}
