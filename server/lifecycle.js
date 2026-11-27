import { requireUser } from './auth.js';
import { refundOrder } from './payments.js';

export const RETURN_WINDOW_DAYS = 7;

// placed -> shipped -> delivered -> return_requested -> returned
// placed -> cancelled
const STATUSES = ['placed', 'shipped', 'delivered', 'cancelled', 'return_requested', 'returned'];

export async function initLifecycle(pool) {
  await pool.query(`
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'placed'
      CHECK (status IN (${STATUSES.map((s) => `'${s}'`).join(', ')}));
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS return_reason TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS return_requested_at TIMESTAMPTZ;
  `);
}

/** Adds the actions the customer may take, so the UI never has to re-implement the rules. */
export function withActions(row) {
  const deliveredAt = row.deliveredAt ? new Date(row.deliveredAt) : null;
  const withinWindow = deliveredAt && Date.now() - deliveredAt.getTime() <= RETURN_WINDOW_DAYS * 86400000;
  return {
    ...row,
    canCancel: row.status === 'placed',
    canReturn: row.status === 'delivered' && Boolean(withinWindow),
  };
}

export function registerLifecycleRoutes(app, pool) {
  const parseId = (req) => {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  /** Explains why an update matched nothing: unknown/not yours (404) or wrong state (409). */
  async function explainMiss(res, id, userId, message) {
    const { rows } = await pool.query('SELECT 1 FROM orders WHERE id = $1 AND user_id = $2', [id, userId]);
    return rows.length ? res.status(409).json({ error: message }) : res.status(404).json({ error: 'Order not found' });
  }

  app.post('/api/orders/:id/cancel', requireUser, async (req, res) => {
    const id = parseId(req);
    if (!id) return res.status(404).json({ error: 'Order not found' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rowCount } = await client.query(
        `UPDATE orders SET status = 'cancelled', cancelled_at = now()
          WHERE id = $1 AND user_id = $2 AND status = 'placed'`,
        [id, req.user.id],
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        return explainMiss(res, id, req.user.id, 'Only orders that have not shipped can be cancelled');
      }
      const refund = await refundOrder(client, id);
      await client.query('COMMIT');
      res.json({ ok: true, refund });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(err);
      res.status(500).json({ error: 'Could not cancel order' });
    } finally {
      client.release();
    }
  });

  app.post('/api/orders/:id/return', requireUser, async (req, res) => {
    const id = parseId(req);
    if (!id) return res.status(404).json({ error: 'Order not found' });
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!reason) return res.status(400).json({ error: 'Please tell us why you are returning this order' });
    if (reason.length > 200) return res.status(400).json({ error: 'Reason must be 200 characters or fewer' });

    try {
      const returnRef = `RT${Date.now().toString(36).toUpperCase()}${id}`;
      const { rows } = await pool.query(
        `WITH upd AS (
           UPDATE orders SET status = 'return_requested', return_reason = $3, return_requested_at = now()
            WHERE id = $1 AND user_id = $2 AND status = 'delivered'
              AND delivered_at > now() - ($4 || ' days')::interval
            RETURNING id
         ), ship AS (
           INSERT INTO shipments (order_id, return_tracking_number)
           SELECT id, $5 FROM upd
           ON CONFLICT (order_id) DO UPDATE SET return_tracking_number = EXCLUDED.return_tracking_number
         )
         SELECT count(*)::int AS n FROM upd`,
        [id, req.user.id, reason, String(RETURN_WINDOW_DAYS), returnRef],
      );
      if (!rows[0].n) {
        return explainMiss(res, id, req.user.id, `Only delivered orders can be returned, within ${RETURN_WINDOW_DAYS} days of delivery`);
      }
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Could not request return' });
    }
  });
}
