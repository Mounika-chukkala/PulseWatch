import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import { api, errorMessage } from '../api/client';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDuration, formatWhen } from '../utils/format';

export default function IncidentsPage() {
  const [status, setStatus] = useState('');
  const [incidents, setIncidents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useDocumentTitle('Problems');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await api.get('/api/incidents', {
          params: status ? { status } : {},
        });
        if (!active) return;
        setIncidents(response.data.data);
        setError('');
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    setLoading(true);
    load();
    return () => {
      active = false;
    };
  }, [status]);

  return (
    <section>
      <div className="page-head">
        <div>
          <p className="eyebrow">When something stays broken</p>
          <h1>Problems</h1>
          <p className="lede">
            A problem opens after 3 failed visits in a row and closes after 2 successful visits.
            Open one to add a note about what you did.
          </p>
        </div>
        <label className="inline-field">
          Show
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All problems</option>
            <option value="open">Still broken</option>
            <option value="resolved">Already fixed</option>
          </select>
        </label>
      </div>
      <ErrorBanner message={error} />
      {loading ? <p className="muted">Loading incidents…</p> : null}
      {!loading && incidents.length === 0 ? (
        <div className="panel empty">
          <h2>No problems yet</h2>
          <p>That is normal. One failed visit is ignored. A problem appears only after the same website fails 3 times in a row.</p>
        </div>
      ) : null}
      <ul className="monitor-list">
        {incidents.map((incident) => (
          <li key={incident.id}>
            <Link to={`/incidents/${incident.id}`}>
              <div>
                <strong>{incident.service?.name || 'Monitor'}</strong>
                <span className="url">{incident.reason}</span>
              </div>
              <div className="row-meta">
                <StatusBadge
                  status={incident.status === 'open' ? 'down' : 'up'}
                  label={incident.status === 'open' ? 'Still broken' : 'Fixed'}
                />
                <span>
                  {incident.status === 'open'
                    ? `Broken since ${formatWhen(incident.startedAt)}`
                    : `Lasted ${formatDuration(incident.durationMs)}`}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
