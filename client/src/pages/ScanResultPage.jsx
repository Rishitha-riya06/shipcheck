import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

const SEVERITY_ORDER = ['High', 'Medium', 'Low'];

export default function ScanResultPage() {
  const { id } = useParams();
  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  if (loading) return <p className="muted">Loading scan report...</p>;
  if (error) return <p className="error-box">{error}</p>;
  if (!scan) return <p className="empty-box">Scan not found.</p>;

  const findings = scan.findings || [];

  // Group findings into High, Medium, and Low buckets
  const grouped = {
    High: findings.filter((f) => f.severity === 'High'),
    Medium: findings.filter((f) => f.severity === 'Medium'),
    Low: findings.filter((f) => f.severity === 'Low'),
  };

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to={`/projects/${scan.project}`}>&larr; Back to project</Link>
      </div>

      <section className="card score-hero">
        <div>
          <p className="muted small">ShipCheck Readiness Score</p>
          <div className="big-score">
            {scan.score}
            <span>/100</span>
          </div>
          <p className="muted small">
            Scanned on {new Date(scan.createdAt).toLocaleString()}
          </p>
        </div>
        <StatusBadge status={scan.status} />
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
            <section key={severity} className="section">
              <h2 className={`severity-heading severity-${severity.toLowerCase()}`}>
                {severity} severity ({items.length})
              </h2>

              <div className="findings-list">
                {items.map((finding, idx) => (
                  <article key={`${finding.ruleId}-${finding.line}-${idx}`} className="card finding-card">
                    <div className="finding-top">
                      <h3>
                        {finding.ruleId}: {finding.title}
                      </h3>
                      <span className="line-tag">Line {finding.line}</span>
                    </div>
                    <p>{finding.explanation}</p>
                    <p className="fix-box">
                      <strong>Fix:</strong> {finding.fix}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}