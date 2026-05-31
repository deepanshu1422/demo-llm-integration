"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

interface SchemaOpt {
  key: string;
  label: string;
  description: string;
  sample: string;
}

interface AttemptLog {
  attempt: number;
  ok: boolean;
  error?: string;
}

interface ExtractResult {
  ok: boolean;
  schema: string;
  provider: string;
  model: string;
  data?: unknown;
  error?: string;
  attempts: AttemptLog[];
  usage: { inputTokens: number; outputTokens: number };
  cost: { totalCostUsd: number };
  latencyMs: number;
}

/** Lightweight, dependency-free JSON syntax highlighter. */
function highlightJson(value: unknown): ReactNode {
  const json = JSON.stringify(value, null, 2);
  const tokenRe =
    /("(?:\\.|[^"\\])*"\s*:)|("(?:\\.|[^"\\])*")|(\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\btrue\b|\bfalse\b)|(\bnull\b)|([{}[\],:])/g;
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(json)) !== null) {
    if (m.index > last) out.push(json.slice(last, m.index));
    let cls = "";
    if (m[1]) cls = "tok-key";
    else if (m[2]) cls = "tok-string";
    else if (m[3]) cls = "tok-number";
    else if (m[4]) cls = "tok-bool";
    else if (m[5]) cls = "tok-null";
    else if (m[6]) cls = "tok-punc";
    out.push(
      <span key={i++} className={cls}>
        {m[0]}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (last < json.length) out.push(json.slice(last));
  return out;
}

const ICON_CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);
const ICON_X = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export default function Extractor({ schemas }: { schemas: SchemaOpt[] }) {
  const [active, setActive] = useState(schemas[0]?.key ?? "invoice");
  const [text, setText] = useState(schemas[0]?.sample ?? "");
  const [useStream, setUseStream] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ExtractResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [liveAttempts, setLiveAttempts] = useState<AttemptLog[]>([]);
  const [mode, setMode] = useState<{ provider: string; model: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  const current = useMemo(
    () => schemas.find((s) => s.key === active),
    [schemas, active],
  );

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setMode)
      .catch(() => setMode({ provider: "mock", model: "mock-extractor-v1" }));
  }, []);

  function pick(key: string) {
    setActive(key);
    const s = schemas.find((x) => x.key === key);
    if (s) setText(s.sample);
    setResult(null);
    setStatusMsg("");
    setLiveAttempts([]);
  }

  async function run() {
    setBusy(true);
    setResult(null);
    setStatusMsg("");
    setLiveAttempts([]);

    try {
      if (useStream) {
        await runStream();
      } else {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ schema: active, text }),
        });
        const data = (await res.json()) as ExtractResult;
        setResult(data);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function runStream() {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ schema: active, text, stream: true }),
    });
    if (!res.body) throw new Error("No stream body.");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });

      const chunks = buf.split("\n\n");
      buf = chunks.pop() ?? "";
      for (const chunk of chunks) {
        const evLine = chunk.split("\n").find((l) => l.startsWith("event: "));
        const dataLine = chunk.split("\n").find((l) => l.startsWith("data: "));
        if (!evLine || !dataLine) continue;
        const event = evLine.slice(7).trim();
        const payload = JSON.parse(dataLine.slice(6));

        if (event === "status") setStatusMsg(payload.message);
        else if (event === "attempt")
          setLiveAttempts((prev) => [...prev, payload]);
        else if (event === "result") setResult(payload as ExtractResult);
      }
    }
  }

  const attempts = result?.attempts ?? liveAttempts;
  const isMock = mode?.provider === "mock";

  async function copyOutput() {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result.data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  // The exact structured line `lib/cost.ts#logCost` writes to stdout per call.
  const costLogLine =
    result &&
    JSON.stringify({
      evt: "llm_cost",
      provider: result.provider,
      model: result.model,
      in_tok: result.usage.inputTokens,
      out_tok: result.usage.outputTokens,
      usd: Number(result.cost.totalCostUsd.toFixed(6)),
    });

  const showPipeline = busy || statusMsg || attempts.length > 0;

  return (
    <>
      {mode && (
        <div className={`mode-pill ${isMock ? "is-mock" : "is-live"}`}>
          <span className={`mode-dot ${isMock ? "mock" : "live"}`} />
          <span>
            {isMock ? (
              <>
                <strong>Demo mode</strong>
                <span className="mode-detail">
                  {" "}— no API key set. Output is synthetic but runs the full
                  validation pipeline end-to-end. Add an API key for live model
                  output.
                </span>
              </>
            ) : (
              <>
                <strong>Live</strong>
                <span className="mode-detail">
                  {" "}— connected to {mode.provider} / {mode.model}.
                </span>
              </>
            )}
          </span>
        </div>
      )}

      <div className="grid">
        {/* ── Input ── */}
        <section className="panel">
          <div className="panel-head">
            <div className="panel-title">
              <h2>Input</h2>
              <span className="badge">text/plain</span>
            </div>
          </div>

          <label className="field-label">Target schema</label>
          <div className="schema-row" role="tablist" aria-label="Schema">
            {schemas.map((s) => (
              <button
                key={s.key}
                role="tab"
                aria-selected={s.key === active}
                className={`chip ${s.key === active ? "active" : ""}`}
                onClick={() => pick(s.key)}
                title={s.description}
                type="button"
              >
                {s.label}
              </button>
            ))}
          </div>

          <label className="field-label">
            {current?.description ?? "Unstructured text"}
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste unstructured text here…"
            spellCheck={false}
          />
          <div className="input-foot">
            <span>{text.length.toLocaleString()} chars</span>
          </div>

          <div className="actions">
            <button
              className="btn btn-primary"
              onClick={run}
              disabled={busy || text.trim().length === 0}
              type="button"
            >
              {busy ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Extracting…
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                    <path d="m13 2-3 9h8l-9 11 3-9H4l9-11Z" />
                  </svg>
                  Extract JSON
                </>
              )}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => current && setText(current.sample)}
            >
              Load sample
            </button>
            <label className="toggle">
              <input
                type="checkbox"
                checked={useStream}
                onChange={(e) => setUseStream(e.target.checked)}
              />
              <span className="track" aria-hidden="true" />
              Stream progress
            </label>
          </div>
        </section>

        {/* ── Output ── */}
        <section className="panel">
          <div className="panel-head">
            <div className="panel-title">
              <h2>Validated output</h2>
              <span className="badge">application/json</span>
            </div>
            {result?.ok && (
              <button
                className={`copy-btn ${copied ? "copied" : ""}`}
                type="button"
                onClick={copyOutput}
                title="Copy JSON to clipboard"
              >
                {copied ? (
                  <>
                    {ICON_CHECK} Copied
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
                      <rect x="9" y="9" width="11" height="11" rx="2" />
                      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                    </svg>
                    Copy JSON
                  </>
                )}
              </button>
            )}
          </div>

          {result && (
            <div className="meta">
              <div className="stat">
                <span className="k">provider</span>
                <span className="v" title={result.provider}>
                  {result.provider}
                </span>
              </div>
              <div className="stat">
                <span className="k">tokens in/out</span>
                <span className="v">
                  {result.usage.inputTokens}/{result.usage.outputTokens}
                </span>
              </div>
              <div className="stat">
                <span className="k">est. cost</span>
                <span className="v">
                  ${result.cost.totalCostUsd.toFixed(6)}
                </span>
              </div>
              <div className="stat">
                <span className="k">latency</span>
                <span className="v">{result.latencyMs} ms</span>
              </div>
            </div>
          )}

          {showPipeline && (
            <div className="pipeline">
              <span className="section-label">Validation pipeline</span>
              <ul className="log">
                {statusMsg && (
                  <li className="status">
                    {busy && !result ? (
                      <span className="spinner" aria-hidden="true" />
                    ) : (
                      <span className="icon">›</span>
                    )}
                    {statusMsg}
                  </li>
                )}
                {attempts.map((a) => (
                  <li key={a.attempt} className={a.ok ? "ok" : "fail"}>
                    <span className="icon">{a.ok ? ICON_CHECK : ICON_X}</span>
                    attempt {a.attempt}:{" "}
                    {a.ok
                      ? "schema-valid"
                      : `failed validation, re-prompting${a.error ? ` — ${a.error}` : ""}`}
                  </li>
                ))}
                {busy && !statusMsg && attempts.length === 0 && (
                  <li className="status">
                    <span className="spinner" aria-hidden="true" />
                    sending request…
                  </li>
                )}
              </ul>
            </div>
          )}

          {result && !result.ok && (
            <div className="error-box">
              <span>
                <strong>Extraction failed.</strong> {result.error}
              </span>
            </div>
          )}

          <div className="output-shell">
            <div className="output-bar">
              <span className="dots" aria-hidden="true">
                <i /> <i /> <i />
              </span>
              <span className="fname">
                {result?.ok ? `${result.schema}.json` : "output.json"}
              </span>
              {result?.ok && (
                <span className="ok-badge">{ICON_CHECK} schema-valid</span>
              )}
            </div>

            {result?.ok ? (
              <pre className="output">{highlightJson(result.data)}</pre>
            ) : result && !result.ok ? (
              <pre className="output empty">
                {"// extraction failed — see error above"}
              </pre>
            ) : (
              <div className="empty-state">
                <span className="glyph" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 3H6a2 2 0 0 0-2 2v2M16 3h2a2 2 0 0 1 2 2v2M8 21H6a2 2 0 0 1-2-2v-2M16 21h2a2 2 0 0 0 2-2v-2" />
                    <path d="M9 12h6M12 9v6" />
                  </svg>
                </span>
                <b>No output yet</b>
                <span>
                  Pick a schema and press <em>Extract JSON</em> — validated,
                  pretty-printed JSON appears here.
                </span>
              </div>
            )}
          </div>

          {costLogLine && (
            <div className="costlog">
              <span className="costlog-label">
                structured cost log · <code>lib/cost.ts</code>
              </span>
              <code className="costlog-line">{costLogLine}</code>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
