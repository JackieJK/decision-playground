# Decision Playground

A browser-only UI for llama-server's `/v1/systemone` endpoint — the route that serves native decision
models (a model whose `/v1/models` entry has `decisions` in `architecture.output_modalities`).
There is no backend: the page talks to llama-server directly, and its only setting is the server URL.

- **Playground** — write instructions, a finite schema (form or JSON) and a context, then compare one
  `/v1/systemone` pass with a streamed, grammar-constrained `/v1/chat/completions` run on the same model:
  per-field answers and probabilities, timings and the exact request payload.
- **Game** — a small top-down arena where agents pick their controls with `/v1/systemone` several times
  a second (moving target, or a duel where both agents are models).

## Run

Requires [Bun](https://bun.sh) 1.3 or newer; nothing here needs Node. Vite, TypeScript and oxlint all
run on the Bun runtime.

```bash
bun install
bun run dev
```

Set the llama-server URL in the header (stored in the browser). To bake a default into a build, set
`VITE_DEFAULT_SERVER` (for example in `.env.local`); otherwise it defaults to `http://localhost:8080`.

## What `/v1/systemone` can express

The endpoint takes one `state` and a map of `questions` per request; each question is a `choice`, a
`score` or a `noul` (yes/no). The page translates the schema into those questions and translates the
answers back:

| schema field | question | answer |
|---|---|---|
| `enum` (2–255 values) | `choice` with those criteria | the arg-max value and its probability |
| `boolean` | `noul` | `true`/`false` from the probability of true |
| `integer` / `number` on a grid | `score` with 2–10 levels | the arg-max level; the expected value is kept alongside |

Limits that come with the endpoint, not with this page:

- **One state per request.** Several contexts (a line of `---` in the Context box, or both duel agents)
  become one request each, run one after another. There is no batched form.
- **2–10 score levels.** A numeric range is split by its `step`; the schema editor flags anything that
  does not land on 2–10 levels and the run errors with the step it would need.
- **Text only.** Attachments (images, audio, PDFs) are sent to the `/v1/chat/completions` run; the
  decision run sees the text context alone.
- **No server timings and no prompt cache.** The response carries `usage.input_tokens` only, so the
  panel shows the browser's fetch time per request. The fixed instructions are prepended to every
  state; each question is evaluated against the whole state, so cost grows with questions × state.

The server needs nothing beyond the model: `llama-server -m model.gguf -ngl 99 -c 8192 --port 7838`.

When the selected model reports multimodal input — `modalities` in `GET /props` for a single-model server, or
`architecture.input_modalities` per model in router mode — the Playground shows an **Attach** control under
the context. Images, audio and video become OpenAI content parts (`image_url`, `input_audio`, `input_video`);
PDFs are rasterised to page images in the browser, because llama.cpp has no PDF decoder. Text files are
inlined as a text part. Those parts reach the chat completion only; `/v1/systemone` gets text.

```bash
bun run build       # typecheck, then static files in dist/, servable by any web server
bun run preview     # serve the built files
```
