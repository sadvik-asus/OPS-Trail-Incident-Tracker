import { useCallback, useEffect, useState } from 'react';
import { fetchIncident, getApiError } from '../api/incidents.js';

export default function useIncident(id) {
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setIncident(await fetchIncident(id));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { incident, setIncident, loading, error, reload };
}
