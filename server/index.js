import express from 'express';
import pg from 'pg';
import { initAuth, loadUser, registerAuthRoutes, requireUser } from './auth.js';
import { initLifecycle, registerLifecycleRoutes, withActions } from './lifecycle.js';
import { initShipping, registerShippingRoutes } from './shipping.js';
import { initPayments, registerPaymentRoutes } from './payments.js';
import { initCatalog, registerCatalogRoutes } from './catalog.js';
import { registerAdminRoutes } from './admin.js';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/bookstore',
});

await pool.query(`
  CREATE TABLE IF NOT EXISTS addresses (
    id            SERIAL PRIMARY KEY,
    first_name    TEXT NOT NULL,
    last_name     TEXT NOT NULL,
    address       TEXT NOT NULL,
    email         TEXT NOT NULL,
    city          TEXT NOT NULL,
    pin           TEXT NOT NULL,
    country_code  TEXT NOT NULL,
    phone         TEXT NOT NULL,
    state         TEXT NOT NULL,
    country       TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`);

await pool.query(`
  CREATE TABLE IF NOT EXISTS orders (
    id          SERIAL PRIMARY KEY,
    address_id  INTEGER REFERENCES addresses(id),
    total       INTEGER NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id          SERIAL PRIMARY KEY,
    order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    book_id     INTEGER NOT NULL,
    qty         INTEGER NOT NULL CHECK (qty > 0),
    unit_price  INTEGER NOT NULL
  )
`);

await initAuth(pool);
await initLifecycle(pool);
await initShipping(pool);
await initCatalog(pool);
await initPayments(pool);

const FIELDS = ['firstName', 'lastName', 'address', 'email', 'city', 'pin', 'countryCode', 'phone', 'state', 'country'];

const app = express();
app.use(express.json());
app.use(loadUser(pool));
registerAuthRoutes(app, pool);
registerLifecycleRoutes(app, pool);
registerShippingRoutes(app, pool);
registerCatalogRoutes(app, pool);
registerPaymentRoutes(app, pool);
registerAdminRoutes(app, pool);

app.post('/api/addresses', requireUser, async (req, res) => {
  const body = req.body ?? {};
  const missing = FIELDS.filter((f) => typeof body[f] !== 'string' || !body[f].trim());
  if (missing.length) return res.status(400).json({ error: `Missing: ${missing.join(', ')}` });
  if (!/^[0-9]{7,15}$/.test(body.phone)) return res.status(400).json({ error: 'Invalid phone number' });

  try {
    const { rows } = await pool.query(
      `INSERT INTO addresses
         (first_name, last_name, address, email, city, pin, country_code, phone, state, country, user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id`,
      [...FIELDS.map((f) => body[f].trim()), req.user.id],
    );
    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not save address' });
  }
});

app.get('/api/orders', requireUser, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.total, o.created_at AS "createdAt", o.status, o.delivered_at AS "deliveredAt", o.return_reason AS "returnReason",
              o.subtotal, o.tax, o.discount, o.coupon_code AS "couponCode",
              o.points_redeemed AS "pointsRedeemed", o.points_earned AS "pointsEarned",
              s.charge AS "shippingCharge", s.estimated_from::text AS "estimatedFrom", s.estimated_to::text AS "estimatedTo",
              s.tracking_number AS "trackingNumber", s.return_tracking_number AS "returnTrackingNumber",
              p.method AS "paymentMethod", p.status AS "paymentStatus", p.reference AS "paymentReference",
              p.refund_reference AS "refundReference", p.amount AS "amountPaid",
              COALESCE(json_agg(json_build_object('bookId', i.book_id, 'qty', i.qty, 'unitPrice', i.unit_price,
                                                  'title', b.title, 'author', b.author, 'cover', b.cover, 'image', b.image) ORDER BY i.id)
                       FILTER (WHERE i.id IS NOT NULL), '[]') AS items
       FROM orders o
       LEFT JOIN order_items i ON i.order_id = o.id
       LEFT JOIN books b ON b.id = i.book_id
       LEFT JOIN shipments s ON s.order_id = o.id
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id, s.order_id, p.id
       ORDER BY o.created_at DESC, o.id DESC`,
      [req.user.id],
    );
    res.json(rows.map(withActions));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load orders' });
  }
});

const port = process.env.PORT ?? 3001;
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
