import { useEffect, useState } from 'react';
import { fetchIncidentStats, getApiError } from '../api/incidents.js';

export default function useIncidentStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchIncidentStats()
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { stats, loading, error };
}
