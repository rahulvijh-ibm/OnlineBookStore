import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import BookCover from '../components/BookCover.jsx';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import Footer from '../components/Footer.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatPrice } from '../data/books.js';
import { useCatalog } from '../context/CatalogContext.jsx';

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const formatDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function shippingLine(order) {
  if (order.status === 'cancelled') return null;
  if (order.status === 'delivered' && order.deliveredAt) return `Delivered on ${formatDate(order.deliveredAt)}`;
  if (order.estimatedFrom && order.estimatedTo && ['placed', 'shipped'].includes(order.status)) {
    return `Estimated delivery ${formatDay(order.estimatedFrom)} – ${formatDay(order.estimatedTo)}`;
  }
  return null;
}

const STATUS = {
  placed: { label: 'Placed', className: 'bg-layer-2 text-white' },
  shipped: { label: 'Shipped', className: 'bg-brand text-white' },
  delivered: { label: 'Delivered', className: 'bg-green-700 text-white' },
  cancelled: { label: 'Cancelled', className: 'bg-red-800 text-white' },
  return_requested: { label: 'Return requested', className: 'bg-yellow-700 text-white' },
  returned: { label: 'Returned', className: 'bg-layer-2 text-muted' },
};

async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
}

function ReturnForm({ onSubmit, onCancel, busy }) {
  const [reason, setReason] = useState('');
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(reason); }}
      className="mt-3 border-t border-line pt-3 text-[11px]"
    >
      <label className="block">
        <span className="mb-1 flex justify-between text-[10px] text-muted"><span>Reason for return</span><span>{reason.length}/200</span></span>
        <textarea
          required
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="h-20 w-full resize-none border-b border-muted/50 bg-layer-2 p-2 text-xs placeholder:text-muted focus:outline-2 focus:outline-brand"
          placeholder="Tell us what went wrong"
        />
      </label>
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} className="px-3 py-1.5 text-[11px]">Never mind</Button>
        <Button type="submit" disabled={busy} className="px-3 py-1.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-50">Request return</Button>
      </div>
    </form>
  );
}

export default function Orders() {
  const cart = useCart();
  const { getBook } = useCatalog();
  const navigate = useNavigate();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [returning, setReturning] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () =>
      fetch('/api/orders')
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Could not load orders'))))
        .then(setOrders)
        .catch((err) => setError(err.message)),
    [],
  );

  useEffect(() => { load(); }, [load]);

  const act = async (id, fn) => {
    setError('');
    setBusyId(id);
    try {
      await fn();
      setReturning(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const cancelOrder = (id) => {
    if (!window.confirm('Cancel this order?')) return;
    act(id, () => post(`/api/orders/${id}/cancel`));
  };

  // Books that are no longer sold (or hidden from this user) are skipped.
  const buyAgain = (items) => {
    const available = items.filter((i) => getBook(i.bookId));
    if (!available.length) return;
    available.forEach((i) => cart.add(i.bookId, i.qty));
    navigate('/checkout');
  };

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="p-3 sm:p-4">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'My Orders' }]} />
        <h1 className="mt-2 text-xs">Order History</h1>

        {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
        {!error && orders === null && <p className="mt-3 text-xs text-muted">Loading orders…</p>}
        {orders?.length === 0 && <p className="mt-3 text-xs text-muted">You have no orders yet.</p>}

        <div className="mt-2 space-y-3">
          {orders?.map((order) => {
            const items = order.items;
            const buyable = items.filter((i) => getBook(i.bookId));
            const status = STATUS[order.status] ?? STATUS.placed;
            return (
              <section key={order.id} className="border border-line bg-layer p-3 sm:p-4" aria-label={`Order ${order.id}`}>
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 text-[11px]">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium">
                      Order #{order.id}
                      <span className={`px-2 py-0.5 text-[10px] font-normal ${status.className}`}>{status.label}</span>
                    </p>
                    <p className="text-muted">Placed on {formatDate(order.createdAt)}</p>
                  </div>
                  <p className="font-semibold">Total: {formatPrice(order.total)}</p>
                </header>

                <ul className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {items.map((i) => {
                    const available = Boolean(getBook(i.bookId));
                    return (
                      <li key={i.bookId} className="flex gap-3 text-[11px]">
                        <BookCover book={i} className="w-16 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{i.title}</p>
                          <p className="text-muted">by {i.author}</p>
                          <p className="mt-1">Qty {i.qty} · {formatPrice(i.unitPrice)}</p>
                          {available ? (
                            <Button type="button" variant="secondary" onClick={() => buyAgain([i])} className="mt-2 px-3 py-1.5 text-[11px]">
                              Buy it again
                            </Button>
                          ) : (
                            <p className="mt-2 text-muted">No longer available</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-3 space-y-0.5 text-[11px] text-muted">
                  {shippingLine(order) && <p>{shippingLine(order)}</p>}
                  {order.shippingCharge != null && <p>Shipping: {order.shippingCharge ? formatPrice(order.shippingCharge) : 'Free'}</p>}
                  {order.paymentMethod && (
                    <p>
                      Paid {formatPrice(order.amountPaid)} by {order.paymentMethod}
                      {order.discount > 0 && ` · coupon ${order.couponCode} saved ${formatPrice(order.discount)}`}
                      {order.pointsRedeemed > 0 && ` · ${order.pointsRedeemed} gift points used`}
                    </p>
                  )}
                  {order.paymentStatus === 'refunded' && (
                    <p className="text-white">
                      Refunded {formatPrice(order.amountPaid)} to your {order.paymentMethod === 'Wallet' ? 'wallet' : order.paymentMethod}
                      {order.refundReference && <> · ref {order.refundReference}</>}
                    </p>
                  )}
                  {order.pointsEarned > 0 && order.status !== 'cancelled' && <p>Gift points earned: {order.pointsEarned}</p>}
                  {order.trackingNumber && <p>Tracking number: <span className="text-white">{order.trackingNumber}</span></p>}
                  {order.returnTrackingNumber && <p>Return shipment: <span className="text-white">{order.returnTrackingNumber}</span></p>}
                  {order.status === 'return_requested' && order.returnReason && <p>Return reason: {order.returnReason}</p>}
                </div>

                {(order.canCancel || order.canReturn || buyable.length > 1) && (
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    {order.canCancel && (
                      <Button type="button" variant="secondary" disabled={busyId === order.id} onClick={() => cancelOrder(order.id)} className="disabled:cursor-not-allowed disabled:opacity-50">
                        Cancel order
                      </Button>
                    )}
                    {order.canReturn && returning !== order.id && (
                      <Button type="button" variant="secondary" onClick={() => setReturning(order.id)}>Return order</Button>
                    )}
                    {buyable.length > 1 && (
                      <Button type="button" onClick={() => buyAgain(buyable)} icon={<Icon name="cart" />}>Buy all again</Button>
                    )}
                  </div>
                )}

                {order.canReturn && returning === order.id && (
                  <ReturnForm
                    busy={busyId === order.id}
                    onCancel={() => setReturning(null)}
                    onSubmit={(reason) => act(order.id, () => post(`/api/orders/${order.id}/return`, { reason }))}
                  />
                )}
              </section>
            );
          })}
        </div>
        <Footer />
      </main>
    </div>
  );
}
