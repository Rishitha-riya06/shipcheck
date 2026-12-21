import { Link, Route, Routes } from 'react-router-dom';
import ProjectsPage from './pages/ProjectsPage';
import ProjectPage from './pages/ProjectPage';
import ScanResultPage from './pages/ScanResultPage';

export default function App() {
  return (
    <div className="app-shell">
      <header className="header">
        <div className="header-inner">
          <Link to="/" className="brand">
            ShipCheck
          </Link>
          <span className="tagline">Dockerfile Readiness Checker</span>
        </div>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route path="/scans/:id" element={<ScanResultPage />} />
        </Routes>
      </main>
    </div>
  );
}