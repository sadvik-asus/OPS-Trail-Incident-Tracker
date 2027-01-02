import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addTimelineNote,
  assignIncident,
  deleteIncident,
  getApiError,
  updateIncident,
} from '../api/incidents.js';
import { fetchUsers } from '../api/users.js';
import { ErrorMessage, Loading } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useIncident from '../hooks/useIncident.js';

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

export default function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { incident, setIncident, loading, error, reload } = useIncident(id);
  const [note, setNote] = useState('');
  const [fixNote, setFixNote] = useState('');
  const [actionError, setActionError] = useState('');
  const [users, setUsers] = useState([]);
  const [usersError, setUsersError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.type === 'guest') return undefined;
    let active = true;
    fetchUsers()
      .then((result) => {
        if (active) setUsers(result);
      })
      .catch((requestError) => {
        if (active) setUsersError(getApiError(requestError));
      });
    return () => {
      active = false;
    };
  }, [user?.type]);

  async function changeStatus(status) {
    setSaving(true);
    setActionError('');
    try {
      const updated = await updateIncident(id, {
        status,
        ...(status === 'Resolved' ? { fixNote } : {}),
      });
      setIncident(updated);
      setFixNote('');
    } catch (requestError) {
      setActionError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function addNote(event) {
    event.preventDefault();
    const text = note.trim();
    if (!text) return;
    setSaving(true);
    setActionError('');
    try {
      setIncident(await addTimelineNote(id, text));
      setNote('');
    } catch (requestError) {
      setActionError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function changeAssignee(event) {
    setSaving(true);
    setActionError('');
    try {
      const assignedTo = event.target.value || null;
      setIncident(await assignIncident(id, assignedTo));
    } catch (requestError) {
      setActionError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this incident? This cannot be undone.')) return;
    setSaving(true);
    try {
      await deleteIncident(id);
      navigate('/incidents');
    } catch (requestError) {
      setActionError(getApiError(requestError));
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Loading incident…" />;
  if (error) return <ErrorMessage onRetry={reload}>{error}</ErrorMessage>;
  if (!incident) return <ErrorMessage>Incident not found.</ErrorMessage>;

  const nextStatuses = {
    Open: ['Investigating'],
    Investigating: ['Resolved'],
    Resolved: ['Investigating'],
  }[incident.status] || [];
  const assignedToId = typeof incident.assignedTo === 'object'
    ? incident.assignedTo?._id
    : incident.assignedTo || '';

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Incident detail</div>
          <h1>{incident.title}</h1>
          <div className="detail-meta">
            <span>{incident.service}</span>
            <span className={`severity-badge severity-${incident.severity.toLowerCase()}`}>{incident.severity}</span>
            <span className={`status-badge status-${incident.status.toLowerCase()}`}>{incident.status}</span>
            <span>Created {formatDate(incident.createdAt)}</span>
          </div>
        </div>
        <Link className="button button-secondary" to="/incidents">← All incidents</Link>
      </div>

      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
      {usersError && <ErrorMessage>{usersError}</ErrorMessage>}
      <section className="panel detail-panel">
        <h2>Description</h2>
        <p className="detail-description">{incident.description}</p>
        {incident.fixNote && (
          <>
            <h2>Resolution note</h2>
            <p className="detail-description">{incident.fixNote}</p>
          </>
        )}
        {incident.resolvedAt && <p className="timeline-date">Resolved {formatDate(incident.resolvedAt)}</p>}
        <div className="detail-actions">
          {nextStatuses.map((status) => (
            <button
              className="button button-primary"
              disabled={saving || (status === 'Resolved' && !fixNote.trim())}
              key={status}
              onClick={() => changeStatus(status)}
              type="button"
            >
              Mark {status}
            </button>
          ))}
          {user?.role === 'admin' && (
            <button className="button button-danger" disabled={saving} onClick={remove} type="button">
              Delete incident
            </button>
          )}
        </div>
        {nextStatuses.includes('Resolved') && (
          <label className="resolution-field">
            Fix note required to resolve
            <input
              onChange={(event) => setFixNote(event.target.value)}
              placeholder="Describe the fix"
              value={fixNote}
            />
          </label>
        )}
        {user?.type !== 'guest' && (
          <label className="assignment-field">
            Assigned to
            <select
              aria-label="Assign incident to a user"
              disabled={saving || Boolean(usersError)}
              onChange={changeAssignee}
              value={assignedToId}
            >
              <option value="">Unassigned</option>
              {users.map((registeredUser) => (
                <option key={registeredUser.id} value={registeredUser.id}>{registeredUser.name}</option>
              ))}
            </select>
          </label>
        )}
      </section>

      <section className="panel detail-panel">
        <h2>Timeline</h2>
        <div className="timeline">
          {[...(incident.timeline || [])].reverse().map((entry, index) => (
            <div className="timeline-entry" key={`${entry._id || entry.at}-${index}`}>
              <p className="timeline-note">{entry.note}</p>
              <time className="timeline-date" dateTime={entry.at}>{formatDate(entry.at)}</time>
            </div>
          ))}
        </div>
        <form className="note-form" onSubmit={addNote}>
          <input
            aria-label="Timeline note"
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add an update to the timeline…"
            value={note}
          />
          <button className="button button-primary" disabled={saving || !note.trim()} type="submit">Add note</button>
        </form>
      </section>
    </>
  );
}
