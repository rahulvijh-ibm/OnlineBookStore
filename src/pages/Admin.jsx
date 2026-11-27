import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Button from '../components/Button.jsx';
import Footer from '../components/Footer.jsx';
import { formatPrice } from '../data/books.js';

const inputClass =
  'w-full border-b border-muted/50 bg-layer-2 px-2 py-1.5 text-xs text-white placeholder:text-muted focus:outline-2 focus:outline-brand';

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// <input type="datetime-local"> wants local time as YYYY-MM-DDTHH:mm.
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

function Field({ label, children, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-[10px] text-muted">{label}</span>
      {children}
    </label>
  );
}

/** Loads a list from the API and reloads it on demand. */
function useList(url) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(
    () => api('GET', url).then((d) => { setRows(d); setError(''); }).catch((e) => setError(e.message)),
    [url],
  );
  useEffect(() => { load(); }, [load]);
  return { rows, error, load, setError };
}

// ---- Orders ---------------------------------------------------------------------------------

function OrdersTab() {
  const { rows, error, load, setError } = useList('/api/admin/orders');
  const [busyId, setBusyId] = useState(null);

  const run = async (id, url) => {
    setBusyId(id);
    try {
      await api('POST', url, {});
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
      {!error && rows === null && <p className="mt-3 text-xs text-muted">Loading orders…</p>}
      {rows?.length === 0 && <p className="mt-3 text-xs text-muted">No orders yet.</p>}
      <div className="mt-3 space-y-3">
        {rows?.map((o) => (
          <section key={o.id} className="border border-line bg-layer p-3 text-[11px]" aria-label={`Order ${o.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">
                Order #{o.id}
                <span className="ml-2 bg-layer-2 px-2 py-0.5 text-[10px] font-normal">{o.status.replace('_', ' ')}</span>
              </p>
              <p className="font-semibold">{formatPrice(o.total)}</p>
            </div>
            <p className="mt-1 text-muted">
              {o.customerName ? `${o.customerName} (${o.customerEmail})` : 'No account'} · {formatDate(o.createdAt)}
              {o.paymentMethod && ` · ${o.paymentMethod}, ${o.paymentStatus}`}
            </p>
            <p className="mt-1">{o.items.map((i) => `${i.title ?? `Book ${i.bookId}`} × ${i.qty}`).join(', ')}</p>
            {o.trackingNumber && <p className="text-muted">Tracking: {o.trackingNumber}</p>}
            {o.returnReason && <p className="text-muted">Return reason: {o.returnReason}</p>}
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              {o.status === 'placed' && (
                <Button type="button" variant="secondary" disabled={busyId === o.id} onClick={() => run(o.id, `/api/admin/orders/${o.id}/ship`)} className="px-3 py-1.5 text-[11px]">Mark shipped</Button>
              )}
              {o.status === 'shipped' && (
                <Button type="button" variant="secondary" disabled={busyId === o.id} onClick={() => run(o.id, `/api/admin/orders/${o.id}/deliver`)} className="px-3 py-1.5 text-[11px]">Mark delivered</Button>
              )}
              {o.status === 'return_requested' && (
                <Button
                  type="button"
                  disabled={busyId === o.id}
                  onClick={() => window.confirm(`Approve the return and refund order #${o.id}?`) && run(o.id, `/api/admin/orders/${o.id}/approve-return`)}
                  className="px-3 py-1.5 text-[11px]"
                >
                  Approve return &amp; refund
                </Button>
              )}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

// ---- Books ----------------------------------------------------------------------------------

function BookRow({ book, onSaved, onError }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const sale = f.get('salePrice');
    const body = {
      price: Number(f.get('price')),
      brand: f.get('brand'),
      salePrice: sale === '' ? null : Number(sale),
      saleEndsAt: fromLocalInput(f.get('saleEndsAt')),
      active: f.get('active') === 'on',
      membersOnly: f.get('membersOnly') === 'on',
    };
    setBusy(true);
    try {
      await api('PATCH', `/api/admin/books/${book.id}`, body);
      setEditing(false);
      onError('');
      await onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 border border-line bg-layer p-3 text-[11px]">
        <div className="min-w-0">
          <p className="text-sm font-medium">{book.title} <span className="text-muted">· {book.brand}</span></p>
          <p className="text-muted">
            {formatPrice(book.price)}
            {book.salePrice != null && ` · sale ${formatPrice(book.salePrice)}${book.saleEndsAt ? ` until ${formatDate(book.saleEndsAt)}` : ''}`}
            {!book.active && ' · hidden'}
            {book.membersOnly && ' · members only'}
            {` · ${book.sold} sold`}
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={() => setEditing(true)} className="px-3 py-1.5 text-[11px]">Edit</Button>
      </li>
    );
  }

  return (
    <li className="border border-line bg-layer p-3 text-[11px]">
      <form onSubmit={save}>
        <p className="mb-2 text-sm font-medium">{book.title}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Price (₹)"><input name="price" type="number" min="0" step="1" required defaultValue={book.price} className={inputClass} /></Field>
          <Field label="Brand"><input name="brand" required defaultValue={book.brand} className={inputClass} /></Field>
          <Field label="Sale price (₹, blank for none)"><input name="salePrice" type="number" min="0" step="1" defaultValue={book.salePrice ?? ''} className={inputClass} /></Field>
          <Field label="Sale ends"><input name="saleEndsAt" type="datetime-local" defaultValue={toLocalInput(book.saleEndsAt)} className={inputClass} /></Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2"><input name="active" type="checkbox" defaultChecked={book.active} /> Visible in store</label>
          <label className="flex items-center gap-2"><input name="membersOnly" type="checkbox" defaultChecked={book.membersOnly} /> Members only</label>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(false)} className="px-3 py-1.5 text-[11px]">Cancel</Button>
            <Button type="submit" disabled={busy} className="px-3 py-1.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-50">Save</Button>
          </div>
        </div>
      </form>
    </li>
  );
}

function NewBookForm({ onSaved, onError }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      await api('POST', '/api/admin/books', { ...f, price: Number(f.price), membersOnly: f.membersOnly === 'on' });
      form.reset();
      setOpen(false);
      onError('');
      await onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) return <Button type="button" variant="secondary" onClick={() => setOpen(true)} className="mt-3 px-3 py-1.5 text-[11px]">Add a book</Button>;

  return (
    <form onSubmit={submit} className="mt-3 border border-line bg-layer p-3 text-[11px]">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Field label="Title"><input name="title" required className={inputClass} /></Field>
        <Field label="Author"><input name="author" required className={inputClass} /></Field>
        <Field label="Brand"><input name="brand" required className={inputClass} /></Field>
        <Field label="Price (₹)"><input name="price" type="number" min="0" step="1" required className={inputClass} /></Field>
        <Field label="Format"><input name="format" required placeholder="Paperback" className={inputClass} /></Field>
        <Field label="Category"><input name="category" className={inputClass} /></Field>
        <Field label="Tags (comma separated)" className="col-span-2 md:col-span-3"><input name="tags" className={inputClass} /></Field>
        <Field label="Description" className="col-span-2 md:col-span-3"><textarea name="description" required className={`${inputClass} h-16 resize-none`} /></Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2"><input name="membersOnly" type="checkbox" /> Members only</label>
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="px-3 py-1.5 text-[11px]">Cancel</Button>
          <Button type="submit" disabled={busy} className="px-3 py-1.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-50">Add book</Button>
        </div>
      </div>
    </form>
  );
}

function BooksTab() {
  const { rows, error, load, setError } = useList('/api/admin/books');
  return (
    <>
      {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
      <NewBookForm onSaved={load} onError={setError} />
      {rows === null && !error && <p className="mt-3 text-xs text-muted">Loading books…</p>}
      <ul className="mt-3 space-y-2">
        {rows?.map((b) => <BookRow key={b.id} book={b} onSaved={load} onError={setError} />)}
      </ul>
      <p className="mt-3 text-[10px] text-muted">Storefront pages show these changes after a page reload.</p>
    </>
  );
}

// ---- Coupons --------------------------------------------------------------------------------

function CouponsTab() {
  const { rows, error, load, setError } = useList('/api/admin/coupons');
  const [busy, setBusy] = useState(false);

  const add = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    try {
      await api('POST', '/api/admin/coupons', {
        code: f.get('code'),
        amount: Number(f.get('amount')),
        minSubtotal: Number(f.get('minSubtotal') || 0),
        expiresAt: fromLocalInput(f.get('expiresAt')),
      });
      form.reset();
      setError('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (c) => {
    try {
      await api('PATCH', `/api/admin/coupons/${encodeURIComponent(c.code)}`, { active: !c.active });
      setError('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <form onSubmit={add} className="mt-3 border border-line bg-layer p-3 text-[11px]">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Field label="Code"><input name="code" required className={inputClass} /></Field>
          <Field label="Discount (₹)"><input name="amount" type="number" min="1" step="1" required className={inputClass} /></Field>
          <Field label="Minimum spend (₹)"><input name="minSubtotal" type="number" min="0" step="1" className={inputClass} /></Field>
          <Field label="Expires"><input name="expiresAt" type="datetime-local" className={inputClass} /></Field>
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="submit" disabled={busy} className="px-3 py-1.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-50">Add coupon</Button>
        </div>
      </form>
      {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
      <ul className="mt-3 space-y-2">
        {rows?.map((c) => (
          <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 border border-line bg-layer p-3 text-[11px]">
            <div>
              <p className="text-sm font-medium">{c.code} <span className="text-muted">· {formatPrice(c.amount)} off</span></p>
              <p className="text-muted">
                {c.minSubtotal > 0 ? `Min spend ${formatPrice(c.minSubtotal)}` : 'No minimum'}
                {c.expiresAt && ` · expires ${formatDate(c.expiresAt)}`}
                {!c.active && ' · disabled'}
              </p>
            </div>
            <Button type="button" variant="secondary" onClick={() => toggle(c)} className="px-3 py-1.5 text-[11px]">{c.active ? 'Disable' : 'Enable'}</Button>
          </li>
        ))}
      </ul>
    </>
  );
}

// ---- Page -----------------------------------------------------------------------------------

const TABS = [
  { id: 'orders', label: 'Orders', Component: OrdersTab },
  { id: 'books', label: 'Books', Component: BooksTab },
  { id: 'coupons', label: 'Coupons', Component: CouponsTab },
];

export default function Admin() {
  const [tab, setTab] = useState('orders');
  const Active = TABS.find((t) => t.id === tab).Component;

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="p-3 sm:p-4">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Admin' }]} />
        <h1 className="mt-2 text-xs">Store administration</h1>
        <div role="tablist" className="mt-3 flex border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-xs hover:bg-layer-2 ${tab === t.id ? 'border-b-2 border-brand font-semibold' : 'text-muted'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Active key={tab} />
        <Footer />
      </main>
    </div>
  );
}
