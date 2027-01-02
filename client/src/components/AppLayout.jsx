import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { getApiError } from '../api/http.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorMessage } from './Feedback.jsx';

const THEME_STORAGE_KEY = 'opstrail-theme';

function getInitialTheme() {
  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, signout } = useAuth();
  const [theme, setTheme] = useState(getInitialTheme);
  const [signoutError, setSignoutError] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const showNavCreate = pathname !== '/' && pathname !== '/incidents';
  const displayName = user?.name || user?.email || '';
  const initialsSource = displayName.includes('@') ? displayName.split('@')[0] : displayName;
  const nameParts = initialsSource.trim().split(/\s+/).filter(Boolean);
  const initials = nameParts.length > 1
    ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
    : (nameParts[0] || '?').slice(0, 2).toUpperCase();
  const joinedDate = user?.createdAt
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(user.createdAt))
    : '';

  useEffect(() => {
    if (!userMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!userMenuRef.current?.contains(event.target)) setUserMenuOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setUserMenuOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  function toggleTheme() {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    setTheme(nextTheme);
  }

  async function handleSignout() {
    setSignoutError('');
    try {
      await signout();
      setUserMenuOpen(false);
      navigate('/signin', { replace: true });
    } catch (error) {
      setSignoutError(getApiError(error));
    }
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <header className="topbar">
        <NavLink className="brand" to="/" aria-label="OpsTrail home">
          <span className="brand-mark">O</span>
          <span>OpsTrail</span>
        </NavLink>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
          {showNavCreate && <NavLink className="nav-create" to="/incidents/new">＋ New incident</NavLink>}
          <button
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            aria-pressed={theme === 'dark'}
            className="theme-toggle"
            onClick={toggleTheme}
            type="button"
          >
            <span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span>
            <span>{theme === 'light' ? 'Dark' : 'Light'} mode</span>
          </button>
          {user?.type === 'guest' ? (
            <div className="demo-mode-controls">
              <span className="demo-mode-badge">Demo mode</span>
              <button className="demo-exit-button" onClick={handleSignout} type="button">
                Exit demo
              </button>
            </div>
          ) : (
          <div className="user-menu" ref={userMenuRef}>
            <button
              aria-controls="user-menu-popup"
              aria-expanded={userMenuOpen}
              aria-label={`Account menu for ${displayName}`}
              aria-haspopup="menu"
              className="user-avatar"
              onClick={() => setUserMenuOpen((open) => !open)}
              type="button"
            >
              {initials}
            </button>
            {userMenuOpen && (
              <div
                aria-label="Account details"
                className="user-menu-popup"
                id="user-menu-popup"
                role="group"
              >
                <div className="user-menu-details">
                  <strong className="user-menu-name">{displayName}</strong>
                  <span className="user-menu-email">{user?.email}</span>
                  <span className="user-menu-role">{user?.role || 'responder'}</span>
                  {joinedDate && <span className="user-menu-joined">Joined {joinedDate}</span>}
                </div>
                {signoutError && <p className="user-menu-error" role="alert">{signoutError}</p>}
                <button
                  className="user-menu-signout"
                  onClick={handleSignout}
                  type="button"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
          )}
        </nav>
      </header>
      <main className="page-container">
        {signoutError && <ErrorMessage>{signoutError}</ErrorMessage>}
        <Outlet />
      </main>
      <footer className="site-footer">OpsTrail <span>·</span> Incident operations</footer>
    </div>
  );
}
