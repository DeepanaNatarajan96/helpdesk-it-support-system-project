/** Metric card used on dashboards: icon + label + big number. */
export default function StatCard({ icon: Icon, label, value, tone = 'blue' }) {
  return (
    <div className="card stat-card">
      <div className={`stat-icon tone-${tone}`}><Icon size={22} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </div>
  );
}
