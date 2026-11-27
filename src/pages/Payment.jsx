import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import PaymentBackdrop from '../components/PaymentBackdrop.jsx';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import { formatPrice } from '../data/books.js';
import { useCart } from '../context/CartContext.jsx';

const inputClass =
  'w-full border-b border-muted/50 bg-layer-2 px-3 py-2 text-xs text-white placeholder:text-muted focus:outline-2 focus:outline-brand';

const methods = ['Credit Card', 'Debit card', 'UPI', 'Wallet'];

function Field({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[10px] text-muted">{label}</span>
      {children}
    </label>
  );
}

async function api(url, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

/** Wallet payments: shows the balance and lets the customer add money (sandbox top-up). */
function WalletFields({ amount, balance, onTopUp }) {
  const [topUp, setTopUp] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const short = balance !== null && balance < amount;

  const add = async () => {
    setMsg('');
    setBusy(true);
    try {
      await onTopUp(Number(topUp));
      setTopUp('');
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 text-[11px]">
      <p>
        Wallet balance: <strong className="text-white">{balance === null ? '…' : formatPrice(balance)}</strong>
        {short && <span className="ml-2 text-red-400">Add {formatPrice(amount - balance)} more to pay with your wallet.</span>}
      </p>
      <div className="flex items-end gap-2">
        <Field label="Add money (sandbox, no real charge)">
          <input value={topUp} onChange={(e) => setTopUp(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={inputClass} placeholder="Amount" />
        </Field>
        <Button type="button" onClick={add} disabled={busy || !topUp} className="px-4 py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-50">Add</Button>
      </div>
      {msg && <p role="alert" className="text-red-400">{msg}</p>}
    </div>
  );
}

function MethodFields({ method, amount, balance, onTopUp }) {
  if (method === 'UPI') {
    return <Field label="UPI ID"><input required className={inputClass} placeholder="name@bank" /></Field>;
  }
  if (method === 'Wallet') return <WalletFields amount={amount} balance={balance} onTopUp={onTopUp} />;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Card Number"><input required inputMode="numeric" pattern="[0-9 -]{12,23}" className={inputClass} placeholder="XXXX-XXXX-XXXX-XXXX" /></Field>
      <Field label="Name on Card"><input required className={inputClass} placeholder="Name" /></Field>
      <Field label="CVV"><input required inputMode="numeric" pattern="[0-9]{3,4}" maxLength={4} type="password" className={inputClass} placeholder="XXX" /></Field>
      <Field label="Date of Expiry"><input required pattern="(0[1-9]|1[0-2])/[0-9]{4}" className={inputClass} placeholder="MM/YYYY" /></Field>
    </div>
  );
}

export default function Payment() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const cart = useCart();
  const [method, setMethod] = useState(methods[0]);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [balance, setBalance] = useState(null);

  const loadBalance = useCallback(
    () => api('/api/account/balances').then((d) => setBalance(d.wallet)).catch(() => setBalance(null)),
    [],
  );
  useEffect(() => { loadBalance(); }, [loadBalance]);

  // Direct visits (no order details passed from checkout) go back to checkout.
  if (!state?.items?.length || state.amount === undefined) return <Navigate to="/checkout" replace />;

  const topUp = async (amount) => {
    const d = await api('/api/wallet/topup', { amount });
    setBalance(d.wallet);
  };

  const pay = async (e) => {
    e.preventDefault();
    setError('');
    setPaying(true);
    const purchased = cart.items;
    try {
      // Card and UPI details are validated by the form only; they are never sent to or stored by our server.
      const order = await api('/api/orders', {
        addressId: state.addressId,
        items: state.items,
        couponCode: state.couponCode,
        redeemPoints: state.redeemPoints,
        method,
        expectedTotal: state.amount,
      });
      cart.clear();
      navigate('/confirmation', { state: { purchased, order }, replace: true });
    } catch (err) {
      setError(err.message);
      setPaying(false);
      if (method === 'Wallet') loadBalance();
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <PaymentBackdrop>
        <form onSubmit={pay} className="mx-auto w-full max-w-xl border border-line bg-layer shadow-xl">
          <header className="flex items-center justify-between border-b border-line px-4 py-3 text-xs">
            <h1>Complete Payment</h1>
            <p className="font-semibold">Payable Amount: {formatPrice(state.amount)}</p>
          </header>
          <div className="flex flex-col sm:flex-row">
            <div role="tablist" aria-label="Payment method" className="flex overflow-x-auto border-b border-line sm:w-36 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r">
              {methods.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={method === m}
                  onClick={() => setMethod(m)}
                  className={`shrink-0 border-b-2 px-4 py-3 text-left text-[11px] sm:border-b-0 sm:border-l-2 ${method === m ? 'border-brand bg-layer text-white' : 'border-transparent bg-layer-2 text-muted hover:text-white'} sm:w-full`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex-1 p-4">
              <MethodFields key={method} method={method} amount={state.amount} balance={balance} onTopUp={topUp} />
              {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
              <div className="mt-4 flex justify-end">
                <Button
                  type="submit"
                  disabled={paying || (method === 'Wallet' && balance !== null && balance < state.amount)}
                  icon={<Icon name="card" />}
                  className="disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Pay Now
                </Button>
              </div>
            </div>
          </div>
        </form>
      </PaymentBackdrop>
    </div>
  );
}
