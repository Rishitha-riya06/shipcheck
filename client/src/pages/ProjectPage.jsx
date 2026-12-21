import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { EmptyScansIllustration } from '../components/Icons';

const BAD_SAMPLE_DOCKERFILE = [
  'FROM node:20',
  'ENV API_KEY=hardcoded-demo-secret-123',
  'WORKDIR /app',
  'COPY . .',
  'RUN npm install',
  'RUN curl -fsSL https://example.com/setup.sh | sh',
  'EXPOSE 22',
  'CMD ["node", "server.js"]',
].join('\n');

const GOOD_SAMPLE_DOCKERFILE = [
  'FROM node:20.18-alpine AS builder',
  'WORKDIR /app',
  'COPY package*.json ./',
  'RUN npm ci',
  'COPY . .',
  '',
  'FROM node:20.18-alpine',
  'WORKDIR /app',
  'ENV NODE_ENV=production',
  'COPY --from=builder /app /app',
  'USER node',
  'EXPOSE 3000',
  'HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1',
  'CMD ["node", "server.js"]',
].join('\n');

function ProjectSkeleton() {
  return (
    <div className="page" aria-label="Loading project">
      <div className="card skeleton-card">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-block" />
      </div>
      <div className="card skeleton-card">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  );
}

export default function ProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const gutterRef = useRef(null);

  const [project, setProject] = useState(null);
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dockerfile, setDockerfile] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      setError('');
      const [projData, scanData] = await Promise.all([
        api.getProject(id),
        api.getProjectScans(id),
      ]);
      setProject(projData);
      setScans(scanData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [id]);

  async function handleScan(e) {
    e.preventDefault();
    setScanError('');

    if (!dockerfile.trim()) {
      setScanError('Please paste a Dockerfile or click one of the sample buttons.');
      return;
    }

    try {
      setScanning(true);
      const report = await api.runScan(id, dockerfile);
      addToast(`Scan complete: ${report.score}/100`, 'success');
      navigate(`/scans/${report._id}`);
    } catch (err) {
      setScanError(err.message);
      addToast(err.message, 'error');
    } finally {
      setScanning(false);
    }
  }

  function handleEditorScroll(e) {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.target.scrollTop;
    }
  }

  const lineCount = Math.max(12, dockerfile.split('\n').length);

  const chartData = [...scans].reverse().map((scan, index) => ({
    label: `#${index + 1}`,
    date: new Date(scan.createdAt).toLocaleDateString(),
    score: scan.score,
  }));

  if (loading) return <ProjectSkeleton />;
  if (error) {
    return (
      <div className="error-box" role="alert">
        {error}
      </div>
    );
  }
  if (!project) return <div className="empty-box">Project not found.</div>;

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/app">&larr; Back to projects</Link>
      </div>

      <section className="card">
        <h2>{project.name}</h2>
        {project.description && <p className="muted section-lead">{project.description}</p>}

        <form className="form" onSubmit={handleScan}>
          <div className="field-header">
            <label htmlFor="dockerfile-input">Dockerfile content</label>
            <div className="btn-group">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDockerfile(BAD_SAMPLE_DOCKERFILE);
                  setScanError('');
                }}
              >
                Use bad sample
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDockerfile(GOOD_SAMPLE_DOCKERFILE);
                  setScanError('');
                }}
              >
                Use good sample
              </button>
            </div>
          </div>

          <div className="editor-shell">
            <div className="line-gutter" ref={gutterRef} aria-hidden="true">
              {Array.from({ length: lineCount }, (_, idx) => (
                <div key={idx + 1}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              id="dockerfile-input"
              className="code-input editor-textarea"
              rows={12}
              wrap="off"
              spellCheck={false}
              placeholder="Paste your Dockerfile here..."
              value={dockerfile}
              onChange={(e) => setDockerfile(e.target.value)}
              onScroll={handleEditorScroll}
              maxLength={20000}
            />
          </div>

          {scanError && (
            <p className="error-box" role="alert">
              {scanError}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={scanning}>
            {scanning ? 'Scanning...' : 'Scan Dockerfile'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Score over time</h2>
        {chartData.length < 2 ? (
          <div className="empty-state compact">
            <EmptyScansIllustration />
            <p className="muted">
              {chartData.length === 0
                ? 'Run at least two scans to see how your Dockerfile score improves over time.'
                : 'You have 1 scan so far. Run one more scan to plot your score trend over time.'}
            </p>
          </div>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" stroke="var(--text-muted)" />
                <YAxis domain={[0, 100]} stroke="var(--text-muted)" />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '8px',
                    color: 'var(--text)',
                  }}
                  formatter={(value) => [`${value}/100`, 'Score']}
                  labelFormatter={(label, payload) =>
                    payload && payload[0] ? `${label} (${payload[0].payload.date})` : label
                  }
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--accent)' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Scan history</h2>
        {scans.length === 0 ? (
          <p className="empty-box">No scans yet for this project.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Status</th>
                  <th>Findings</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {scans.map((scan) => (
                  <tr key={scan._id}>
                    <td>{new Date(scan.createdAt).toLocaleString()}</td>
                    <td>
                      <strong>{scan.score}/100</strong>
                    </td>
                    <td>
                      <StatusBadge status={scan.status} />
                    </td>
                    <td>{scan.findings ? scan.findings.length : 0}</td>
                    <td>
                      <Link to={`/scans/${scan._id}`} className="link-text">
                        View report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}