import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import { api, errorMessage } from '../api/client';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDuration, formatWhen } from '../utils/format';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const [incident, setIncident] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  useDocumentTitle(incident?.service?.name ? `${incident.service.name} problem` : 'Problem');

  useEffect(() => {
    let active = true;
    api
      .get(`/api/incidents/${id}`)
      .then((response) => {
        if (active) setIncident(response.data.data);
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
  }, [id]);

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const response = await api.post(`/api/incidents/${id}/notes`, { text });
      setIncident(response.data.data);
      setText('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <p className="eyebrow">
        <Link to="/incidents">← All problems</Link>
      </p>
      <ErrorBanner message={error} />
      {loading ? <p className="muted">Loading incident…</p> : null}
      {incident ? (
        <>
          <div className="page-head">
            <div>
              <h1>{incident.service?.name || 'Incident'}</h1>
              <p className="lede">{incident.reason}</p>
            </div>
            <StatusBadge
              status={incident.status === 'open' ? 'down' : 'up'}
              label={incident.status === 'open' ? 'Still broken' : 'Fixed'}
            />
          </div>
          <div className="stat-grid">
            <article className="stat">
              <span>Broke at</span>
              <strong className="small">{formatWhen(incident.startedAt)}</strong>
            </article>
            <article className="stat">
              <span>Fixed at</span>
              <strong className="small">{incident.resolvedAt ? formatWhen(incident.resolvedAt) : 'Not yet'}</strong>
            </article>
            <article className="stat">
              <span>Lasted</span>
              <strong>{formatDuration(incident.durationMs)}</strong>
            </article>
          </div>
          <h2>Notes</h2>
          {incident.notes.length === 0 ? <p className="muted">None yet.</p> : null}
          <ul className="notes">
            {incident.notes.map((note) => (
              <li key={`${note.createdAt}-${note.text}`}>
                <strong>{note.authorName}</strong>
                <span>{formatWhen(note.createdAt)}</span>
                <p>{note.text}</p>
              </li>
            ))}
          </ul>
          <form className="panel stack note-form" onSubmit={onSubmit}>
            <label htmlFor="note">Note</label>
            <textarea
              id="note"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1000}
              required
              rows={3}
              placeholder="What you did"
            />
            <button className="button" type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save note'}
            </button>
          </form>
        </>
      ) : null}
    </section>
  );
}
