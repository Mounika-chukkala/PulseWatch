import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import { api, errorMessage } from '../api/client';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDuration, formatPct, formatWhen } from '../utils/format';

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useDocumentTitle('Websites');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [summaryResponse, servicesResponse] = await Promise.all([
          api.get('/api/metrics/summary'),
          api.get('/api/services'),
        ]);
        if (!active) return;
        setSummary(summaryResponse.data.data);
        setServices(servicesResponse.data.data);
        setError('');
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <section>
      <div className="page-head">
        <div>
          <p className="eyebrow">Your list</p>
          <h1>Websites being watched</h1>
          <p className="lede">
            PulseWatch visits each address on a timer. A problem is opened only after 3 failures in a
            row, and it closes after 2 successes in a row.
          </p>
        </div>
        <Link className="button" to="/services/new">
          Watch a website
        </Link>
      </div>
      <ErrorBanner message={error} />
      {loading ? <p className="muted">Loading your websites…</p> : null}
      {summary ? (
        <div className="stat-grid summary">
          <article className="stat">
            <span>Websites</span>
            <strong>{summary.totalServices}</strong>
            <small>Being watched</small>
          </article>
          <article className="stat">
            <span>Working</span>
            <strong>{summary.upCount}</strong>
            <small>Up right now</small>
          </article>
          <article className="stat">
            <span>Not working</span>
            <strong>{summary.downCount}</strong>
            <small>Failed in a row</small>
          </article>
          <Link className="stat" to="/incidents">
            <span>Open problems</span>
            <strong>{summary.openIncidents}</strong>
            <small>Still broken</small>
          </Link>
          <article className="stat">
            <span>Worked, 24 hours</span>
            <strong>{formatPct(summary.uptimePct24h)}</strong>
            <small>Successful visits</small>
          </article>
          <article className="stat">
            <span>Time to fix</span>
            <strong>{formatDuration(summary.mttrMs)}</strong>
            <small>Until it recovers</small>
          </article>
        </div>
      ) : null}
      {!loading && services.length === 0 ? (
        <div className="panel empty">
          <h2>Nothing is being watched yet</h2>
          <p>Add a website address. PulseWatch will visit it for you and open a problem only if it keeps failing.</p>
          <Link className="button" to="/services/new">
            Watch your first website
          </Link>
        </div>
      ) : null}
      {services.length > 0 ? (
        <ul className="monitor-list">
          {services.map((service) => (
            <li key={service.id}>
              <Link to={`/services/${service.id}`}>
                <div>
                  <strong>{service.name}</strong>
                  <span className="url">{service.url}</span>
                </div>
                <div className="row-meta">
                  <StatusBadge status={service.isPaused ? 'paused' : service.status} />
                  <span>
                    {service.lastCheckedAt ? `Last visit ${formatWhen(service.lastCheckedAt)}` : 'Waiting for the first visit'}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
