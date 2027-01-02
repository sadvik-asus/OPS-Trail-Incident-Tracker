import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiError } from '../api/http.js';

export default function AuthForm({ mode, onSubmit, onDemo }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const isSignup = mode === 'signup';

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ ...(isSignup ? { name } : {}), email, password });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemo() {
    setDemoSubmitting(true);
    setError('');
    try {
      await onDemo();
    } catch (requestError) {
      setError(getApiError(requestError));
      setDemoSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="panel auth-card">
        <div className="eyebrow">OpsTrail account</div>
        <h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
        <p>{isSignup ? 'Sign up to start managing incidents.' : 'Sign in to continue to your incidents.'}</p>
        {error && <div className="feedback feedback-error" role="alert">{error}</div>}
        <form className="incident-form auth-form" onSubmit={handleSubmit}>
          {isSignup && (
            <label>
              Name
              <input
                autoComplete="name"
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
                required
                type="text"
                value={name}
              />
            </label>
          )}
          <label>
            Email
            <input
              autoComplete="email"
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              maxLength={72}
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          <div className="form-actions">
            <button className="button button-primary" disabled={submitting} type="submit">
              {submitting ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            </button>
          </div>
        </form>
        <p className="auth-switch">
          {isSignup ? 'Already have an account?' : 'New to OpsTrail?'}{' '}
          <Link className="text-link" to={isSignup ? '/signin' : '/signup'}>
            {isSignup ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
        <div className="demo-divider"><span>or</span></div>
        <button
          className="button button-secondary demo-entry"
          disabled={submitting || demoSubmitting}
          onClick={handleDemo}
          type="button"
        >
          {demoSubmitting ? 'Starting demo…' : 'Skip sign in (demo)'}
        </button>
      </section>
    </main>
  );
}
