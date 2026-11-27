# Book Worm: Online Book Store

React 19 + Vite + Tailwind frontend, Express 5 + PostgreSQL backend.

## Setup

1. Install Node 20+ and PostgreSQL, then create a database:

   ```
   createdb bookstore
   ```

2. Install dependencies:

   ```
   npm install
   ```

3. Start the API (port 3001). Tables and the 9 sample books are created on first start:

   ```
   npm run server
   ```

4. In another terminal, start the web app (port 5173, proxies `/api` to 3001):

   ```
   npm run dev
   ```

Open http://localhost:5173/.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/bookstore` | PostgreSQL connection. The default is for local development only. |
| `PORT` | `3001` | API port |

## Creating an admin

Admins can manage orders, books and coupons at `/admin`. Customers register in the app; admins are created from the command line:

```
$env:ADMIN_PASSWORD="choose-a-password"; node server/create-admin.js admin@example.com "Admin Name"
```

## Notes

- The wallet top-up and payment gateway are sandbox stubs. No real money moves.
- The cart is stored in the browser only.
- The Language, Format, Price Range and Sort dropdowns on the home page are placeholders.
