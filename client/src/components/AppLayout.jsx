import { useState } from 'react';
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
  const { signout } = useAuth();
  const [theme, setTheme] = useState(getInitialTheme);
  const [signoutError, setSignoutError] = useState('');
  const showNavCreate = pathname !== '/' && pathname !== '/incidents';

  function toggleTheme() {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    setTheme(nextTheme);
  }

  async function handleSignout() {
    setSignoutError('');
    try {
      await signout();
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
          <button className="button button-secondary button-small" onClick={handleSignout} type="button">
            Sign out
          </button>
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
