import { Headset, Laptop } from 'lucide-react';

/** Two-panel layout shared by Login and Register (navy brand panel + white form). */
export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <section className="auth-brand">
          <Headset size={56} strokeWidth={1.6} />
          <h1>HelpDesk</h1>
          <h2>IT Support Ticket<br />Management System</h2>
          <p>Get help. Stay productive.</p>
          <div className="auth-illustration" aria-hidden="true">
            <Laptop size={110} strokeWidth={1.2} />
            <Headset size={80} strokeWidth={1.4} />
          </div>
        </section>
        <section className="auth-form-panel">{children}</section>
      </div>
    </div>
  );
}
