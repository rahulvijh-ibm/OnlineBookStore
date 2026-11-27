import { requireRole } from './auth.js';
import { refundOrder } from './payments.js';

const admin = requireRole('admin');
const isInt = (v, min = 0) => Number.isInteger(v) && v >= min;
const isText = (v) => typeof v === 'string' && v.trim().length > 0;

const parseId = (req) => {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const parseTags = (v) =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [])
    .map((t) => String(t).trim())
    .filter(Boolean);

/** Admin screens: every order, return approval (with refund), book management and coupons. */
export function registerAdminRoutes(app, pool) {
  const fail = (res, err, message) => {
    console.error(err);
    res.status(500).json({ error: message });
  };

  // ---- Orders -------------------------------------------------------------------------------

  app.get('/api/admin/orders', admin, async (_req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT o.id, o.total, o.created_at AS "createdAt", o.status, o.return_reason AS "returnReason",
                u.name AS "customerName", u.email AS "customerEmail",
                p.method AS "paymentMethod", p.status AS "paymentStatus", p.amount AS "amountPaid",
                s.tracking_number AS "trackingNumber", s.return_tracking_number AS "returnTrackingNumber",
                COALESCE(json_agg(json_build_object('bookId', i.book_id, 'title', b.title, 'qty', i.qty) ORDER BY i.id)
                         FILTER (WHERE i.id IS NOT NULL), '[]') AS items
           FROM orders o
           LEFT JOIN users u ON u.id = o.user_id
           LEFT JOIN order_items i ON i.order_id = o.id
           LEFT JOIN books b ON b.id = i.book_id
           LEFT JOIN payments p ON p.order_id = o.id
           LEFT JOIN shipments s ON s.order_id = o.id
          GROUP BY o.id, u.id, p.id, s.order_id
          ORDER BY o.created_at DESC, o.id DESC
          LIMIT 200`,
      );
      res.json(rows);
    } catch (err) {
      fail(res, err, 'Could not load orders');
    }
  });

  // Approving a return closes the order and refunds the payment in one transaction.
  app.post('/api/admin/orders/:id/approve-return', admin, async (req, res) => {
    const id = parseId(req);
    if (!id) return res.status(404).json({ error: 'Order not found' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rowCount } = await client.query(
        `UPDATE orders SET status = 'returned' WHERE id = $1 AND status = 'return_requested'`,
        [id],
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        const exists = await pool.query('SELECT 1 FROM orders WHERE id = $1', [id]);
        return exists.rows.length
          ? res.status(409).json({ error: 'Only orders with a return request can be approved' })
          : res.status(404).json({ error: 'Order not found' });
      }
      const refund = await refundOrder(client, id);
      await client.query('COMMIT');
      res.json({ ok: true, refund });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      fail(res, err, 'Could not approve return');
    } finally {
      client.release();
    }
  });

  // ---- Books --------------------------------------------------------------------------------

  const BOOK_COLUMNS = `id, title, author, brand, price, sale_price AS "salePrice", sale_ends_at AS "saleEndsAt",
                        format, category, tags, active, members_only AS "membersOnly", sold`;

  app.get('/api/admin/books', admin, async (_req, res) => {
    try {
      const { rows } = await pool.query(`SELECT ${BOOK_COLUMNS} FROM books ORDER BY id`);
      res.json(rows);
    } catch (err) {
      fail(res, err, 'Could not load books');
    }
  });

  app.post('/api/admin/books', admin, async (req, res) => {
    const b = req.body ?? {};
    for (const f of ['title', 'author', 'brand', 'format', 'description']) {
      if (!isText(b[f])) return res.status(400).json({ error: `${f} is required` });
    }
    if (!isInt(b.price)) return res.status(400).json({ error: 'Price must be a whole number of rupees' });
    const tags = parseTags(b.tags);
    try {
      const { rows } = await pool.query(
        `INSERT INTO books (title, author, brand, price, format, category, tags, description, cover, delivery, shelf, members_only)
         VALUES ($1,$2,$3,$4,$5,$6,$7::text[],$8,$9::jsonb,'3–5 days','new',$10)
         RETURNING ${BOOK_COLUMNS}`,
        [
          b.title.trim(), b.author.trim(), b.brand.trim(), b.price, b.format.trim(),
          isText(b.category) ? b.category.trim() : null, tags, b.description.trim(),
          JSON.stringify({ bg: '#2b2b2b', fg: '#ffffff', accent: '#78a9ff' }), Boolean(b.membersOnly),
        ],
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      fail(res, err, 'Could not add book');
    }
  });

  app.patch('/api/admin/books/:id', admin, async (req, res) => {
    const id = parseId(req);
    if (!id) return res.status(404).json({ error: 'Book not found' });
    const b = req.body ?? {};
    try {
      const current = (await pool.query('SELECT price, sale_price FROM books WHERE id = $1', [id])).rows[0];
      if (!current) return res.status(404).json({ error: 'Book not found' });

      const sets = [];
      const values = [];
      const set = (column, value, cast = '') => {
        values.push(value);
        sets.push(`${column} = $${values.length}${cast}`);
      };

      if ('price' in b) {
        if (!isInt(b.price)) return res.status(400).json({ error: 'Price must be a whole number of rupees' });
        set('price', b.price);
      }
      if ('brand' in b) {
        if (!isText(b.brand)) return res.status(400).json({ error: 'Brand is required' });
        set('brand', b.brand.trim());
      }
      if ('salePrice' in b) {
        if (b.salePrice !== null && !isInt(b.salePrice)) return res.status(400).json({ error: 'Sale price must be a whole number or empty' });
        set('sale_price', b.salePrice);
        if (b.salePrice === null && !('saleEndsAt' in b)) set('sale_ends_at', null);
      }
      if ('saleEndsAt' in b) {
        if (b.saleEndsAt !== null && Number.isNaN(new Date(b.saleEndsAt).getTime())) return res.status(400).json({ error: 'Invalid sale end date' });
        set('sale_ends_at', b.saleEndsAt === null ? null : new Date(b.saleEndsAt).toISOString());
      }
      for (const [key, column] of [['active', 'active'], ['membersOnly', 'members_only']]) {
        if (key in b) {
          if (typeof b[key] !== 'boolean') return res.status(400).json({ error: `${key} must be true or false` });
          set(column, b[key]);
        }
      }
      if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });

      const price = 'price' in b ? b.price : current.price;
      const salePrice = 'salePrice' in b ? b.salePrice : current.sale_price;
      if (salePrice !== null && salePrice >= price) return res.status(400).json({ error: 'Sale price must be lower than the price' });

      values.push(id);
      const { rows } = await pool.query(`UPDATE books SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING ${BOOK_COLUMNS}`, values);
      res.json(rows[0]);
    } catch (err) {
      fail(res, err, 'Could not update book');
    }
  });

  // ---- Coupons ------------------------------------------------------------------------------

  const COUPON_COLUMNS = `code, amount, min_subtotal AS "minSubtotal", active, expires_at AS "expiresAt"`;

  app.get('/api/admin/coupons', admin, async (_req, res) => {
    try {
      const { rows } = await pool.query(`SELECT ${COUPON_COLUMNS} FROM coupons ORDER BY code`);
      res.json(rows);
    } catch (err) {
      fail(res, err, 'Could not load coupons');
    }
  });

  app.post('/api/admin/coupons', admin, async (req, res) => {
    const { code, amount, minSubtotal = 0, expiresAt = null } = req.body ?? {};
    if (!isText(code) || !/^[A-Za-z0-9_-]{3,20}$/.test(code.trim())) return res.status(400).json({ error: 'Code must be 3-20 letters, numbers, - or _' });
    if (!isInt(amount, 1)) return res.status(400).json({ error: 'Amount must be a whole number above 0' });
    if (!isInt(minSubtotal)) return res.status(400).json({ error: 'Minimum spend must be a whole number' });
    if (expiresAt !== null && Number.isNaN(new Date(expiresAt).getTime())) return res.status(400).json({ error: 'Invalid expiry date' });
    try {
      const { rows } = await pool.query(
        `INSERT INTO coupons (code, amount, min_subtotal, expires_at) VALUES ($1,$2,$3,$4)
         ON CONFLICT (code) DO NOTHING RETURNING ${COUPON_COLUMNS}`,
        [code.trim().toUpperCase(), amount, minSubtotal, expiresAt === null ? null : new Date(expiresAt).toISOString()],
      );
      if (!rows[0]) return res.status(409).json({ error: 'A coupon with this code already exists' });
      res.status(201).json(rows[0]);
    } catch (err) {
      fail(res, err, 'Could not add coupon');
    }
  });

  app.patch('/api/admin/coupons/:code', admin, async (req, res) => {
    if (typeof req.body?.active !== 'boolean') return res.status(400).json({ error: 'active must be true or false' });
    try {
      const { rows } = await pool.query(
        `UPDATE coupons SET active = $2 WHERE code = $1 RETURNING ${COUPON_COLUMNS}`,
        [String(req.params.code).toUpperCase(), req.body.active],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Coupon not found' });
      res.json(rows[0]);
    } catch (err) {
      fail(res, err, 'Could not update coupon');
    }
  });
}
