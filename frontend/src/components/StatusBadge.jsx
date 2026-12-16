const VARIANT_MAP = {
  'On-time': 'success',
  Confirmed: 'success',
  Paid: 'success',
  Approved: 'success',
  Delayed: 'warning',
  Pending: 'warning',
  Cancelled: 'danger',
  Rejected: 'danger',
  Failed: 'danger',
};

export default function StatusBadge({ value }) {
  const variant = VARIANT_MAP[value] || 'info';
  return <span className={`status-pill status-pill--${variant}`}>{value}</span>;
}
