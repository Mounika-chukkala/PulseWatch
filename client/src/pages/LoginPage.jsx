import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import PasswordField from '../components/PasswordField';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  useDocumentTitle('Log in');

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login(form);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-screen">
      <div className="auth-copy">
        <p className="eyebrow">Uptime, without the noise</p>
        <h1>Know when a service goes quiet.</h1>
        <p>
          PulseWatch checks your URLs on a schedule, opens an incident after repeated failures, and
          publishes a status page when you want one.
        </p>
      </div>
      <form className="panel auth-form" onSubmit={onSubmit}>
        <h2>Log in</h2>
        <ErrorBanner message={error} />
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update}
          required
        />
        <label htmlFor="password">Password</label>
        <PasswordField
          id="password"
          name="password"
          autoComplete="current-password"
          value={form.password}
          onChange={update}
        />
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Log in'}
        </button>
        <p className="form-note">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </section>
  );
}
