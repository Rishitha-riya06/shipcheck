import { useState } from 'react';
import { useToast } from '../context/ToastContext';

const RULES_SUMMARY = [
  { id: 'R1', severity: 'High', title: 'Final stage runs as root user' },
  { id: 'R2', severity: 'High', title: 'Hardcoded secret-like value in ENV or ARG' },
  { id: 'R3', severity: 'High', title: 'Downloads and executes a remote script via pipe' },
  { id: 'R4', severity: 'Medium', title: 'Uses :latest or untagged base image' },
  { id: 'R5', severity: 'Medium', title: 'No HEALTHCHECK in final stage' },
  { id: 'R6', severity: 'Medium', title: 'Exposes SSH port 22' },
  { id: 'R7', severity: 'Low', title: 'Uses ADD instead of COPY for regular files' },
  { id: 'R8', severity: 'Low', title: 'apt-get install without cleanup or --no-install-recommends' },
  { id: 'R9', severity: 'Low', title: 'COPY . . appears before dependency install' },
  { id: 'R10', severity: 'Low', title: 'Full-size base image used in final stage' },
];

const CI_EXAMPLE = `POST /api/ci/check
Headers:
  Content-Type: application/json
  x-api-key: <your CI_API_KEY>

Body:
{
  "dockerfile": "FROM node:20-alpine\\nUSER node",
  "threshold": 85
}`;

export default function DocsPage() {
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(CI_EXAMPLE);
      setCopied(true);
      addToast('Example copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast('Could not copy automatically', 'error');
    }
  }

  return (
    <div className="page">
      <section className="card">
        <h2>Linting rules (R1&ndash;R10)</h2>
        <p className="muted section-lead">
          Each scan starts at <strong>100</strong> points and deducts points based on finding
          severity: High (&minus;20), Medium (&minus;10), Low (&minus;4).
        </p>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Severity</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {RULES_SUMMARY.map((rule) => (
                <tr key={rule.id}>
                  <td>
                    <code className="inline-code">{rule.id}</code>
                  </td>
                  <td>
                    <span className={`mini-chip mini-${rule.severity.toLowerCase()}`}>
                      {rule.severity}
                    </span>
                  </td>
                  <td>{rule.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="field-header">
          <h2>CI Gate Endpoint</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
            {copied ? 'Copied!' : 'Copy example'}
          </button>
        </div>
        <p className="muted section-lead">
          Use this stateless endpoint in GitHub Actions, Jenkins, or any CI runner. It does
          not require MongoDB.
        </p>

        <div className="code-window">
          <pre>
            <code>{CI_EXAMPLE}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}