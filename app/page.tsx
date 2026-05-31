import { SCHEMA_LIST } from "@/schemas";
import Extractor from "./components/Extractor";

const SIGNALS = [
  {
    key: "Schema validation",
    body: "One Zod object generates the tool definition and validates the output — definition and validation can never drift.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2 4 5v6c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V5l-8-3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    key: "Reliability loop",
    body: "On a bad response, the exact validation errors are fed back so the model self-corrects — with a bounded retry budget.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        <path d="M3 21v-5h5" />
      </svg>
    ),
  },
  {
    key: "Cost logging",
    body: "Tokens and USD are accounted per request and emitted as a structured log line, ready for your observability stack.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 1v22" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
];

export default function Page() {
  const schemas = SCHEMA_LIST.map((s) => ({
    key: s.key,
    label: s.label,
    description: s.description,
    sample: s.sample,
  }));

  return (
    <div className="site">
      <header className="topbar">
        <div className="wrap topbar-inner">
          <a className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
                <path d="M11 9 6 16l5 7" stroke="#9aa6ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M21 9l5 7-5 7" stroke="#9aa6ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M18 7 14 25" stroke="#6fe2b0" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </span>
            <span className="brand-name">
              <b>Extractly</b>
              <span>structured extraction API</span>
            </span>
          </a>
          <span className="nav-spacer" />
          <a className="nav-link nav-hide-sm" href="#how">How it works</a>
          <a
            className="nav-cta"
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
          >
            View source
          </a>
        </div>
      </header>

      <main className="content">
        <div className="wrap">
          <section className="hero">
            <span className="eyebrow">
              <span className="pulse" aria-hidden="true" />
              Production-grade LLM integration
            </span>
            <h1>
              Unstructured text in.{" "}
              <span className="grad">Schema-validated JSON</span> out.
            </h1>
            <p className="lede">
              Paste an invoice, an email signature, a job post or a support
              ticket — pick a schema and get back clean JSON{" "}
              <strong>validated against a Zod schema</strong> via LLM
              function-calling, with an automatic{" "}
              <strong>re-prompt loop</strong> when validation fails and
              per-request <strong>token &amp; cost logging</strong>.
            </p>

            <ul className="signal-row" id="how" aria-label="What this demonstrates">
              {SIGNALS.map((s) => (
                <li key={s.key}>
                  <span className="signal-ico" aria-hidden="true">
                    {s.icon}
                  </span>
                  <span className="signal-k">{s.key}</span>
                  <span className="signal-v">{s.body}</span>
                </li>
              ))}
            </ul>
          </section>

          <Extractor schemas={schemas} />
        </div>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <span className="footer-brand">
            <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M11 9 6 16l5 7" stroke="#9aa6ff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M21 9l5 7-5 7" stroke="#9aa6ff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M18 7 14 25" stroke="#6fe2b0" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
            Extractly
          </span>
          <p className="footer-note">
            Provider-agnostic (OpenAI / Anthropic / mock) via{" "}
            <code>lib/provider.ts</code>. Schemas in <code>schemas/index.ts</code>{" "}
            are the single source of truth — the same Zod object generates the
            JSON Schema sent to the model and validates the response. See{" "}
            <code>INTEGRATION-NOTES.md</code> for production wiring.
          </p>
          <span className="footer-links">
            <a href="https://github.com" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href="#how">How it works</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
