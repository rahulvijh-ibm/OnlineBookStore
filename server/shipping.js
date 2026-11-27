import { requireRole } from './auth.js';

const FREE_SHIPPING_FROM = 500; // domestic orders at or above this subtotal ship free
const RATES = {
  domestic: { charge: 40, days: [3, 5] },
  international: { charge: 250, days: [7, 10] },
};

const isoDate = (d) => d.toISOString().slice(0, 10);
const addDays = (from, n) => new Date(from.getTime() + n * 86400000);

/** Shipping charge and delivery window for a destination country and item subtotal. */
export function quoteShipping({ country, subtotal }, now = new Date()) {
  const domestic = String(country).trim().toLowerCase() === 'india';
  const rate = domestic ? RATES.domestic : RATES.international;
  const [minDays, maxDays] = rate.days;
  return {
    charge: domestic && subtotal >= FREE_SHIPPING_FROM ? 0 : rate.charge,
    minDays,
    maxDays,
    estimatedFrom: isoDate(addDays(now, minDays)),
    estimatedTo: isoDate(addDays(now, maxDays)),
  };
}

export async function initShipping(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shipments (
      order_id                INTEGER PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
      charge                  INTEGER NOT NULL DEFAULT 0,
      estimated_from          DATE,
      estimated_to            DATE,
      carrier                 TEXT NOT NULL DEFAULT 'BookWorm Express',
      tracking_number         TEXT,
      shipped_at              TIMESTAMPTZ,
      return_tracking_number  TEXT
    )
  `);
}

export function registerShippingRoutes(app, pool) {
  app.get('/api/shipping/quote', (req, res) => {
    const { country } = req.query;
    const subtotal = Number(req.query.subtotal);
    if (typeof country !== 'string' || !country.trim()) return res.status(400).json({ error: 'Country is required' });
    if (!Number.isInteger(subtotal) || subtotal < 0) return res.status(400).json({ error: 'Invalid subtotal' });
    res.json(quoteShipping({ country, subtotal }));
  });

  const parseId = (req) => {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  async function explainMiss(res, id, message) {
    const { rows } = await pool.query('SELECT 1 FROM orders WHERE id = $1', [id]);
    return rows.length ? res.status(409).json({ error: message }) : res.status(404).json({ error: 'Order not found' });
  }

  app.post('/api/admin/orders/:id/ship', requireRole('admin'), async (req, res) => {
    const id = parseId(req);
    if (!id) return res.status(404).json({ error: 'Order not found' });
    const tracking = `BW${Date.now().toString(36).toUpperCase()}${id}`;
    try {
      const { rows } = await pool.query(
        `WITH upd AS (
           UPDATE orders SET status = 'shipped' WHERE id = $1 AND status = 'placed' RETURNING id
         ), ship AS (
           INSERT INTO shipments (order_id, tracking_number, shipped_at)
           SELECT id, $2, now() FROM upd
           ON CONFLICT (order_id) DO UPDATE SET tracking_number = EXCLUDED.tracking_number, shipped_at = EXCLUDED.shipped_at
         )
         SELECT count(*)::int AS n FROM upd`,
        [id, tracking],
      );
      if (!rows[0].n) return explainMiss(res, id, 'Only placed orders can be shipped');
      res.json({ ok: true, trackingNumber: tracking });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Could not ship order' });
    }
  });

  app.post('/api/admin/orders/:id/deliver', requireRole('admin'), async (req, res) => {
    const id = parseId(req);
    if (!id) return res.status(404).json({ error: 'Order not found' });
    try {
      const { rowCount } = await pool.query(
        `UPDATE orders SET status = 'delivered', delivered_at = now() WHERE id = $1 AND status = 'shipped'`,
        [id],
      );
      if (!rowCount) return explainMiss(res, id, 'Only shipped orders can be delivered');
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Could not mark order delivered' });
    }
  });
}
