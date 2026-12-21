import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { BookIcon, FolderIcon, LogoMark, MenuIcon, MoonIcon, SunIcon } from './Icons';

function getPageTitle(pathname) {
  if (pathname.startsWith('/app/docs')) return 'Documentation';
  if (pathname.startsWith('/projects/')) return 'Project Scanner';
  if (pathname.startsWith('/scans/')) return 'Scan Report';
  return 'Projects';
}

export default function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const pageTitle = getPageTitle(location.pathname);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <Link to="/" className="sidebar-brand" onClick={() => setSidebarOpen(false)}>
          <LogoMark size={26} />
          <span>ShipCheck</span>
        </Link>

        <nav className="sidebar-nav" aria-label="Dashboard navigation">
          <NavLink
            to="/app"
            end
            className={({ isActive }) =>
              `sidebar-link ${
                isActive || location.pathname.startsWith('/projects/') || location.pathname.startsWith('/scans/')
                  ? 'active'
                  : ''
              }`
            }
            onClick={() => setSidebarOpen(false)}
          >
            <FolderIcon />
            <span>Projects</span>
          </NavLink>

          <NavLink
            to="/app/docs"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <BookIcon />
            <span>Docs</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          {user && <p className="sidebar-user muted small">{user.email}</p>}
          <button type="button" className="btn btn-secondary btn-sm btn-full" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              <MenuIcon />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <button type="button" className="btn btn-ghost btn-sm hide-xs" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}