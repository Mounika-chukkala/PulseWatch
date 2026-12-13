import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import { api, errorMessage } from '../api/client';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDuration, formatPct, formatWhen } from '../utils/format';

export default function StatusPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useDocumentTitle(page?.name || 'Status');

  useEffect(() => {
    let active = true;
    api
      .get(`/api/status/${slug}`)
      .then((response) => {
        if (active) setPage(response.data.data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const badge = page?.isPaused ? 'paused' : page?.status;

  return (
    <section className="public">
      <header className="public-head">
        <Link to="/login" className="brand">
          PulseWatch
        </Link>
      </header>
      {loading ? <p className="muted">Loading status…</p> : null}
      <ErrorBanner message={error} />
      {!loading && !page && !error ? (
        <div className="panel empty">
          <h1>Status page unavailable</h1>
          <p>This page is private or does not exist.</p>
        </div>
      ) : null}
      {page ? (
        <div className="panel public-card">
          <p className="eyebrow">Service status</p>
          <div className="page-head">
            <h1>{page.name}</h1>
            <StatusBadge status={badge} />
          </div>
          <p className="uptime-figure">
            {formatPct(page.uptimePct90d)}
            <span>uptime from retained checks</span>
          </p>
          <h2>Recent incidents</h2>
          {page.incidents.length === 0 ? <p className="muted">No incidents recorded.</p> : null}
          <ul className="plain-list">
            {page.incidents.map((incident, index) => (
              <li key={`${incident.startedAt}-${incident.status}-${index}`}>
                <span>{incident.status}</span>
                <span>{formatWhen(incident.startedAt)}</span>
                <span>{incident.durationMs === null ? 'Open' : formatDuration(incident.durationMs)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
