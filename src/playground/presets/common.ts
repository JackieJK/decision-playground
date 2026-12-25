// A preset is one complete decision request: instructions, a finite schema and a context.

export interface Preset {
  id: string
  name: string
  blurb: string
  instructions: string
  schema: Record<string, unknown>
  context: string
}

// Compact field helpers. A numeric field stays on a 2-10 level grid: that is the most a
// /v1/systemone score question can hold.
export const e = (choices: string[], description: string) => ({ type: 'enum', choices, description })
export const b = (description: string) => ({ type: 'boolean', description })
export const int = (minimum: number, maximum: number, step: number, description: string) => ({ type: 'integer', minimum, maximum, step, description })
