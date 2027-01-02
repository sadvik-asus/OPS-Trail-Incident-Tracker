import { useState } from 'react';
import { Link } from 'react-router-dom';
import IncidentCard from '../components/IncidentCard.jsx';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { exportIncidents, getApiError } from '../api/incidents.js';
import useIncidents from '../hooks/useIncidents.js';

export default function IncidentList() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const filters = {
    search,
    status,
    severity,
    ...(user?.type !== 'guest' && assignedToMe ? { assignedToMe: true } : {}),
  };
  const { incidents, pagination, loading, error, reload } = useIncidents({
    ...filters,
    page,
    limit: 10,
  });

  async function downloadCsv() {
    setExporting(true);
    setExportError('');
    try {
      const response = await exportIncidents(filters);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'incidents.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (requestError) {
      setExportError(getApiError(requestError));
    } finally {
      setExporting(false);
    }
  }

  function updateFilter(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
    };
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Incident management</div>
          <h1>Incidents</h1>
          <p>Search and track operational issues across your services.</p>
        </div>
        <Link className="button button-primary" to="/incidents/new">＋ New incident</Link>
      </div>

      <div className="filter-bar panel">
        <input
          aria-label="Search incidents"
          onChange={updateFilter(setSearch)}
          placeholder="Search title or service"
          type="search"
          value={search}
        />
        <select aria-label="Filter by status" onChange={updateFilter(setStatus)} value={status}>
          <option value="">All statuses</option>
          {['Open', 'Investigating', 'Resolved'].map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="Filter by severity" onChange={updateFilter(setSeverity)} value={severity}>
          <option value="">All severities</option>
          {['Critical', 'High', 'Medium', 'Low'].map((value) => <option key={value}>{value}</option>)}
        </select>
        {user?.type !== 'guest' && (
          <label className="assigned-filter">
            <input
              checked={assignedToMe}
              onChange={(event) => {
                setAssignedToMe(event.target.checked);
                setPage(1);
              }}
              type="checkbox"
            />
            Assigned to me
          </label>
        )}
        <button
          className="button button-secondary"
          disabled={exporting}
          onClick={downloadCsv}
          type="button"
        >
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {exportError && <ErrorMessage>{exportError}</ErrorMessage>}
      {error && <ErrorMessage onRetry={reload}>{error}</ErrorMessage>}
      {loading ? <Loading label="Loading incidents…" /> : incidents.length === 0 ? (
        <EmptyState
          action={<Link className="button button-primary" to="/incidents/new">Create incident</Link>}
          title="No incidents found"
        >
          Try adjusting your filters, or create a new incident to get started.
        </EmptyState>
      ) : (
        <>
          <div className="incident-list">
            {incidents.map((incident) => <IncidentCard incident={incident} key={incident._id} />)}
          </div>
          {pagination?.pages > 1 && (
            <div className="pagination">
              <button
                className="button button-secondary button-small"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
                type="button"
              >
                Previous
              </button>
              <span>Page {pagination.page} of {pagination.pages} · {pagination.total} incidents</span>
              <button
                className="button button-secondary button-small"
                disabled={page >= pagination.pages || loading}
                onClick={() => setPage((current) => current + 1)}
                type="button"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
