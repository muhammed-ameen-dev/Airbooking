export default function AlertBanner({ type = 'info', message }) {
  if (!message) return null;
  return (
    <div className={`alert alert--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {message}
    </div>
  );
}
