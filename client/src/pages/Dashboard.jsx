import { Link } from 'react-router-dom';
import IncidentCard from '../components/IncidentCard.jsx';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback.jsx';
import useIncidents from '../hooks/useIncidents.js';
import useIncidentStats from '../hooks/useIncidentStats.js';

function durationLabel(seconds = 0) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return remainingSeconds ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

export default function Dashboard() {
  const { stats, loading: statsLoading, error: statsError } = useIncidentStats();
  const { incidents, loading: incidentsLoading, error: incidentsError, reload } = useIncidents({ limit: 5 });

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Operations overview</div>
          <h1>Stay ahead of incidents.</h1>
          <p>A clear view of service health and the work in progress.</p>
        </div>
        <Link className="button button-primary" to="/incidents/new">＋ New incident</Link>
      </div>

      {statsError && <ErrorMessage>{statsError}</ErrorMessage>}
      {statsLoading ? <Loading label="Loading dashboard…" /> : stats && (
        <>
          <section className="stats-grid" aria-label="Incident statistics">
            <article className="stat-card stat-card-active">
              <span className="stat-label">Active incidents</span>
              <strong>{Object.values(stats.bySeverity || {}).reduce((sum, count) => sum + count, 0)}</strong>
              <span className="stat-caption">Open or investigating</span>
            </article>
            <article className="stat-card stat-card-created">
              <span className="stat-label">Total created</span>
              <strong>{stats.totalCreated}</strong>
              <span className="stat-caption">All recorded incidents</span>
            </article>
            <article className="stat-card stat-card-resolved">
              <span className="stat-label">Resolved</span>
              <strong>{stats.totalResolved}</strong>
              <span className="stat-caption">Incidents resolved</span>
            </article>
            <article className="stat-card stat-card-time">
              <span className="stat-label">Avg. resolution</span>
              <strong>{durationLabel(stats.avgResolutionTime)}</strong>
              <span className="stat-caption">For resolved incidents</span>
            </article>
          </section>
          <section className="severity-section" aria-labelledby="severity-heading">
            <div className="section-heading">
              <div>
                <div className="eyebrow">Current workload</div>
                <h2 id="severity-heading">Open by severity</h2>
              </div>
              <span className="section-note">Open and investigating</span>
            </div>
            <div className="severity-grid">
              {['Low', 'Medium', 'High', 'Critical'].map((severity) => (
                <article className={`severity-card severity-card-${severity.toLowerCase()}`} key={severity}>
                  <span className={`severity-badge severity-${severity.toLowerCase()}`}>{severity}</span>
                  <strong>{stats.bySeverity?.[severity] ?? 0}</strong>
                  <span className="stat-caption">active incidents</span>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">Latest activity</div>
            <h2>Recent incidents</h2>
          </div>
          <Link className="text-link" to="/incidents">View all →</Link>
        </div>
        {incidentsError && <ErrorMessage onRetry={reload}>{incidentsError}</ErrorMessage>}
        {incidentsLoading ? <Loading label="Loading recent incidents…" /> : incidents.length ? (
          <div className="incident-list">
            {incidents.map((incident) => <IncidentCard incident={incident} key={incident._id} />)}
          </div>
        ) : (
          <EmptyState
            action={<Link className="button button-primary" to="/incidents/new">Create incident</Link>}
            title="All clear for now"
          >
            New incidents will appear here as your team reports them.
          </EmptyState>
        )}
      </section>
    </>
  );
}
