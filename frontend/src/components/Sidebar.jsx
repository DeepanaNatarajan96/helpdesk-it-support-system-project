import { NavLink } from 'react-router-dom';
import {
  BarChart3, Headset, LayoutDashboard, LogOut, PlusSquare, Ticket, User, UserCog, Users, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Navigation items per role. The backend still checks permissions on every request.
const NAV = {
  employee: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/tickets', label: 'My Tickets', icon: Ticket },
    { to: '/tickets/new', label: 'Create Ticket', icon: PlusSquare },
    { to: '/profile', label: 'Profile', icon: User },
  ],
  agent: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/tickets', label: 'Assigned Tickets', icon: Ticket },
    { to: '/reports', label: 'Reports', icon: BarChart3 },
    { to: '/profile', label: 'Profile', icon: User },
  ],
  admin: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/tickets', label: 'All Tickets', icon: Ticket },
    { to: '/assign', label: 'Assign Tickets', icon: UserCog },
    { to: '/users', label: 'Users', icon: Users },
    { to: '/reports', label: 'Reports', icon: BarChart3 },
    { to: '/profile', label: 'Profile', icon: User },
  ],
};

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const items = NAV[user.role] || NAV.employee;

  return (
    <>
      <div className={`sidebar-backdrop ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Headset size={26} />
          <span>HelpDesk</span>
          <button className="icon-btn sidebar-close" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="sidebar-nav">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
          <button className="nav-link" onClick={logout}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </nav>
      </aside>
    </>
  );
}
