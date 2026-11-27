import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Landing from './pages/Landing.jsx';
import BookDetail from './pages/BookDetail.jsx';
import Checkout from './pages/Checkout.jsx';
import Payment from './pages/Payment.jsx';
import Confirmation from './pages/Confirmation.jsx';
import Orders from './pages/Orders.jsx';
import Login from './pages/Login.jsx';
import Admin from './pages/Admin.jsx';
import LoggedOut from './pages/LoggedOut.jsx';
import RequireAuth from './components/RequireAuth.jsx';

// Placeholder for nav links whose pages are out of scope for this UI test.
function Placeholder({ title }) {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <p className="p-8 text-center text-muted">{title} — coming soon. <Link to="/" className="text-link underline">Back to store</Link></p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/book/:id" element={<BookDetail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Login mode="register" />} />
      <Route path="/logged-out" element={<LoggedOut />} />
      <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
      <Route path="/payment" element={<RequireAuth><Payment /></RequireAuth>} />
      <Route path="/confirmation" element={<Confirmation />} />
      <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
      <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
      <Route path="/wishlist" element={<Placeholder title="My Wishlist" />} />
      <Route path="/writers" element={<Placeholder title="My Writers" />} />
      <Route path="*" element={<Placeholder title="Page not found" />} />
    </Routes>
  );
}
