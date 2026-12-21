import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

const SEVERITY_ORDER = ['High', 'Medium', 'Low'];

function getScoreColor(status) {
  if (status === 'Ready') return 'var(--ok)';
  if (status === 'Needs work') return 'var(--warn)';
  return 'var(--danger)';
}

function ScanSkeleton() {
  return (
    <div className="page" aria-label="Loading scan report">
      <div className="card skeleton-card">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line short" />
      </div>
      <div className="card skeleton-card">
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line" />
      </div>
    </div>
  );
}

export default function ScanResultPage() {
  const { id } = useParams();
  const { addToast } = useToast();
  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    async function loadScan() {
      try {
        setLoading(true);
        setError('');
        const data = await api.getScan(id);
        setScan(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadScan();
  }, [id]);

  function scrollToSeverity(severity) {
    const section = document.getElementById(`severity-${severity.toLowerCase()}`);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function handleCopyFix(fixText, key) {
    try {
      await navigator.clipboard.writeText(fixText);
      setCopiedKey(key);
      addToast('Fix copied to clipboard', 'success');
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = fixText;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setCopiedKey(key);
      addToast('Fix copied to clipboard', 'success');
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    }
  }

  if (loading) return <ScanSkeleton />;
  if (error) {
    return (
      <div className="error-box" role="alert">
        {error}
      </div>
    );
  }
  if (!scan) return <div className="empty-box">Scan not found.</div>;

  const findings = scan.findings || [];

  const grouped = {
    High: findings.filter((f) => f.severity === 'High'),
    Medium: findings.filter((f) => f.severity === 'Medium'),
    Low: findings.filter((f) => f.severity === 'Low'),
  };

  const scoreValue = Math.max(0, Math.min(100, Number(scan.score) || 0));
  const scoreColor = getScoreColor(scan.status);

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to={`/projects/${scan.project}`}>&larr; Back to project</Link>
      </div>

      <section className="card score-hero">
        <div className="score-hero-left">
          <div
            className="score-ring"
            style={{
              background: `conic-gradient(${scoreColor} ${scoreValue * 3.6}deg, var(--ring-track) 0deg)`,
            }}
            role="img"
            aria-label={`Readiness score ${scoreValue} out of 100`}
          >
            <div className="score-ring-inner">
              <span className="score-ring-value">{scoreValue}</span>
              <span className="score-ring-max">/100</span>
            </div>
          </div>

          <div className="score-meta">
            <p className="muted small">ShipCheck Readiness Score</p>
            <StatusBadge status={scan.status} />
            <p className="muted small">
              Scanned on {new Date(scan.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="chip-row" aria-label="Jump to findings by severity">
          {SEVERITY_ORDER.map((severity) => {
            const count = grouped[severity].length;
            return (
              <button
                key={severity}
                type="button"
                className={`chip chip-${severity.toLowerCase()}`}
                disabled={count === 0}
                onClick={() => scrollToSeverity(severity)}
              >
                <span>{severity}</span>
                <span className="chip-count">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {findings.length === 0 ? (
        <section className="card success-box">
          <h2>All checks passed!</h2>
          <p>No security or best-practice issues were found in this Dockerfile.</p>
        </section>
      ) : (
        SEVERITY_ORDER.map((severity) => {
          const items = grouped[severity];
          if (items.length === 0) return null;

          return (
            <section
              key={severity}
              id={`severity-${severity.toLowerCase()}`}
              className="section scroll-target"
            >
              <h2 className={`severity-heading severity-${severity.toLowerCase()}`}>
                {severity} severity ({items.length})
              </h2>

              <div className="findings-list">
                {items.map((finding, idx) => {
                  const key = `${finding.ruleId}-${finding.line}-${idx}`;
                  const isCopied = copiedKey === key;

                  return (
                    <article key={key} className="card finding-card">
                      <div className="finding-top">
                        <h3>
                          {finding.ruleId}: {finding.title}
                        </h3>
                        <span className="line-tag">Line {finding.line}</span>
                      </div>

                      <p className="finding-explanation">{finding.explanation}</p>

                      <div className="fix-box">
                        <div className="fix-text">
                          <strong>Fix:</strong> {finding.fix}
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm btn-copy"
                          onClick={() => handleCopyFix(finding.fix, key)}
                          aria-label={`Copy fix for ${finding.ruleId}`}
                        >
                          {isCopied ? 'Copied!' : 'Copy fix'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}