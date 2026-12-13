import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import { api, errorMessage } from '../api/client';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatMs, formatPct, formatWhen } from '../utils/format';

const RANGES = [
  { id: '1h', label: 'Last hour', phrase: 'the last hour', ms: 60 * 60 * 1000 },
  { id: '24h', label: 'Last 24 hours', phrase: 'the last 24 hours', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: 'Last 7 days', phrase: 'the last 7 days', ms: 7 * 24 * 60 * 60 * 1000 },
];

export default function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [service, setService] = useState(null);
  const [stats, setStats] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [range, setRange] = useState('24h');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  useDocumentTitle(service?.name || 'Monitor');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [serviceResponse, statsResponse, checksResponse, incidentsResponse] = await Promise.all([
          api.get(`/api/services/${id}`),
          api.get(`/api/services/${id}/stats`, { params: { range } }),
          api.get(`/api/services/${id}/checks`, { params: { range } }),
          api.get('/api/incidents', { params: { service: id } }),
        ]);
        if (!active) return;
        setService(serviceResponse.data.data);
        setStats(statsResponse.data.data);
        setChecks(checksResponse.data.data);
        setIncidents(incidentsResponse.data.data);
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
  }, [id, range]);

  async function togglePause() {
    try {
      const response = await api.patch(`/api/services/${id}/pause`);
      setService(response.data.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove() {
    if (!window.confirm(`Delete ${service.name}? Checks and incidents for it will be removed.`)) return;
    try {
      await api.delete(`/api/services/${id}`);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function copyLink() {
    const link = `${window.location.origin}/status/${service.slug}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const rangeCopy = RANGES.find((item) => item.id === range) || RANGES[1];
  const windowEnd = Date.now();
  const windowStart = windowEnd - rangeCopy.ms;
  const points = checks.map((check) => ({
    at: new Date(check.checkedAt).getTime(),
    responseMs: check.responseMs,
    result: check.success ? 'Worked' : 'Failed',
  }));
  const giveUpSeconds = service ? Math.round(service.timeoutMs / 100) / 10 : 0;

  return (
    <section>
      <p className="eyebrow">
        <Link to="/">← All websites</Link>
      </p>
      <ErrorBanner message={error} />
      {loading && !service ? <p className="muted">Loading this website…</p> : null}
      {service ? (
        <>
          <div className="page-head">
            <div>
              <h1>{service.name}</h1>
              <p className="url">{service.url}</p>
            </div>
            <StatusBadge status={service.isPaused ? 'paused' : service.status} />
          </div>
          <div className="check-bar">
            <ul className="check-points">
              <li>
                Every {service.intervalSec}s · {service.method} · success is {service.expectedStatus}
              </li>
              <li>No reply in {giveUpSeconds}s counts as a miss</li>
              <li>3 misses open a problem · 2 successes close it</li>
            </ul>
            <div className="actions">
              <button className="button" type="button" onClick={togglePause}>
                {service.isPaused ? 'Resume checks' : 'Pause checks'}
              </button>
              <Link className="button ghost" to={`/services/${service.id}/edit`}>
                Change settings
              </Link>
              <button className="button danger" type="button" onClick={remove}>
                Remove
              </button>
            </div>
          </div>

          <h2>How it has been doing</h2>
          <div className="stat-grid">
            <article className="stat">
              <span>Visits that worked</span>
              <strong>{formatPct(stats?.uptimePct)}</strong>
              <small>Successful visits</small>
            </article>
            <article className="stat">
              <span>How fast it answered</span>
              <strong>{formatMs(stats?.avgResponseMs)}</strong>
              <small>Average reply time</small>
            </article>
            <article className="stat">
              <span>Times we visited</span>
              <strong>{stats?.totalChecks ?? '—'}</strong>
              <small>Checks in this window</small>
            </article>
            <article className="stat">
              <span>Latest visit</span>
              <strong className="small">{formatWhen(service.lastCheckedAt)}</strong>
              <small>
                {service.consecutiveFailures} misses, {service.consecutiveSuccesses} successes in a row
              </small>
            </article>
          </div>

          <div className="chart-head">
            <h2>Reply time</h2>
            <div className="range-row" role="group" aria-label="Which visits to count">
              {RANGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === range ? 'button' : 'button ghost'}
                  aria-pressed={item.id === range}
                  onClick={() => setRange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="panel chart-panel">
            {points.length === 0 ? (
              <p className="muted">No visits in {rangeCopy.phrase} yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart key={range} data={points}>
                  <CartesianGrid stroke="#efe6d8" vertical={false} />
                  <XAxis
                    dataKey="at"
                    type="number"
                    domain={[windowStart, windowEnd]}
                    minTickGap={28}
                    tick={{ fill: '#5e584e', fontSize: 12 }}
                    tickFormatter={(value) =>
                      range === '7d'
                        ? new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' })
                        : new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    }
                  />
                  <YAxis width={48} unit=" ms" tick={{ fill: '#5e584e', fontSize: 12 }} />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'responseMs' ? [`${value} ms`, 'Time to answer'] : [value, name]
                    }
                  />
                  <Line type="monotone" dataKey="responseMs" stroke="#0c6b52" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          {service.isPublic ? (
            <div className="panel share">
              <div>
                <h2>Page anyone can open</h2>
                <p>
                  Anyone with the link can see if it is up.{' '}
                  <Link to={`/status/${service.slug}`}>Open the public page</Link>
                </p>
              </div>
              <button className="button ghost" type="button" onClick={copyLink}>
                {copied ? 'Copied' : 'Copy the public link'}
              </button>
            </div>
          ) : (
            <p className="hint">Private. Turn on sharing in Change settings.</p>
          )}
          <h2>Problems</h2>
          {incidents.length === 0 ? <p className="muted">None yet.</p> : null}
          <ul className="plain-list">
            {incidents.map((incident) => (
              <li key={incident.id}>
                <Link className="problem-row" to={`/incidents/${incident.id}`}>
                  <StatusBadge
                    status={incident.status === 'open' ? 'down' : 'up'}
                    label={incident.status === 'open' ? 'Still broken' : 'Fixed'}
                  />
                  <span className="problem-copy">
                    <strong>{incident.reason || 'The site failed several visits in a row.'}</strong>
                    <span>
                      Started {formatWhen(incident.startedAt)}
                      {incident.status === 'open'
                        ? '. Three checks failed in a row, so this problem is still open.'
                        : '. It recovered after two successful checks.'}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
