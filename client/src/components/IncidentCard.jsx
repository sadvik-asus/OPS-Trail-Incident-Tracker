import { Link } from 'react-router-dom';

export default function IncidentCard({ incident }) {
  return (
    <Link className="incident-card" to={`/incidents/${incident._id}`}>
      <div className="incident-card-main">
        <div className="incident-card-title">{incident.title}</div>
        <div className="incident-card-service">{incident.service}</div>
      </div>
      <span className={`severity-badge severity-${incident.severity.toLowerCase()}`}>
        {incident.severity}
      </span>
      <span className={`status-badge status-${incident.status.toLowerCase()}`}>
        {incident.status}
      </span>
      <time className="incident-card-date" dateTime={incident.createdAt}>
        {new Date(incident.createdAt).toLocaleDateString()}
      </time>
      <span className="card-arrow" aria-hidden="true">→</span>
    </Link>
  );
}
