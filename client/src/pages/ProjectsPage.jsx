import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { EmptyProjectsIllustration } from '../components/Icons';

function ProjectsSkeleton() {
  return (
    <div className="project-grid" aria-label="Loading projects">
      {[1, 2, 3].map((item) => (
        <div key={item} className="project-card skeleton-card">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

export default function ProjectsPage() {
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  async function loadProjects() {
    try {
      setLoading(true);
      setError('');
      const data = await api.getProjects();
      setProjects(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function handleCreateProject(e) {
    e.preventDefault();
    setFormError('');

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setFormError('Project name must be between 2 and 60 characters.');
      return;
    }
    if (trimmedDesc.length > 300) {
      setFormError('Description must be at most 300 characters.');
      return;
    }

    try {
      setCreating(true);
      await api.createProject({ name: trimmedName, description: trimmedDesc });
      setName('');
      setDescription('');
      addToast(`Created project "${trimmedName}"`, 'success');
      await loadProjects();
    } catch (err) {
      setFormError(err.message);
      addToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page">
      <section className="card">
        <h2>New project</h2>
        <form className="form" onSubmit={handleCreateProject}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="project-name">Project name</label>
              <input
                id="project-name"
                type="text"
                placeholder="e.g. billing-api"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="project-desc">Description (optional)</label>
              <input
                id="project-desc"
                type="text"
                placeholder="Short note about this service"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={300}
              />
            </div>
          </div>

          {formError && (
            <p className="error-box" role="alert">
              {formError}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Creating...' : 'Create project'}
          </button>
        </form>
      </section>

      <section className="section">
        <h2>Your projects</h2>

        {loading && <ProjectsSkeleton />}
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && projects.length === 0 && (
          <div className="empty-state">
            <EmptyProjectsIllustration />
            <h3>No projects yet</h3>
            <p className="muted">
              Create your first project above to start scanning Dockerfiles and tracking scores.
            </p>
          </div>
        )}

        {!loading && !error && projects.length > 0 && (
          <div className="project-grid">
            {projects.map((project) => (
              <Link
                key={project._id}
                to={`/projects/${project._id}`}
                className="project-card"
              >
                <div className="project-card-top">
                  <h3>{project.name}</h3>
                  <StatusBadge status={project.latestStatus} />
                </div>

                {project.description && (
                  <p className="muted project-desc">{project.description}</p>
                )}

                <div className="project-card-footer">
                  <span className="score-pill">
                    {project.latestScore !== null && project.latestScore !== undefined
                      ? `Score: ${project.latestScore}/100`
                      : 'No scans yet'}
                  </span>
                  <span className="link-text">Open &rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}