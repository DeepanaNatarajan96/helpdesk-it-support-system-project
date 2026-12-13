import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'Nothing here yet', message, action, icon: Icon = Inbox }) {
  return (
    <div className="state-box">
      <div className="state-icon"><Icon size={26} /></div>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}
