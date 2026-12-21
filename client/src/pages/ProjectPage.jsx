import { useEffect, useState } from 'react';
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
import StatusBadge from '../components/StatusBadge';

// Deliberately risky Dockerfile so reviewers can test all major rules in one click
const SAMPLE_DOCKERFILE = [
  'FROM node:20',
  'ENV API_KEY=hardcoded-demo-secret-123',
  'WORKDIR /app',
  'COPY . .',
  'RUN npm install',
  'RUN curl -fsSL https://example.com/setup.sh | sh',
  'EXPOSE 22',
  'CMD ["node", "server.js"]',
].join('\n');

export default function ProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();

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
      setScanError('Please paste a Dockerfile or click "Use sample".');
      return;
    }

    try {
      setScanning(true);
      const report = await api.runScan(id, dockerfile);
      // Go straight to the new scan result page
      navigate(`/scans/${report._id}`);
    } catch (err) {
      setScanError(err.message);
    } finally {
      setScanning(false);
    }
  }

  // API returns newest first; reverse a copy for oldest-to-newest chart trend
  const chartData = [...scans].reverse().map((scan, index) => ({
    label: `#${index + 1}`,
    date: new Date(scan.createdAt).toLocaleDateString(),
    score: scan.score,
  }));

  if (loading) return <p className="muted">Loading project...</p>;
  if (error) return <p className="error-box">{error}</p>;
  if (!project) return <p className="empty-box">Project not found.</p>;

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/">&larr; Back to projects</Link>
      </div>

      <section className="card">
        <h2>{project.name}</h2>
        {project.description && <p className="muted">{project.description}</p>}

        <form className="form" onSubmit={handleScan}>
          <div className="field-header">
            <label htmlFor="dockerfile-input">Dockerfile content</label>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setDockerfile(SAMPLE_DOCKERFILE);
                setScanError('');
              }}
            >
              Use sample
            </button>
          </div>

          <textarea
            id="dockerfile-input"
            className="code-input"
            rows={12}
            placeholder="Paste your Dockerfile here..."
            value={dockerfile}
            onChange={(e) => setDockerfile(e.target.value)}
            maxLength={20000}
          />

          {scanError && <p className="error-box">{scanError}</p>}

          <button type="submit" className="btn btn-primary" disabled={scanning}>
            {scanning ? 'Scanning...' : 'Scan Dockerfile'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Score over time</h2>
        {chartData.length === 0 ? (
          <p className="empty-box">Run a scan above to see your score history chart.</p>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" />
                <YAxis domain={[0, 100]} />
                <Tooltip
                  formatter={(value) => [`${value}/100`, 'Score']}
                  labelFormatter={(label, payload) =>
                    payload && payload[0] ? `${label} (${payload[0].payload.date})` : label
                  }
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={{ r: 4 }}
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
                  <th></th>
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