import { useEffect, useMemo, useRef, useState } from 'react'
import { decide, streamChat, systemOneBody, type ApiRequest, type ChatTimings, type DecisionResponse } from '../lib/api'
import { fitNumericSteps, questionsFromSchema, toJsonSchema } from '../lib/schema'
import { useSettings } from '../lib/settings'
import { PRESETS } from '../playground/presets'
import { SchemaEditor } from '../components/SchemaEditor'
import { Stopwatch, type StopwatchHandle } from '../components/Stopwatch'
import { useSplit } from '../components/Gutter'
import { ModelSelect, useModelChoice, useModels } from '../components/ModelSelect'
import { Attachments, useModalities } from '../components/Attachments'
import { contentParts, shrinkPayload, type Attachment } from '../lib/multimodal'

const STORE = 'decision-playground.request'

interface Inputs {
  preset: string
  instructions: string
  schema: string
  context: string
}

function presetInputs(id: string): Inputs {
  const p = PRESETS.find((x) => x.id === id) || PRESETS[0]
  return { preset: p.id, instructions: p.instructions, schema: JSON.stringify(p.schema, null, 2), context: p.context }
}

function loadInputs(): Inputs {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null')
    // A request saved against the old /v1/decision schema can hold a numeric field too wide for a
    // systemone score; give it the grid it will be scored on instead of failing on the first run.
    if (saved?.schema != null) return { ...saved, schema: JSON.stringify(fitNumericSteps(JSON.parse(saved.schema)), null, 2) }
  } catch {
    /* fall through to the first preset */
  }
  return presetInputs(PRESETS[0].id)
}

interface Options {
  maxTokens: number
  temperature: number
  grammar: boolean
  thinking: boolean
}

interface RunState {
  status: string
  running: boolean
  roundTrip: number | null
  server: number | null
  error: string
}
const idleRun: RunState = { status: 'idle', running: false, roundTrip: null, server: null, error: '' }
const n = (v: number | null | undefined, d = 0) => (v == null || Number.isNaN(v) ? '–' : v.toFixed(d))
// Several contexts go in one box, separated by a line of three or more dashes.
const splitContexts = (text: string) => text.split(/\n-{3,}\n/).map((c) => c.trim()).filter(Boolean)
type Answer = Record<string, unknown> | null

export function Playground() {
  const { server } = useSettings()
  const { models, error: modelError, refresh } = useModels()
  const [model, setModel] = useModelChoice('playground', models)
  const [inputs, setInputs] = useState<Inputs>(loadInputs)
  const [files, setFiles] = useState<Attachment[]>([])
  const modalities = useModalities(server, model)
  const [opts, setOpts] = useState<Options>({ maxTokens: 1024, temperature: 0, grammar: true, thinking: false })

  const [dec, setDec] = useState<RunState>(idleRun)
  const [decResult, setDecResult] = useState<DecisionResponse | null>(null)
  const [llm, setLlm] = useState<RunState>(idleRun)
  const [llmText, setLlmText] = useState({ content: '', reasoning: '' })
  const [llmStats, setLlmStats] = useState<{ ttft: number | null; tokens: number; timings: ChatTimings | null; promptTokens?: number }>({
    ttft: null,
    tokens: 0,
    timings: null,
  })
  const [llmJsons, setLlmJsons] = useState<Answer[] | null>(null)
  const [sent, setSent] = useState<{ dec: ApiRequest | null; llm: ApiRequest | null }>({ dec: null, llm: null })
  const [view, setView] = useState<{ dec: 'out' | 'req'; llm: 'out' | 'req' }>({ dec: 'out', llm: 'out' })
  const [busy, setBusy] = useState(false)

  const decTimer = useRef<StopwatchHandle>(null)
  const llmTimer = useRef<StopwatchHandle>(null)
  const abort = useRef<AbortController | null>(null)
  const llmOut = useRef<HTMLPreElement>(null)

  const left = useSplit({ key: 'left', axis: 'x', min: 18, max: 60, step: 2 }, '--left')
  const cards = useSplit({ key: 'cards', axis: 'x', min: 20, max: 80, step: 2 }, '--dec')
  const top = useSplit({ key: 'top', axis: 'y', min: 120, max: (p) => p.clientHeight - 140, step: 20 }, '--top')

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(inputs))
    } catch {
      /* not remembered */
    }
  }, [inputs])

  // Any change to what would be sent turns the Request tabs back into previews.
  useEffect(() => setSent({ dec: null, llm: null }), [inputs, opts, model, server, files])

  // Files were validated against the model that was selected at the time; a new one may not take them.
  useEffect(() => {
    setFiles([])
  }, [server, model])

  const update = (patch: Partial<Inputs>) => setInputs((cur) => ({ ...cur, ...patch, preset: 'custom' }))
  const blurb = PRESETS.find((p) => p.id === inputs.preset)?.blurb || 'Your own request.'

  const schemaObj = useMemo(() => {
    try {
      return { value: JSON.parse(inputs.schema) as Record<string, unknown>, error: '' }
    } catch (e) {
      return { value: null, error: (e as Error).message }
    }
  }, [inputs.schema])

  const contexts = useMemo(() => splitContexts(inputs.context), [inputs.context])

  // /v1/systemone takes one state per request: the preview is the first of N, one per context.
  const decisionRequest = (): ApiRequest => ({
    url: `${server}/v1/systemone`,
    body: systemOneBody(model, inputs.instructions, contexts[0] || '', questionsFromSchema(schemaObj.value!).questions),
  })
  // The LLM has no bulk form: one chat completion per context, run one after another.
  const llmRequest = (context: string): ApiRequest => {
    const jsonSchema = toJsonSchema(schemaObj.value!)
    const instr = inputs.instructions.trim()
    const system =
      (instr ? instr + '\n\n' : '') +
      'Answer with one JSON object that matches this JSON Schema. Output only the JSON object.\n' +
      JSON.stringify(jsonSchema, null, 2)
    const body: Record<string, unknown> = {
      model,
      stream: true,
      max_tokens: opts.maxTokens || 1024,
      temperature: opts.temperature,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: contentParts(context, files) },
      ],
      chat_template_kwargs: { enable_thinking: opts.thinking },
      stream_options: { include_usage: true },
    }
    if (opts.grammar) body.response_format = { type: 'json_schema', json_schema: { name: 'decision', schema: jsonSchema, strict: true } }
    return { url: `${server}/v1/chat/completions`, body }
  }

  const isCold = (list = models) => list.find((m) => m.id === model)?.status === 'unloaded'

  async function runDecision(signal: AbortSignal) {
    const cold = isCold()
    setDecResult(null)
    setDec({ ...idleRun, running: true, status: cold ? 'loading model…' : 'deciding…' })
    decTimer.current?.start()
    try {
      if (!schemaObj.value) throw new Error(schemaObj.error || 'the schema is not valid JSON')
      // Build the preview before handing it to setState: a throw inside an updater unmounts the tree.
      const preview = decisionRequest()
      setSent((s) => ({ ...s, dec: preview }))
      const data = await decide(server, model, { instructions: inputs.instructions, contexts, schema: schemaObj.value }, signal)
      const wall = decTimer.current!.stop()
      setDecResult(data)
      const many = contexts.length > 1 ? `${contexts.length} contexts · ` : ''
      setDec({
        running: false,
        roundTrip: wall,
        server: data.timing.total_ms,
        error: '',
        status: `done · ${many}round trip ${Math.round(wall)} ms${cold ? ' incl. load' : ''}`,
      })
    } catch (e) {
      decTimer.current?.stop()
      const aborted = (e as Error).name === 'AbortError'
      setDec({ ...idleRun, status: aborted ? 'stopped' : 'error', error: aborted ? '' : (e as Error).message })
    }
  }

  async function runLlm(signal: AbortSignal, cold = isCold()) {
    const reqs = contexts.map(llmRequest)
    setSent((s) => ({ ...s, llm: reqs[0] }))
    setLlmJsons(null)
    setLlmText({ content: '', reasoning: '' })
    setLlmStats({ ttft: null, tokens: 0, timings: null })
    setLlm({ ...idleRun, running: true, status: cold ? 'loading model…' : 'waiting for first token…' })
    llmTimer.current?.start()
    let ttft: number | null = null
    let chunks = 0
    const answers: Answer[] = []
    const sum = { prompt_ms: 0, predicted_ms: 0, predicted_n: 0, prompt_n: 0 }
    // timings.prompt_n counts only the tokens this batch actually evaluated, so a warm prefix cache
    // makes it 1. The prompt size the request paid for is usage.prompt_tokens.
    let promptTokens = 0
    let timed = true
    try {
      for (const [k, req] of reqs.entries()) {
        const label = reqs.length > 1 ? `context ${k + 1}/${reqs.length} · ` : ''
        if (k > 0) {
          setLlmText({ content: '', reasoning: '' })
          setLlm((s) => ({ ...s, status: `${label}waiting…` }))
        }
        const result = await streamChat(
          req,
          (piece, reason) => {
            if (ttft == null) ttft = llmTimer.current!.elapsed()
            chunks++
            setLlm((s) => ({ ...s, status: `${label}streaming…` }))
            setLlmText((t) => ({ content: t.content + piece, reasoning: t.reasoning + reason }))
            setLlmStats((s) => ({ ...s, ttft, tokens: chunks }))
            requestAnimationFrame(() => llmOut.current && (llmOut.current.scrollTop = llmOut.current.scrollHeight))
          },
          signal,
        )
        const t = result.timings
        if (t?.prompt_ms != null && t?.predicted_ms != null) {
          sum.prompt_ms += t.prompt_ms
          sum.predicted_ms += t.predicted_ms
          sum.predicted_n += t.predicted_n ?? 0
          sum.prompt_n += t.prompt_n ?? 0
        } else timed = false
        promptTokens += result.usage?.prompt_tokens ?? 0
        let parsed: Answer = null
        try {
          parsed = JSON.parse(result.content.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
        } catch {
          parsed = null
        }
        answers.push(parsed)
        setLlmJsons([...answers])
      }
      const wall = llmTimer.current!.stop()
      const serverMs = timed ? sum.prompt_ms + sum.predicted_ms : null
      if (serverMs != null) llmTimer.current!.showServer(serverMs)
      setLlmStats({
        ttft,
        tokens: timed ? sum.predicted_n : chunks,
        timings: timed ? { ...sum, predicted_per_second: sum.predicted_n / (sum.predicted_ms / 1000) } : null,
        promptTokens: promptTokens || (timed ? sum.prompt_n : undefined),
      })
      const bad = answers.filter((a) => !a).length
      setLlm({
        running: false,
        roundTrip: wall,
        server: serverMs,
        error: '',
        status: `done · ${reqs.length > 1 ? `${reqs.length} completions · ` : ''}round trip ${Math.round(wall)} ms${cold ? ' incl. load' : ''}${bad ? ` · ${bad} not valid JSON` : ''}`,
      })
    } catch (e) {
      llmTimer.current?.stop()
      const aborted = (e as Error).name === 'AbortError'
      setLlm({ ...idleRun, status: aborted ? 'stopped' : 'error', error: aborted ? '' : (e as Error).message })
    }
  }

  async function run(which: 'dec' | 'llm' | 'both') {
    if (!schemaObj.value || busy) return
    const controller = new AbortController()
    abort.current = controller
    setBusy(true)
    if (which === 'both') {
      setLlmJsons(null)
      setLlm(idleRun)
    }
    try {
      if (which !== 'llm') await runDecision(controller.signal)
      // the decision may have loaded the model: judge the LLM run against the fresh list
      const cold = which === 'both' ? isCold(await refresh()) : isCold()
      if (which !== 'dec' && !controller.signal.aborted) await runLlm(controller.signal, cold)
    } finally {
      setBusy(false)
      refresh()
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        run('both')
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const requestView = (card: 'dec' | 'llm') => {
    let req = sent[card]
    let note = 'sent with the last run'
    if (!req) {
      if (!schemaObj.value) return `Cannot build the request: ${schemaObj.error}`
      try {
        req = card === 'dec' ? decisionRequest() : llmRequest(contexts[0] || '')
      } catch (e) {
        return `Cannot build the request: ${(e as Error).message}`
      }
      note = 'preview from the current inputs, not sent yet'
    }
    if (contexts.length > 1) note += ` · first of ${contexts.length} requests, one per context`
    if (card === 'dec' && files.length) note += ' · attachments go to the LLM run only'
    return (
      <>
        <span className="meta">{`// ${note}\nPOST ${req.url}\nContent-Type: application/json\n\n`}</span>
        {JSON.stringify(shrinkPayload(req.body), null, 2)}
      </>
    )
  }

  const items = decResult?.results || null
  const count = Math.max(items?.length || 0, llmJsons?.length || 0)
  const names = items ? Object.keys(items[0].decision) : llmJsons?.find(Boolean) ? Object.keys(llmJsons.find(Boolean)!) : []
  let same = 0
  let compared = 0
  const verdict = (k: number, name: string) => {
    const d = items?.[k]?.decision[name]
    const l = llmJsons?.[k]
    if (!items?.[k] || !l) return ''
    const ok = JSON.stringify(d) === JSON.stringify(l[name])
    compared++
    if (ok) same++
    return ok ? ' same' : ' diff'
  }
  const show = (v: unknown) => (v === undefined ? '—' : JSON.stringify(v))
  const pct = (p?: number) => (p == null ? '' : `${(p * 100).toFixed(p > 0.995 ? 0 : 1)}%`)

  let fieldView: React.ReactNode = <div className="empty">Run a request to see each field here.</div>
  if (count === 1) {
    fieldView = (
      <div className="grid">
        {names.map((name) => (
          <div key={name} className={`fc${verdict(0, name)}`}>
            <div className="n" title={name}>
              {name}
            </div>
            {items && (
              <div className="v d">
                <i className="dot d" />
                <span>{show(items[0].decision[name])}</span>
                <span className="p">{pct(items[0].fields[name]?.probability)}</span>
              </div>
            )}
            {llmJsons?.[0] && (
              <div className="v l">
                <i className="dot l" />
                <span>{show(llmJsons[0][name])}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    )
  } else if (count > 1) {
    fieldView = (
      <div className="multi">
        <table>
          <thead>
            <tr>
              <th>#</th>
              {names.map((name) => (
                <th key={name} title={name}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: count }, (_, k) => (
              <tr key={k}>
                <th title={contexts[k]}>{k + 1}</th>
                {names.map((name) => {
                  const cls = verdict(k, name)
                  const d = items?.[k]?.decision[name]
                  const l = llmJsons?.[k]?.[name]
                  return (
                    <td key={name} className={cls}>
                      {items?.[k] ? <span className="d">{show(d)}</span> : null}
                      {llmJsons?.[k] && (!items?.[k] || cls === ' diff') ? <span className="l">{show(l)}</span> : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  const summaryText = compared
    ? `${same}/${compared} agree` +
      (dec.server && llm.server ? ` · server: decision ${Math.round(dec.server)} ms vs LLM ${Math.round(llm.server)} ms (${(llm.server / dec.server).toFixed(1)}×)` : '') +
      (dec.roundTrip && llm.roundTrip ? ` · round trip ${Math.round(dec.roundTrip)} vs ${Math.round(llm.roundTrip)} ms` : '')
    : ''

  const t = decResult?.timing
  const u = decResult?.usage
  const tabs = (card: 'dec' | 'llm') => (
    <span className="seg view" role="group" aria-label="View">
      {(['out', 'req'] as const).map((v) => (
        <button key={v} type="button" className={view[card] === v ? 'on' : ''} onClick={() => setView((s) => ({ ...s, [card]: v }))}>
          {v === 'out' ? 'Output' : 'Request'}
        </button>
      ))}
    </span>
  )

  return (
    <div className="page playground">
      <div className="toolbar">
        <span className="ctl">
          <label htmlFor="preset">Preset</label>
          <select id="preset" value={inputs.preset} onChange={(e) => e.target.value !== 'custom' && setInputs(presetInputs(e.target.value))}>
            <option value="custom">Custom</option>
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </span>
        <span className="blurb">{blurb}</span>
        <ModelSelect models={models} value={model} onChange={setModel} onRefresh={refresh} />
      </div>
      {modelError && <div className="banner">{modelError}</div>}

      <div className="layout" style={left.style}>
        <section className="card inputs" aria-label="Request">
          <div className="box i">
            <div className="lbl">
              Instructions <small>system prompt for both</small>
            </div>
            <textarea spellCheck={false} value={inputs.instructions} onChange={(e) => update({ instructions: e.target.value })} aria-label="Instructions" />
          </div>
          <SchemaEditor value={inputs.schema} onChange={(schema) => update({ schema })} />
          <div className="box c">
            <div className="lbl">
              Context <small>{contexts.length > 1 ? `${contexts.length} contexts · one request each` : 'user message · separate several with a --- line'}</small>
            </div>
            <textarea spellCheck={false} value={inputs.context} onChange={(e) => update({ context: e.target.value })} aria-label="Context" />
            <Attachments modalities={modalities} value={files} onChange={setFiles} />
          </div>
          <div className="opts">
            <label className="ctl">
              LLM max
              <input type="number" min={16} max={8192} value={opts.maxTokens} onChange={(e) => setOpts({ ...opts, maxTokens: Number(e.target.value) })} />
            </label>
            <label className="ctl">
              temp
              <input type="number" min={0} max={2} step={0.1} value={opts.temperature} style={{ width: 56 }} onChange={(e) => setOpts({ ...opts, temperature: Number(e.target.value) })} />
            </label>
            <label className="ctl">
              <input type="checkbox" checked={opts.grammar} onChange={(e) => setOpts({ ...opts, grammar: e.target.checked })} />
              grammar
            </label>
            <label className="ctl">
              <input type="checkbox" checked={opts.thinking} onChange={(e) => setOpts({ ...opts, thinking: e.target.checked })} />
              thinking
            </label>
          </div>
          <div className="runs">
            <button type="button" className="primary" disabled={busy || !model} onClick={() => run('dec')}>
              Decision
            </button>
            <button type="button" className="llmbtn" disabled={busy || !model} onClick={() => run('llm')}>
              LLM
            </button>
            <button type="button" disabled={busy || !model} onClick={() => run('both')} title="Cmd/Ctrl+Enter. Runs one after the other so they don't share the GPU.">
              Both ⌘↵
            </button>
            <button type="button" disabled={!busy} onClick={() => abort.current?.abort()}>
              Stop
            </button>
          </div>
        </section>
        {left.gutter}

        <section className="results" style={top.style} aria-label="Results">
          <div className="runners" style={cards.style}>
            <article className="card run dec">
              <div className="rhead">
                <b>/v1/systemone</b>
                <span className={`state${dec.running ? ' on' : ''}`}>{dec.status}</span>
                {tabs('dec')}
                <Stopwatch ref={decTimer} className="timer" />
              </div>
              <div className="stats">
                <span><b>{n(dec.roundTrip)}</b>round trip ms</span>
                <span><b>{n(t?.per_decision_ms, 1)}</b>ms / decision</span>
                <span><b>{n(u?.input_tokens)}</b>input tok</span>
                <span><b>{contexts.length || '–'}</b>requests</span>
                <span><b>{names.length || '–'}</b>fields</span>
              </div>
              {view.dec === 'out' ? (
                <pre aria-live="polite">
                  {dec.error ? `Error: ${dec.error}` : items ? JSON.stringify(items.length === 1 ? items[0].decision : items.map((r) => r.decision), null, 2) : ''}
                </pre>
              ) : (
                <pre className="req">{requestView('dec')}</pre>
              )}
            </article>
            {cards.gutter}
            <article className="card run llm">
              <div className="rhead">
                <b>/v1/chat/completions</b>
                <span className={`state${llm.running ? ' on' : ''}`}>{llm.status}</span>
                {tabs('llm')}
                <Stopwatch ref={llmTimer} className="timer" />
              </div>
              <div className="stats">
                <span><b>{n(llmStats.ttft)}</b>1st tok ms</span>
                <span><b>{n(llmStats.timings?.prompt_ms, 1)}</b>prefill ms</span>
                <span><b>{n(llmStats.timings?.predicted_ms, 1)}</b>gen ms</span>
                <span><b>{llmStats.tokens || '–'}</b>tokens</span>
                <span><b>{n(llmStats.timings?.predicted_per_second, 1)}</b>tok/s</span>
                <span><b>{n(llmStats.promptTokens)}</b>prompt tok</span>
              </div>
              {view.llm === 'out' ? (
                <pre ref={llmOut}>
                  {llmText.reasoning && <span className="think">{llmText.reasoning}</span>}
                  {llmText.content}
                  {llm.running && <span className="caret" />}
                  {llm.error && `\nError: ${llm.error}`}
                </pre>
              ) : (
                <pre className="req">{requestView('llm')}</pre>
              )}
            </article>
          </div>
          {top.gutter}
          <article className="card fields" aria-label="Fields">
            <div className="fhead">
              <b>Fields</b>
              <span className="key"><i className="dot d" />decision (probability)</span>
              <span className="key"><i className="dot l" />LLM</span>
              <span className="sum">{summaryText}</span>
            </div>
            {fieldView}
            {decResult && (
              <details>
                <summary>Raw decision response</summary>
                <pre>{JSON.stringify(decResult, null, 2)}</pre>
              </details>
            )}
          </article>
        </section>
      </div>
    </div>
  )
}
