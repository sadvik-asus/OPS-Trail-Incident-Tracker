import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import IncidentList from './pages/IncidentList.jsx';
import NewIncident from './pages/NewIncident.jsx';
import IncidentDetail from './pages/IncidentDetail.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/incidents" element={<IncidentList />} />
      <Route path="/incidents/new" element={<NewIncident />} />
      <Route path="/incidents/:id" element={<IncidentDetail />} />
    </Routes>
  );
}
