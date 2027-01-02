import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import IncidentList from './pages/IncidentList.jsx';
import NewIncident from './pages/NewIncident.jsx';
import IncidentDetail from './pages/IncidentDetail.jsx';
import Signin from './pages/Signin.jsx';
import Signup from './pages/Signup.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import './components/components.css';

export default function App() {
  return (
    <Routes>
      <Route path="/signin" element={<Signin />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="incidents" element={<IncidentList />} />
          <Route path="incidents/new" element={<NewIncident />} />
          <Route path="incidents/:id" element={<IncidentDetail />} />
          <Route path="*" element={<main className="empty-state"><h1>Page not found</h1><p>This OpsTrail page does not exist.</p></main>} />
        </Route>
      </Route>
    </Routes>
  );
}
