import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import IncidentForm from '../components/IncidentForm.jsx';
import { ErrorMessage } from '../components/Feedback.jsx';
import { createIncident, getApiError } from '../api/incidents.js';

export default function NewIncident() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(values) {
    setSubmitting(true);
    setError('');
    try {
      const incident = await createIncident(values);
      navigate(`/incidents/${incident._id}`);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Incident management</div>
          <h1>Report an incident</h1>
          <p>Capture the impact and context so the team can respond.</p>
        </div>
        <Link className="button button-secondary" to="/incidents">Cancel</Link>
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="panel">
        <IncidentForm onSubmit={submit} submitting={submitting} />
      </div>
    </>
  );
}
