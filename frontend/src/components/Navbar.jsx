import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../services/constants';
import { initials } from '../services/format';

/** Top bar with the mobile menu button and the profile dropdown. */
export default function Navbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  // Close the dropdown when clicking anywhere else.
  useEffect(() => {
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenuClick} aria-label="Open menu"><Menu size={22} /></button>
      <div className="topbar-spacer" />
      <div className="profile-menu" ref={menuRef}>
        <button className="profile-trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="avatar">{initials(user.name)}</span>
          <span className="profile-text">
            <strong>{user.name}</strong>
            <small>{ROLE_LABELS[user.role]}</small>
          </span>
          <ChevronDown size={16} />
        </button>
        {open && (
          <div className="dropdown">
            <div className="dropdown-header">
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
            <Link to="/profile" className="dropdown-item" onClick={() => setOpen(false)}><User size={16} /> Profile</Link>
            <button className="dropdown-item" onClick={logout}><LogOut size={16} /> Logout</button>
          </div>
        )}
      </div>
    </header>
  );
}
