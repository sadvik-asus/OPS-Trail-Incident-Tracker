import { NavLink, Outlet } from 'react-router-dom';

export default function AppLayout() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="brand" to="/" aria-label="OpsTrail home">
          <span className="brand-mark">O</span>
          <span>OpsTrail</span>
        </NavLink>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
          <NavLink className="nav-create" to="/incidents/new">＋ New incident</NavLink>
        </nav>
      </header>
      <main className="page-container">
        <Outlet />
      </main>
      <footer className="site-footer">OpsTrail <span>·</span> Incident operations</footer>
    </div>
  );
}
