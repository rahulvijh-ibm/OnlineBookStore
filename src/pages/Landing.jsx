import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import Sidebar from '../components/Sidebar.jsx';
import FilterBar from '../components/FilterBar.jsx';
import BookCard from '../components/BookCard.jsx';
import Footer from '../components/Footer.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';

export default function Landing() {
  const { user } = useAuth();
  const { books, brands, loading, error } = useCatalog();
  const [category, setCategory] = useState('All');
  const [brand, setBrand] = useState('All');
  const [query, setQuery] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [recs, setRecs] = useState(null);

  // Recommendations depend on who is logged in: order history for members, best sellers for guests.
  useEffect(() => {
    let live = true;
    fetch('/api/recommendations')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => { if (live) setRecs(d); })
      .catch(() => { if (live) setRecs(null); });
    return () => { live = false; };
  }, [user?.id]);

  const matches = useMemo(
    () => (b) =>
      (category === 'All' || b.category === category || b.tags.includes(category)) &&
      (brand === 'All' || b.brand === brand) &&
      `${b.title} ${b.author}`.toLowerCase().includes(query.toLowerCase()),
    [category, brand, query],
  );

  const shelves = useMemo(() => {
    const list = [
      {
        key: 'recommended',
        title: recs?.basis === 'history' ? 'Recommended for You' : 'Popular Right Now',
        items: (recs?.items ?? []).filter(matches),
      },
      { key: 'sale', title: 'On Sale', items: books.filter((b) => b.listPrice && matches(b)) },
      { key: 'bestsellers', title: 'Bestsellers this Month', items: books.filter((b) => b.shelf === 'bestsellers' && matches(b)) },
      { key: 'new', title: 'New Launches', items: books.filter((b) => b.shelf === 'new' && matches(b)) },
    ];
    return list.filter((s) => s.items.length);
  }, [books, recs, matches]);

  return (
    <div className="min-h-screen bg-bg">
      <Navbar onMenuClick={() => setDrawer((d) => !d)} />
      <div className="flex">
        <Sidebar active={category} onSelect={setCategory} open={drawer} onClose={() => setDrawer(false)} />
        <main className="min-w-0 flex-1 p-3 sm:p-4">
          <FilterBar query={query} onQuery={setQuery} brand={brand} onBrand={setBrand} brands={brands} />

          {shelves.map((shelf) => (
            <section key={shelf.key} className="mt-5">
              <h2 className="mb-3 text-xs font-medium text-white">{shelf.title}</h2>
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
                {shelf.items.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
            </section>
          ))}

          {loading && <p className="mt-10 text-center text-sm text-muted">Loading books…</p>}
          {error && <p role="alert" className="mt-10 text-center text-sm text-red-400">{error}</p>}
          {!loading && !error && !shelves.length && <p className="mt-10 text-center text-sm text-muted">No books match your filters.</p>}
          <Footer />
        </main>
      </div>
    </div>
  );
}
