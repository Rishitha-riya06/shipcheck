export default function StatusBadge({ status }) {
  if (!status) {
    return <span className="badge badge-none">Not scanned</span>;
  }

  // Pick a color class based on the backend status string
  let variant = 'badge-none';
  if (status === 'Ready') variant = 'badge-ready';
  else if (status === 'Needs work') variant = 'badge-needs-work';
  else if (status === 'Fix before shipping') variant = 'badge-fix';

  return <span className={`badge ${variant}`}>{status}</span>;
}