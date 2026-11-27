import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const links = [
  { to: '/orders', label: 'My Orders' },
  { to: '/wishlist', label: 'My Wishlist' },
  { to: '/writers', label: 'My Writers' },
];

/**
 * Reusable top navigation.
 * - `onMenuClick`: shows the hamburger and calls the handler (used by pages with a sidebar).
 * - Links collapse into a dropdown panel below the `md` breakpoint.
 */
export default function Navbar({ onMenuClick, brand = 'Book Worm', cartCount }) {
  const cart = useCart();
  const auth = useAuth();
  const navigate = useNavigate();
  const count = cartCount ?? cart?.count ?? 0;
  const [open, setOpen] = useState(false);

  const linkClass = ({ isActive }) =>
    `block px-4 py-3 text-xs text-white hover:bg-layer-2 md:px-4 md:py-0 md:hover:bg-transparent md:hover:underline ${isActive ? 'font-semibold' : ''}`;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="flex h-12 items-center">
        <button
          type="button"
          onClick={onMenuClick ?? (() => setOpen((o) => !o))}
          className={`flex h-12 w-12 items-center justify-center text-white hover:bg-layer-2 ${onMenuClick ? '' : 'md:hidden'}`}
          aria-label="Menu"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>

        <Link to="/" className="px-3 text-xs font-semibold text-white md:border-r md:border-line md:py-4 md:pr-5">
          {brand}
        </Link>

        <nav className="hidden items-center md:flex" aria-label="Primary">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass}>{l.label}</NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center">
          <Link to="/checkout" className="relative flex h-12 w-12 items-center justify-center text-white hover:bg-layer-2" aria-label={`Cart, ${count} items`}>
            <Icon name="cart" className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute right-2 top-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none">
                {count}
              </span>
            )}
          </Link>
          {auth?.user ? (
            <>
              {auth.user.role === 'admin' && <Link to="/admin" className="px-2 text-xs text-white hover:underline">Admin</Link>}
              <span className="hidden max-w-32 truncate px-2 text-xs text-white sm:block" title={auth.user.email}>{auth.user.name}</span>
              <button
                type="button"
                onClick={async () => { navigate('/logged-out', { replace: true, state: { loggedOut: true } }); await auth.logout(); }}
                className="h-12 cursor-pointer px-3 text-xs text-white hover:bg-layer-2 hover:underline"
              >
                Log out
              </button>
            </>
          ) : (
            <Link to="/login" className="flex h-12 items-center gap-1 px-3 text-xs text-white hover:bg-layer-2" aria-label="Log in">
              <Icon name="user" className="h-5 w-5" />
              <span className="hidden sm:inline">Log in</span>
            </Link>
          )}
        </div>
      </div>

      {open && (
        <nav className="border-t border-line bg-layer md:hidden" aria-label="Mobile">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass} onClick={() => setOpen(false)}>{l.label}</NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
