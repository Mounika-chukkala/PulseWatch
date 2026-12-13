import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import PasswordField from '../components/PasswordField';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  useDocumentTitle('Create account');

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await register(form);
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
        <p className="eyebrow">Start monitoring</p>
        <h1>A quiet dashboard for the services you run.</h1>
        <p>Register, add a URL, and PulseWatch will keep the history, the incidents, and the status page.</p>
      </div>
      <form className="panel auth-form" onSubmit={onSubmit}>
        <h2>Create account</h2>
        <ErrorBanner message={error} />
        <label htmlFor="name">Name</label>
        <input id="name" name="name" autoComplete="name" value={form.name} onChange={update} required />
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
          autoComplete="new-password"
          value={form.password}
          onChange={update}
        />
        <p className="hint">Use at least 8 characters.</p>
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
        <p className="form-note">
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </form>
    </section>
  );
}
