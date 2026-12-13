import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import { api, errorMessage } from '../api/client';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const STATUS_CODES = [
  ['200', '200 — page is OK'],
  ['201', '201 — created'],
  ['204', '204 — empty page'],
  ['301', '301 — moved'],
  ['302', '302 — redirected'],
  ['304', '304 — not modified'],
  ['400', '400 — bad request'],
  ['401', '401 — sign-in required'],
  ['403', '403 — forbidden'],
  ['404', '404 — not found'],
  ['500', '500 — server error'],
  ['502', '502 — bad gateway'],
  ['503', '503 — unavailable'],
];

const EMPTY = {
  name: '',
  url: 'https://',
  method: 'GET',
  intervalSec: '60',
  timeoutMs: '5000',
  expectedStatus: '200',
  isPublic: false,
};

export default function ServiceFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(editing);
  const [submitting, setSubmitting] = useState(false);
  useDocumentTitle(editing ? 'Edit website' : 'Watch a website');

  useEffect(() => {
    if (!id) return undefined;
    let active = true;

    api
      .get(`/api/services/${id}`)
      .then((response) => {
        if (!active) return;
        const service = response.data.data;
        setForm({
          name: service.name,
          url: service.url,
          method: service.method,
          intervalSec: String(service.intervalSec),
          timeoutMs: String(service.timeoutMs),
          expectedStatus: String(service.expectedStatus),
          isPublic: service.isPublic,
        });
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

  function update(event) {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const payload = {
      name: form.name,
      url: form.url,
      method: form.method,
      intervalSec: Number(form.intervalSec),
      timeoutMs: Number(form.timeoutMs),
      expectedStatus: Number(form.expectedStatus),
      isPublic: form.isPublic,
    };

    try {
      const response = editing
        ? await api.put(`/api/services/${id}`, payload)
        : await api.post('/api/services', payload);
      navigate(`/services/${response.data.data.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="form-screen">
      <div className="form-intro">
        <p className="eyebrow">{editing ? 'Edit' : 'New website'}</p>
        <h1>{editing ? 'Edit this website' : 'Watch a website'}</h1>
        <p>
          PulseWatch visits the address on a timer. One missed reply is ignored. Three misses in a
          row open a problem.
        </p>
        <ul className="guide">
          <li>Use a public address, such as https://example.com.</li>
          <li>Leave the numbers as they are unless you already know a different setting.</li>
          <li>The first result can take about a minute.</li>
        </ul>
      </div>
      <div>
        <ErrorBanner message={error} />
        {loading ? <p className="muted">Loading this website…</p> : null}
        {!loading ? (
          <form className="panel stack" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="name">Name you will recognize</label>
            <input
              id="name"
              name="name"
              value={form.name}
              onChange={update}
              required
              maxLength={80}
              placeholder="Company website"
            />
            <p className="hint">This is the label in your list, not the web address.</p>
          </div>
          <div className="field">
            <label htmlFor="url">Address to visit</label>
            <input
              id="url"
              name="url"
              type="url"
              value={form.url}
              onChange={update}
              required
              placeholder="https://example.com"
            />
            <p className="hint">Start with https://. Your own computer, such as 127.0.0.1, is rejected.</p>
          </div>
          <div className="settings-grid">
            <div className="field">
              <label htmlFor="method">How to ask</label>
              <select id="method" name="method" value={form.method} onChange={update}>
                <option value="GET">GET — open the page</option>
                <option value="HEAD">HEAD — ask if it is there</option>
              </select>
              <p className="hint">GET opens the page. Use it unless you were told otherwise.</p>
            </div>
            <div className="field">
              <label htmlFor="expectedStatus">Reply that means success</label>
              <select
                id="expectedStatus"
                name="expectedStatus"
                value={form.expectedStatus}
                onChange={update}
                required
              >
                {STATUS_CODES.some(([code]) => code === String(form.expectedStatus)) ? null : (
                  <option value={form.expectedStatus}>{form.expectedStatus}</option>
                )}
                {STATUS_CODES.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="intervalSec">Wait between visits (seconds)</label>
              <input
                id="intervalSec"
                name="intervalSec"
                type="number"
                min="30"
                max="3600"
                value={form.intervalSec}
                onChange={update}
                required
              />
              <p className="hint">60 is once a minute. Shortest is 30.</p>
            </div>
            <div className="field">
              <label htmlFor="timeoutMs">Give up after (milliseconds)</label>
              <input
                id="timeoutMs"
                name="timeoutMs"
                type="number"
                min="1000"
                max="30000"
                value={form.timeoutMs}
                onChange={update}
                required
              />
              <p className="hint">5000 is 5 seconds. Slower than this counts as a miss.</p>
            </div>
          </div>
          <label className="check">
            <input type="checkbox" name="isPublic" checked={form.isPublic} onChange={update} />
            <span>
              Let anyone with the link see if this site is up
              <small>They will not see your notes or the address book of your other sites.</small>
            </span>
          </label>
          <div className="actions">
            <button className="button" type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : editing ? 'Save changes' : 'Start watching'}
            </button>
            <Link className="button ghost" to={editing ? `/services/${id}` : '/'}>
              Cancel
            </Link>
          </div>
        </form>
        ) : null}
      </div>
    </section>
  );
}
