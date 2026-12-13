import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Loader from './components/Loader';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import MyTickets from './pages/MyTickets';
import CreateTicket from './pages/CreateTicket';
import TicketDetails from './pages/TicketDetails';
import AssignTickets from './pages/AssignTickets';
import Users from './pages/Users';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

/** Employees get the personal dashboard; agents/admins get the support dashboard. */
function HomeDashboard() {
  const { user } = useAuth();
  return user.role === 'employee' ? <Dashboard /> : <AdminDashboard />;
}

/** Login/Register are only for signed-out visitors. */
function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader fullPage />;
  return user ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />

      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<HomeDashboard />} />
        <Route path="tickets" element={<MyTickets />} />
        <Route path="tickets/new" element={<CreateTicket />} />
        <Route path="tickets/:id" element={<TicketDetails />} />
        <Route path="profile" element={<Profile />} />
        <Route path="reports" element={<ProtectedRoute roles={['admin', 'agent']}><Reports /></ProtectedRoute>} />
        <Route path="assign" element={<ProtectedRoute roles={['admin']}><AssignTickets /></ProtectedRoute>} />
        <Route path="users" element={<ProtectedRoute roles={['admin']}><Users /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
