import { Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import AppShell from './components/AppShell';
import ProtectedRoute from './components/ProtectedRoute';
import ProjectsPage from './pages/ProjectsPage';
import ProjectPage from './pages/ProjectPage';
import ScanResultPage from './pages/ScanResultPage';
import DocsPage from './pages/DocsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/app" element={<ProjectsPage />} />
        <Route path="/app/docs" element={<DocsPage />} />
        <Route path="/projects/:id" element={<ProjectPage />} />
        <Route path="/scans/:id" element={<ScanResultPage />} />
      </Route>
    </Routes>
  );
}
