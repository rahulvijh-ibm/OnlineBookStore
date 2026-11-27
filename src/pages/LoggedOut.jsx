import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoggedOut() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(true);
  const loginRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    loginRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // This page is only for people who have just logged out.
  if (!loading && user && !location.state?.loggedOut) return <Navigate to="/" replace />;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg p-4 text-center">
      <h1 className="text-sm">You have been logged out</h1>
      <p className="mt-1 text-xs text-muted">Thanks for visiting Book Worm.</p>
      <div className="mt-4 flex gap-4 text-xs">
        <Link to="/login" className="text-link underline">Log in again</Link>
        <Link to="/" className="text-link underline">Continue as guest</Link>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="logged-out-title" className="w-full max-w-sm border border-line bg-layer p-5 text-left">
            <h2 id="logged-out-title" className="text-sm">Logged out</h2>
            <p className="mt-1 text-[11px] text-muted">You have been logged out safely. Log in again to see your orders and check out.</p>
            <div className="mt-5 flex flex-col gap-2">
              <Button ref={loginRef} type="button" icon={<Icon name="arrow" />} onClick={() => navigate('/login')} className="w-full cursor-pointer">
                Log in again
              </Button>
              <Button type="button" variant="secondary" onClick={() => navigate('/')} className="w-full cursor-pointer">
                Continue as guest
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
