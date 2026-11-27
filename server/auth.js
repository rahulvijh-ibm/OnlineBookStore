import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 7;
const COOKIE = 'sid';

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, keyHex] = stored.split(':');
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function readCookie(req, name) {
  const match = (req.headers.cookie ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

export async function initAuth(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id             SERIAL PRIMARY KEY,
      name           TEXT NOT NULL,
      email          TEXT NOT NULL,
      password_hash  TEXT NOT NULL,
      role           TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email));
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash  TEXT PRIMARY KEY,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at  TIMESTAMPTZ NOT NULL
    );
    ALTER TABLE addresses ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id);
    ALTER TABLE orders    ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id);
  `);
}

/** Sets req.user (or null) from the session cookie. Guests simply have req.user === null. */
export const loadUser = (pool) => async (req, _res, next) => {
  req.user = null;
  const token = readCookie(req, COOKIE);
  if (token) {
    try {
      const { rows } = await pool.query(
        `SELECT u.id, u.name, u.email, u.role
           FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = $1 AND s.expires_at > now()`,
        [sha256(token)],
      );
      req.user = rows[0] ?? null;
    } catch (err) {
      return next(err);
    }
  }
  next();
};

export const requireUser = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: 'Please log in' });

export const requireRole = (role) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Please log in' });
  if (req.user.role !== role) return res.status(403).json({ error: 'Not allowed' });
  next();
};

export function registerAuthRoutes(app, pool) {
  async function startSession(res, userId) {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)`,
      [sha256(token), userId, String(SESSION_DAYS)],
    );
    res.setHeader(
      'Set-Cookie',
      `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`,
    );
  }

  app.post('/api/auth/register', async (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Name is required' });
    if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Valid email is required' });
    if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    try {
      const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING RETURNING id, name, email, role`,
        [name.trim(), email.trim(), await hashPassword(password)],
      );
      if (!rows[0]) return res.status(409).json({ error: 'An account with this email already exists' });
      await startSession(res, rows[0].id);
      res.status(201).json({ user: publicUser(rows[0]) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Could not create account' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Email and password are required' });

    try {
      const { rows } = await pool.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email.trim()]);
      const user = rows[0];
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        return res.status(401).json({ error: 'Incorrect email or password' });
      }
      await startSession(res, user.id);
      res.json({ user: publicUser(user) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Could not log in' });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    const token = readCookie(req, COOKIE);
    try {
      if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
    } catch (err) {
      console.error(err);
    }
    res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));
}
