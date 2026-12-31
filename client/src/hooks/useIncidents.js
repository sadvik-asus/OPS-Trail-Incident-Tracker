import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchIncidents, getApiError } from '../api/incidents.js';

export default function useIncidents(filters = {}) {
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);
  const stableFilters = useMemo(() => JSON.parse(filterKey), [filterKey]);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchIncidents(stableFilters);
      setIncidents(result.incidents);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [stableFilters]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { incidents, pagination, loading, error, reload };
}
