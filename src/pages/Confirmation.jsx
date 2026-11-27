import { Link, Navigate, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import PaymentBackdrop from '../components/PaymentBackdrop.jsx';
import BookCard from '../components/BookCard.jsx';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import { formatPrice } from '../data/books.js';

export default function Confirmation() {
  const { state } = useLocation();
  if (!state?.purchased?.length) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <PaymentBackdrop>
        <section className="mx-auto w-full max-w-2xl bg-layer p-5 text-center sm:p-8" aria-live="polite">
          <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-green-500 text-white">
            <Icon name="check" className="h-5 w-5" />
          </span>
          <p className="mt-3 text-xs">Your purchase of the<br />following reads is successful</p>
          {state.order && (
            <div className="mt-2 space-y-0.5 text-[11px] text-muted">
              <p>Order #{state.order.id} · Paid {formatPrice(state.order.total)} by {state.order.method}</p>
              <p>Payment reference: <span className="text-white">{state.order.paymentReference}</span></p>
              {state.order.pointsEarned > 0 && <p>You earned {state.order.pointsEarned} gift points</p>}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-5 text-left sm:grid-cols-2">
            {state.purchased.map((b) => (
              <BookCard key={b.id} book={b} variant="compact" />
            ))}
          </div>

          <Button as={Link} to="/" icon={<Icon name="cart" />} className="mt-6">Continue your Shopping</Button>
        </section>
      </PaymentBackdrop>
    </div>
  );
}
