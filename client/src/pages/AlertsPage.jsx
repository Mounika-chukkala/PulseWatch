import { Link } from 'react-router-dom';
import { useAlerts } from '../components/Alerts';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { alertName, alertStatus, formatSince, formatWhen } from '../utils/format';

export default function AlertsPage() {
  const alerts = useAlerts();
  useDocumentTitle('Alerts');

  if (!alerts) return null;

  const failing = alerts.items.filter((item) => item.kind === 'down');

  return (
    <section>
      <p className="eyebrow">When a website stays broken</p>
      <h1>Alerts</h1>
      <p className="lede">
        Each card is one website that failed 3 visits in a row. This is the full note: why it failed,
        and what you can open next.
      </p>
      {alerts.permission === 'default' ? (
        <p>
          <button type="button" className="button" onClick={alerts.enablePopups}>
            Turn on notifications
          </button>
        </p>
      ) : null}
      {alerts.permission === 'granted' ? (
        <p className="hint">Popups are on for this computer. Keep this tab open.</p>
      ) : null}
      {alerts.permission === 'denied' ? (
        <p className="hint">Popups are blocked in this browser.</p>
      ) : null}
      {failing.length === 0 ? (
        <div className="panel empty">
          <h2>Nothing is failing</h2>
          <p>An alert appears here after the same website fails 3 visits in a row.</p>
        </div>
      ) : null}
      <div className="alert-cards">
        {failing.map((item) => (
          <article className="panel alert-card" key={item.id}>
            <div className="page-head">
              <div>
                <h2>{alertName(item)}</h2>
                <p className="lede">
                  {alertStatus(item)} since {formatSince(item.since || item.createdAt)}
                </p>
              </div>
            </div>
            <p>
              <strong>Why this alert was raised.</strong> {item.body}
            </p>
            {item.reason && item.reason !== item.body ? (
              <p>
                <strong>What the check found.</strong> {item.reason}
              </p>
            ) : null}
            <p className="hint">Recorded {formatWhen(item.createdAt)}.</p>
            <div className="actions">
              <Link className="button" to={`/services/${item.serviceId}`}>
                Open the website
              </Link>
              <Link className="button ghost" to={`/incidents/${item.incidentId}`}>
                Open the problem
              </Link>
              {item.readAt ? (
                <span className="hint">Marked as seen</span>
              ) : (
                <button type="button" className="button ghost" onClick={() => alerts.markRead(item.id)}>
                  Got it
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
