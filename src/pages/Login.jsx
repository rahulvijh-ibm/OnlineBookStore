import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const inputClass =
  'w-full border-b border-muted/50 bg-layer-2 px-3 py-2 text-xs text-white placeholder:text-muted focus:outline-2 focus:outline-brand';

function Field({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[10px] text-muted">{label}</span>
      {children}
    </label>
  );
}

export default function Login({ mode = 'login' }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';
  const next = location.state?.from ?? '/';

  if (auth.user) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    try {
      if (isRegister) await auth.register(f.get('name'), f.get('email'), f.get('password'));
      else await auth.login(f.get('email'), f.get('password'));
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      <main className="p-3 sm:p-4">
        <form onSubmit={submit} className="mx-auto mt-6 w-full max-w-sm border border-line bg-layer p-4">
          <h1 className="text-sm">{isRegister ? 'Create account' : 'Log in'}</h1>
          {location.state?.from && <p className="mt-1 text-[11px] text-muted">Please log in to continue.</p>}

          <div className="mt-4 space-y-3">
            {isRegister && <Field label="Name"><input name="name" required autoComplete="name" className={inputClass} placeholder="Name" /></Field>}
            <Field label="e-mail"><input name="email" type="email" required autoComplete="email" className={inputClass} placeholder="e-mail" /></Field>
            <Field label="Password">
              <input
                name="password"
                type="password"
                required
                minLength={isRegister ? 8 : undefined}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                className={inputClass}
                placeholder={isRegister ? 'At least 8 characters' : 'Password'}
              />
            </Field>
          </div>

          {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}

          <Button type="submit" disabled={busy} icon={<Icon name="arrow" />} className="mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50">
            {isRegister ? 'Create account' : 'Log in'}
          </Button>

          <p className="mt-3 text-[11px] text-muted">
            {isRegister ? 'Already have an account? ' : 'New here? '}
            <Link to={isRegister ? '/login' : '/register'} state={location.state} className="text-link underline">
              {isRegister ? 'Log in' : 'Create an account'}
            </Link>
          </p>
          <p className="mt-1 text-[11px] text-muted">
            or <Link to="/" className="text-link underline">continue as guest</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
