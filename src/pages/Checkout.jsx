import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import BookCard from '../components/BookCard.jsx';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import Footer from '../components/Footer.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatPrice } from '../data/books.js';

const inputClass =
  'w-full border-b border-muted/50 bg-layer-2 px-3 py-2 text-xs text-white placeholder:text-muted focus:outline-2 focus:outline-brand';

function Field({ label, className = '', children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-[10px] text-muted">{label}</span>
      {children}
    </label>
  );
}

const formatShort = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function Checkout() {
  const cart = useCart();
  const navigate = useNavigate();
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [redeem, setRedeem] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [country, setCountry] = useState('India');
  const [price, setPrice] = useState(null);

  const orderItems = useMemo(() => cart.items.map((b) => ({ bookId: b.id, qty: b.qty })), [cart.items]);

  // The server owns pricing: catalog prices, shipping, coupons and gift points are all calculated there.
  useEffect(() => {
    if (!orderItems.length) { setPrice(null); return undefined; }
    const ctrl = new AbortController();
    fetch('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: orderItems, country, couponCode: appliedCoupon, redeemPoints: redeem }),
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Could not price your cart'))))
      .then(setPrice)
      .catch((err) => { if (err.name !== 'AbortError') setPrice(null); });
    return () => ctrl.abort();
  }, [orderItems, country, appliedCoupon, redeem]);

  const applyCoupon = () => setAppliedCoupon(coupon.trim());

  const couponMsg = !appliedCoupon || !price
    ? ''
    : price.couponError ?? `Coupon applied: -${formatPrice(price.discount)}`;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save address');
      navigate('/payment', {
        state: { amount: price.total, addressId: data.id, items: orderItems, couponCode: price.couponCode ?? '', redeemPoints: redeem },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="p-3 sm:p-4">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Non-fiction' }, { label: 'Self Help' }, { label: 'Checkout' }]} />
        <h1 className="mt-2 text-xs">Shopping Cart</h1>

        <section className="mt-2 border border-line bg-layer p-3 sm:p-4" aria-label="Cart items">
          {cart.items.length ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {cart.items.map((b) => (
                <BookCard key={b.id} book={b} variant="cart" onQtyChange={(q) => cart.setQty(b.id, q)} />
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted">Your cart is empty.</p>
          )}
        </section>

        <form onSubmit={submit} className="mt-3 grid gap-3 lg:grid-cols-[1fr_300px]">
          <section className="border border-line bg-layer p-3 sm:p-4" aria-label="Address">
            <h2 className="text-sm">Address</h2>
            <label className="mt-2 flex items-center gap-2 text-[11px]">
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="accent-brand" />
              Use Saved Address
            </label>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="First Name"><input name="firstName" required className={inputClass} placeholder="First Name" /></Field>
              <Field label="Last Name"><input name="lastName" required className={inputClass} placeholder="Last Name" /></Field>
              <Field label="Address"><input name="address" required className={inputClass} placeholder="Address Line 2" /></Field>
              <Field label="e-mail"><input name="email" required type="email" className={inputClass} placeholder="e-mail" /></Field>
              <Field label="City"><input name="city" required className={inputClass} placeholder="City" /></Field>
              <Field label="Pin"><input name="pin" required inputMode="numeric" pattern="[0-9]{6}" className={inputClass} placeholder="000000" /></Field>
              <Field label="Phone Number">
                <div className="flex gap-2">
                  <select name="countryCode" aria-label="Country code" className={`${inputClass.replace('w-full', 'w-20')} shrink-0`} defaultValue="+91"><option>+91</option><option>+1</option><option>+44</option></select>
                  <input name="phone" required type="tel" inputMode="tel" pattern="[0-9]{7,15}" className={`${inputClass} min-w-0 flex-1`} placeholder="1234567890" />
                </div>
              </Field>
              <Field label="State"><input name="state" required className={inputClass} placeholder="State" /></Field>
              <Field label="Country"><select name="country" value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass}><option>India</option><option>United States</option><option>United Kingdom</option></select></Field>
            </div>
            {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
          </section>

          <aside className="flex flex-col gap-3 border border-line bg-layer p-3 sm:flex-row sm:p-4 lg:flex-col xl:flex-row" aria-label="Grand total">
            <div className="hidden h-32 w-full rounded-sm bg-gradient-to-br from-[#1b3a5c] to-[#c8774a] sm:block sm:h-auto sm:w-24 lg:h-24 lg:w-full xl:h-auto xl:w-24" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-[11px]">
              <h2 className="text-sm">Grand Total</h2>
              <dl className="mt-2 space-y-1.5">
                <div className="flex justify-between"><dt>Price ({cart.count} items)</dt><dd>{formatPrice(price?.subtotal ?? cart.price)}.00</dd></div>
                <div className="flex justify-between"><dt>Tax</dt><dd>{price ? `${formatPrice(price.tax)}.00` : '—'}</dd></div>
                <div className="flex justify-between"><dt>Delivery Charges</dt><dd>{price ? (price.shipping.charge ? `${formatPrice(price.shipping.charge)}.00` : 'Free') : '—'}</dd></div>
                <div className="flex justify-between border-b border-line pb-2 text-muted"><dt>Estimated delivery</dt><dd>{price ? `${formatShort(price.shipping.estimatedFrom)} – ${formatShort(price.shipping.estimatedTo)}` : '—'}</dd></div>
              </dl>
              <div className="mt-2 flex">
                <input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Apply Coupon" aria-label="Coupon code" className="min-w-0 flex-1 border-b border-muted/50 bg-transparent px-1 py-1.5 text-[11px] placeholder:text-muted focus:outline-2 focus:outline-brand" />
                <Button type="button" onClick={applyCoupon} className="px-4 py-1.5 text-[11px]">Apply</Button>
              </div>
              {couponMsg && <p role="status" className="mt-1 text-[10px] text-muted">{couponMsg}</p>}
              <div className="mt-2 flex justify-between"><span>Discount</span><span>{formatPrice(price?.discount ?? 0)}</span></div>
              {price && price.pointsAvailable > 0 && (
                <label className="mt-2 flex items-center gap-2 text-[11px]">
                  <input type="checkbox" checked={redeem} onChange={(e) => setRedeem(e.target.checked)} className="accent-brand" />
                  Redeem gift points ({price.pointsAvailable} available)
                </label>
              )}
              {price && price.pointsRedeemed > 0 && (
                <div className="mt-1 flex justify-between"><span>Gift points</span><span>-{formatPrice(price.pointsRedeemed)}</span></div>
              )}
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-semibold"><span>Total Amount</span><span>{price ? formatPrice(price.total) : '—'}</span></div>
              <div className="mt-3 flex justify-end">
                <Button type="submit" disabled={!price || submitting} icon={<Icon name="card" />} className="disabled:cursor-not-allowed disabled:opacity-50">Pay Now</Button>
              </div>
            </div>
          </aside>
        </form>
        <Footer />
      </main>
    </div>
  );
}
