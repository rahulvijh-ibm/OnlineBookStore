import crypto from 'node:crypto';
import { requireUser } from './auth.js';
import { quoteShipping } from './shipping.js';
import { getBooksByIds } from './catalog.js';

export const TAX = 62; // flat tax, unchanged from the original checkout screen
export const METHODS = ['Credit Card', 'Debit card', 'UPI', 'Wallet'];
const POINT_EVERY = 100; // earn 1 gift point per 100 spent on books (after coupon); 1 point = 1 rupee when redeemed
const MAX_QTY = 99;
const MAX_TOPUP = 50000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const newReference = (prefix) => `${prefix}${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

/**
 * Simulated payment gateway. Nothing is charged. Replace this one function with a real
 * gateway call (Razorpay, Stripe, ...) to take real payments; card data must never reach our server.
 */
function chargeGateway() {
  return { reference: newReference('PAY') };
}

export async function initPayments(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS coupons (
      code          TEXT PRIMARY KEY,
      amount        INTEGER NOT NULL CHECK (amount > 0),
      min_subtotal  INTEGER NOT NULL DEFAULT 0,
      active        BOOLEAN NOT NULL DEFAULT true,
      expires_at    TIMESTAMPTZ
    );
    INSERT INTO coupons (code, amount) VALUES ('SAVE300', 300) ON CONFLICT DO NOTHING;

    CREATE TABLE IF NOT EXISTS ledger (
      id          SERIAL PRIMARY KEY,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account     TEXT NOT NULL CHECK (account IN ('wallet', 'points')),
      amount      INTEGER NOT NULL,
      reason      TEXT NOT NULL,
      order_id    INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS ledger_user_account ON ledger (user_id, account);

    CREATE TABLE IF NOT EXISTS payments (
      id                SERIAL PRIMARY KEY,
      order_id          INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
      method            TEXT NOT NULL,
      amount            INTEGER NOT NULL CHECK (amount >= 0),
      status            TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'refunded')),
      reference         TEXT NOT NULL,
      refund_reference  TEXT,
      refunded_at       TIMESTAMPTZ,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal        INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax             INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount        INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS points_redeemed INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS points_earned   INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code     TEXT;
  `);
}

async function balance(db, userId, account) {
  const { rows } = await db.query(
    'SELECT COALESCE(SUM(amount), 0)::int AS n FROM ledger WHERE user_id = $1 AND account = $2',
    [userId, account],
  );
  return rows[0].n;
}

const addLedger = (db, userId, account, amount, reason, orderId = null) =>
  db.query('INSERT INTO ledger (user_id, account, amount, reason, order_id) VALUES ($1,$2,$3,$4,$5)', [
    userId, account, amount, reason, orderId,
  ]);

async function normaliseItems(db, items) {
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Your cart is empty');
  const merged = new Map();
  for (const i of items) {
    if (!Number.isInteger(i?.bookId)) throw new HttpError(400, 'Unknown book in cart');
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > MAX_QTY) throw new HttpError(400, 'Invalid quantity');
    merged.set(i.bookId, (merged.get(i.bookId) ?? 0) + i.qty);
  }
  // Prices come from the database, including any sale price that is running right now.
  const found = new Map((await getBooksByIds(db, [...merged.keys()])).map((b) => [b.id, b]));
  return [...merged].map(([bookId, qty]) => {
    const book = found.get(bookId);
    if (!book) throw new HttpError(400, 'Unknown book in cart');
    return { bookId, qty, unitPrice: book.price };
  });
}

async function findCoupon(db, code, subtotal) {
  const { rows } = await db.query(
    `SELECT code, amount, min_subtotal FROM coupons
      WHERE code = $1 AND active AND (expires_at IS NULL OR expires_at > now())`,
    [code.trim().toUpperCase()],
  );
  const coupon = rows[0];
  if (!coupon) return { error: 'Invalid coupon' };
  if (subtotal < coupon.min_subtotal) return { error: `Add books worth ₹${coupon.min_subtotal} or more to use this coupon` };
  return { coupon };
}

/** The single source of truth for what an order costs. Prices come from the catalog, never from the browser. */
export async function priceCart(db, { userId, items, country, couponCode, redeemPoints }) {
  const lines = await normaliseItems(db, items);
  if (typeof country !== 'string' || !country.trim()) throw new HttpError(400, 'Country is required');

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const shipping = quoteShipping({ country, subtotal });

  let discount = 0;
  let appliedCode = null;
  let couponError = null;
  if (typeof couponCode === 'string' && couponCode.trim()) {
    const found = await findCoupon(db, couponCode, subtotal);
    if (found.error) couponError = found.error;
    else {
      discount = Math.min(found.coupon.amount, subtotal);
      appliedCode = found.coupon.code;
    }
  }

  const beforePoints = subtotal + TAX + shipping.charge - discount;
  const pointsAvailable = Math.max(0, await balance(db, userId, 'points'));
  const pointsRedeemed = redeemPoints ? Math.min(pointsAvailable, beforePoints) : 0;

  return {
    lines,
    subtotal,
    tax: TAX,
    shipping,
    discount,
    couponCode: appliedCode,
    couponError,
    pointsAvailable,
    pointsRedeemed,
    total: beforePoints - pointsRedeemed,
  };
}

/**
 * Refunds a paid order inside the caller's transaction: the money goes back to the original method
 * (the wallet is credited; for gateway payments a refund reference is recorded), redeemed points are
 * restored and points earned on the order are taken back. Safe to call twice.
 */
export async function refundOrder(client, orderId) {
  const { rows } = await client.query(
    `SELECT p.id, p.method, p.amount, o.user_id, o.points_redeemed, o.points_earned
       FROM payments p JOIN orders o ON o.id = p.order_id
      WHERE p.order_id = $1 AND p.status = 'paid'
        FOR UPDATE OF p`,
    [orderId],
  );
  const p = rows[0];
  if (!p) return null;

  const reference = newReference('RF');
  await client.query(
    `UPDATE payments SET status = 'refunded', refund_reference = $2, refunded_at = now() WHERE id = $1`,
    [p.id, reference],
  );
  if (p.method === 'Wallet' && p.amount > 0) await addLedger(client, p.user_id, 'wallet', p.amount, `Refund for order #${orderId}`, orderId);
  if (p.points_redeemed > 0) await addLedger(client, p.user_id, 'points', p.points_redeemed, `Points returned for order #${orderId}`, orderId);
  if (p.points_earned > 0) await addLedger(client, p.user_id, 'points', -p.points_earned, `Points reversed for order #${orderId}`, orderId);
  return { amount: p.amount, method: p.method, reference };
}

export function registerPaymentRoutes(app, pool) {
  const fail = (res, err, fallback) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    return res.status(500).json({ error: fallback });
  };

  app.get('/api/account/balances', requireUser, async (req, res) => {
    try {
      res.json({ wallet: await balance(pool, req.user.id, 'wallet'), points: Math.max(0, await balance(pool, req.user.id, 'points')) });
    } catch (err) {
      fail(res, err, 'Could not load balances');
    }
  });

  // Sandbox top-up: no real money moves. Wire chargeGateway() to a real gateway before going live.
  app.post('/api/wallet/topup', requireUser, async (req, res) => {
    const amount = req.body?.amount;
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_TOPUP) {
      return res.status(400).json({ error: `Enter a whole amount between 1 and ${MAX_TOPUP}` });
    }
    try {
      const { reference } = chargeGateway();
      await addLedger(pool, req.user.id, 'wallet', amount, `Wallet top-up (${reference})`);
      res.status(201).json({ wallet: await balance(pool, req.user.id, 'wallet'), reference });
    } catch (err) {
      fail(res, err, 'Could not add money');
    }
  });

  app.post('/api/pricing/quote', requireUser, async (req, res) => {
    try {
      const { lines, ...quote } = await priceCart(pool, { userId: req.user.id, ...req.body });
      res.json(quote);
    } catch (err) {
      fail(res, err, 'Could not price your cart');
    }
  });

  app.post('/api/orders', requireUser, async (req, res) => {
    const { addressId, items, couponCode, redeemPoints, method, expectedTotal } = req.body ?? {};
    if (!METHODS.includes(method)) return res.status(400).json({ error: 'Choose a payment method' });
    if (!Number.isInteger(addressId)) return res.status(400).json({ error: 'Address is required' });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Serialise this user's money movements so two checkouts cannot spend the same balance twice.
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);

      const addr = await client.query('SELECT country FROM addresses WHERE id = $1 AND user_id = $2', [addressId, req.user.id]);
      if (!addr.rows[0]) throw new HttpError(400, 'Address not found');

      const price = await priceCart(client, { userId: req.user.id, items, country: addr.rows[0].country, couponCode, redeemPoints: Boolean(redeemPoints) });
      if (price.couponError) throw new HttpError(400, price.couponError);
      if (Number.isInteger(expectedTotal) && expectedTotal !== price.total) {
        throw new HttpError(409, 'Prices have changed. Please review your order.');
      }
      if (method === 'Wallet' && price.total > 0 && (await balance(client, req.user.id, 'wallet')) < price.total) {
        throw new HttpError(400, 'Insufficient wallet balance');
      }

      const pointsEarned = Math.floor((price.subtotal - price.discount) / POINT_EVERY);
      const { rows } = await client.query(
        `INSERT INTO orders (address_id, total, user_id, subtotal, tax, discount, points_redeemed, points_earned, coupon_code)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [addressId, price.total, req.user.id, price.subtotal, price.tax, price.discount, price.pointsRedeemed, pointsEarned, price.couponCode],
      );
      const orderId = rows[0].id;

      for (const l of price.lines) {
        await client.query('INSERT INTO order_items (order_id, book_id, qty, unit_price) VALUES ($1,$2,$3,$4)', [
          orderId, l.bookId, l.qty, l.unitPrice,
        ]);
      }
      await client.query(
        'INSERT INTO shipments (order_id, charge, estimated_from, estimated_to) VALUES ($1,$2,$3,$4)',
        [orderId, price.shipping.charge, price.shipping.estimatedFrom, price.shipping.estimatedTo],
      );

      if (price.pointsRedeemed > 0) await addLedger(client, req.user.id, 'points', -price.pointsRedeemed, `Points used on order #${orderId}`, orderId);
      if (method === 'Wallet' && price.total > 0) await addLedger(client, req.user.id, 'wallet', -price.total, `Payment for order #${orderId}`, orderId);
      if (pointsEarned > 0) await addLedger(client, req.user.id, 'points', pointsEarned, `Points earned on order #${orderId}`, orderId);

      const { reference } = chargeGateway();
      await client.query('INSERT INTO payments (order_id, method, amount, reference) VALUES ($1,$2,$3,$4)', [
        orderId, method, price.total, reference,
      ]);

      await client.query('COMMIT');
      res.status(201).json({ id: orderId, total: price.total, method, paymentReference: reference, pointsEarned });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      fail(res, err, 'Could not place order');
    } finally {
      client.release();
    }
  });
}
