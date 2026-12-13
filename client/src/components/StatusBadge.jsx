const LABELS = {
  up: { label: 'Working', hint: 'The last checks succeeded.' },
  down: { label: 'Not working', hint: 'It failed several checks in a row.' },
  unknown: { label: 'Not checked yet', hint: 'PulseWatch has not finished the first visit.' },
  paused: { label: 'Paused', hint: 'New checks are stopped. An open problem stays open.' },
};

export default function StatusBadge({ status, label }) {
  const key = LABELS[status] ? status : 'unknown';
  const item = LABELS[key];
  return (
    <span className={`badge badge-${key}`} role="status" title={item.hint}>
      {label || item.label}
    </span>
  );
}
