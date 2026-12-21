import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  ActivityIcon,
  ClockIcon,
  LogoMark,
  MoonIcon,
  ShieldIcon,
  SunIcon,
  TerminalIcon,
} from '../components/Icons';

const CI_SNIPPET = `curl -sS -X POST https://api.shipcheck.dev/api/ci/check \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: $SHIPCHECK_API_KEY" \\
  -d '{
    "dockerfile": "'"$(cat Dockerfile | sed ':a;N;$!ba;s/\\n/\\\\n/g')"'",
    "threshold": 85
  }'`;

const MOCK_FINDINGS = [
  { id: 'R1', severity: 'High', line: 1, title: 'Final stage runs as root user' },
  { id: 'R2', severity: 'High', line: 2, title: 'Hardcoded secret-like value in ENV' },
  { id: 'R5', severity: 'Medium', line: 1, title: 'No HEALTHCHECK in final stage' },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);

  async function handleCopySnippet() {
    try {
      await navigator.clipboard.writeText(CI_SNIPPET);
      setCopied(true);
      addToast('CI snippet copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast('Could not copy automatically', 'error');
    }
  }

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-brand">
            <LogoMark size={26} />
            <span>ShipCheck</span>
          </Link>

          <nav className="landing-links" aria-label="Primary navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#ci-gate">CI Gate</a>
          </nav>

          <div className="landing-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <Link to="/app" className="btn btn-ghost btn-sm hide-xs">
              Sign in
            </Link>
            <Link to="/login" className="btn btn-primary btn-sm">
              Open dashboard
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-copy">
              <span className="hero-pill">Automated Dockerfile Readiness</span>
              <h1 className="hero-title">Know if your container is ready to ship</h1>
              <p className="hero-sub">
                Catch root users, hardcoded secrets, unpinned base images, and missing
                health checks before they reach production. Get an instant 0&ndash;100
                readiness score with actionable fixes.
              </p>
              <div className="hero-buttons">
                <Link to="/app" className="btn btn-primary btn-lg">
                  Open dashboard
                </Link>
                <a href="#how-it-works" className="btn btn-secondary btn-lg">
                  See how it works
                </a>
              </div>
              <p className="hero-note">
                10 built-in security &amp; best-practice rules &bull; Stateless CI endpoint included
              </p>
            </div>

            <div className="mock-card" aria-label="Sample scan report preview">
              <div className="mock-card-header">
                <div className="mock-file">billing-api / Dockerfile</div>
                <span className="badge badge-needs-work">Needs work</span>
              </div>

              <div className="mock-score-row">
                <div
                  className="score-ring"
                  style={{
                    background: `conic-gradient(var(--warn) ${62 * 3.6}deg, var(--ring-track) 0deg)`,
                  }}
                >
                  <div className="score-ring-inner">
                    <span className="score-ring-value">62</span>
                    <span className="score-ring-max">/100</span>
                  </div>
                </div>
                <div className="mock-summary">
                  <div className="mock-summary-title">3 findings detected</div>
                  <div className="mock-mini-chips">
                    <span className="mini-chip mini-high">2 High</span>
                    <span className="mini-chip mini-medium">1 Medium</span>
                    <span className="mini-chip mini-low">0 Low</span>
                  </div>
                </div>
              </div>

              <div className="mock-findings">
                {MOCK_FINDINGS.map((f) => (
                  <div key={f.id} className="mock-finding">
                    <span className={`dot dot-${f.severity.toLowerCase()}`} />
                    <span className="mock-finding-id">{f.id}</span>
                    <span className="mock-finding-title">{f.title}</span>
                    <span className="mock-line">L{f.line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-section">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>From raw Dockerfile to ship-ready in seconds</h2>
            <p className="muted">No agents or cluster setup required.</p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">01</div>
              <h3>Paste</h3>
              <p>
                Create a project and paste your Dockerfile into the line-numbered editor,
                or load one of the built-in samples.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num">02</div>
              <h3>Scan</h3>
              <p>
                ShipCheck parses every build stage and evaluates 10 rules for security,
                image size, caching, and runtime health.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num">03</div>
              <h3>Fix</h3>
              <p>
                Review severity-grouped findings, copy each suggested fix in one click,
                and watch your score climb over time.
              </p>
            </div>
          </div>
        </section>

        <section id="features" className="landing-section">
          <div className="section-head">
            <span className="eyebrow">Features</span>
            <h2>Built for teams shipping containers daily</h2>
          </div>

          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <ShieldIcon />
              </div>
              <h3>Security checks</h3>
              <p>
                Flags root users, hardcoded secrets in ENV/ARG, curl-piped shell scripts,
                and exposed SSH ports automatically.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <ActivityIcon />
              </div>
              <h3>Reliability rules</h3>
              <p>
                Catches missing HEALTHCHECK instructions, unpinned <code>:latest</code> tags,
                oversized base images, and broken layer caching.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <ClockIcon />
              </div>
              <h3>Score history</h3>
              <p>
                Every scan is saved per project so you can compare reports and track
                readiness trends over time.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <TerminalIcon />
              </div>
              <h3>CI gate API</h3>
              <p>
                Stateless <code>POST /api/ci/check</code> endpoint with API-key protection
                and rate limiting to fail risky builds early.
              </p>
            </div>
          </div>
        </section>

        <section id="ci-gate" className="landing-section">
          <div className="ci-panel">
            <div className="ci-copy">
              <span className="eyebrow">CI Gate</span>
              <h2>Block risky images in your pipeline</h2>
              <p className="muted">
                Send your Dockerfile to <code>/api/ci/check</code> with your{' '}
                <code>x-api-key</code> header and a minimum score threshold. Returns JSON
                with <code>pass</code>, <code>score</code>, <code>status</code>, and{' '}
                <code>findings</code>.
              </p>
              <div className="hero-buttons">
                <Link to="/app/docs" className="btn btn-secondary btn-sm">
                  Read API docs
                </Link>
              </div>
            </div>

            <div className="code-window">
              <div className="code-window-bar">
                <span className="code-window-title">bash &mdash; CI check</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleCopySnippet}
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre>
                <code>{CI_SNIPPET}</code>
              </pre>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="footer-inner">
          <div className="landing-brand">
            <LogoMark size={22} />
            <span>ShipCheck</span>
          </div>
          <div className="footer-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <Link to="/app">Dashboard</Link>
            <Link to="/app/docs">Docs</Link>
          </div>
          <p className="muted small">&copy; {new Date().getFullYear()} ShipCheck. Dockerfile readiness checker.</p>
        </div>
      </footer>
    </div>
  );
}