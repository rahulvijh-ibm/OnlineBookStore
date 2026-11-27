// Creates an admin account, or promotes an existing account to admin.
//   $env:ADMIN_PASSWORD="a-strong-password"; node server/create-admin.js admin@example.com "Store Admin"
// Run `npm run server` once first so the tables exist.
import pg from 'pg';
import { hashPassword } from './auth.js';

const [email, name = 'Store Admin'] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD;

if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length < 8) {
  console.error('Usage: set ADMIN_PASSWORD (8+ characters), then: node server/create-admin.js <email> ["Name"]');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/bookstore',
});

try {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (lower(email)) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash
     RETURNING id, email, role`,
    [name, email.trim(), await hashPassword(password)],
  );
  console.log(`Admin ready: ${rows[0].email} (user #${rows[0].id})`);
} catch (err) {
  console.error(err.code === '42P01' ? 'Tables are missing. Start the API once with `npm run server`, then retry.' : err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
