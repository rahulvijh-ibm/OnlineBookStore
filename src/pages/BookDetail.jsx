import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import BookCover from '../components/BookCover.jsx';
import BookCard from '../components/BookCard.jsx';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import Footer from '../components/Footer.jsx';
import Price from '../components/Price.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useCart } from '../context/CartContext.jsx';

function Stars({ value, onPick }) {
  return (
    <span className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onPick}
          onClick={() => onPick?.(n)}
          aria-label={`${n} star`}
          className={n <= value ? 'text-yellow-400' : 'text-muted'}
        >
          <Icon name="star" className="h-3.5 w-3.5" filled={n <= value} />
        </button>
      ))}
    </span>
  );
}

export default function BookDetail() {
  const { id } = useParams();
  const { getBook, loading } = useCatalog();
  const book = getBook(id);
  const cart = useCart();
  const [review, setReview] = useState('');
  const [rating, setRating] = useState(0);
  const [wished, setWished] = useState(false);
  const [related, setRelated] = useState([]);

  // Cross-sell: books other customers bought with this one, falling back to books with shared tags.
  useEffect(() => {
    let live = true;
    setRelated([]);
    fetch(`/api/books/${id}/related`)
      .then((res) => (res.ok ? res.json() : []))
      .then((d) => { if (live) setRelated(d); })
      .catch(() => {});
    return () => { live = false; };
  }, [id]);

  if (loading) {
    return <div className="min-h-screen bg-bg"><Navbar /><p className="p-8 text-center text-xs text-muted">Loading…</p></div>;
  }

  if (!book) {
    return (
      <div className="min-h-screen bg-bg">
        <Navbar />
        <p className="p-8 text-center text-muted">Book not found. <Link to="/" className="text-link underline">Back to store</Link></p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="flex flex-col lg:flex-row">
        <main className="min-w-0 flex-1 p-3 sm:p-4">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Non-Fiction' }, { label: book.tags[1] ?? book.tags[0] }]} />

          <div className="mt-3 flex flex-col gap-5 md:flex-row">
            <div className="flex items-start gap-3">
              <BookCover book={book} className="w-36 sm:w-44 md:w-48" />
              <BookCover book={book} back className="w-36 sm:w-44 md:w-48" />
            </div>

            <div className="min-w-0 flex-1 text-xs">
              <h1 className="text-sm font-medium">{book.title}</h1>
              <p className="mt-0.5 text-muted">by <a href="#author" className="text-link underline">{book.author}</a></p>
              <p className="mt-1 text-muted">{book.description}</p>
              <p className="mt-2 text-muted">Published by: <a href="#publisher" className="text-link underline">{book.brand}</a></p>
              <p className="mt-3">{book.format}</p>
              <p className="text-link underline">{book.tags.join(', ')}</p>
              <p className="mt-3 text-2xl font-semibold"><Price book={book} /></p>
              <p className="text-muted">Delivery by <strong className="text-white">{book.delivery}</strong></p>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => cart.add(book.id)} icon={<Icon name="cart" />} className="min-w-40">Add to Cart</Button>
                <Button variant="secondary" onClick={() => setWished((w) => !w)} icon={<Icon name="bookmark" filled={wished} />} className="min-w-40">
                  {wished ? 'In Wishlist' : 'Add to Wishlist'}
                </Button>
              </div>

              <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-line pt-3 sm:grid-cols-3">
                <div><dt className="flex items-center gap-1 text-muted"><Icon name="globe" className="h-3 w-3" /> Language</dt><dd className="text-link underline">{book.language}</dd></div>
                <div><dt className="flex items-center gap-1 text-muted"><Icon name="star" className="h-3 w-3" /> Rating</dt><dd><Stars value={book.rating} /></dd></div>
                <div><dt className="text-muted">Sold</dt><dd>{book.sold} copies sold</dd></div>
              </dl>
            </div>
          </div>

          <section className="mt-6">
            <h2 className="text-sm">About the writer</h2>
            <div className="mt-3 flex items-start gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-layer-2 text-lg font-semibold">
                {book.author.split(' ').map((p) => p[0]).join('')}
              </div>
              <div className="text-[11px] text-muted">
                <p className="text-sm text-white">{book.author}</p>
                <p className="mt-1">{book.author} is a writer, minimalist, and productivity coach based in San Francisco. With a passion for intentional living, they have dedicated their career to helping readers simplify their lives — one habit, one space, and one thought at a time.</p>
              </div>
            </div>
          </section>

          <section className="mt-6">
            <h2 className="text-sm">Reviews</h2>
            <div className="mt-3 grid gap-5 md:grid-cols-2">
              <div>
                <div className="flex justify-between text-[10px] text-muted"><span>Leave Your Review</span><span>{review.length}/200</span></div>
                <textarea
                  value={review}
                  maxLength={200}
                  onChange={(e) => setReview(e.target.value)}
                  placeholder="Placeholder text"
                  className="mt-1 h-28 w-full resize-none border-b border-muted/50 bg-layer-2 p-2 text-xs placeholder:text-muted focus:outline-2 focus:outline-brand"
                />
                <div className="mt-2 flex items-center justify-between">
                  <Stars value={rating} onPick={setRating} />
                  <Button onClick={() => { setReview(''); setRating(0); }} icon={<Icon name="arrow" />} className="w-32">Submit</Button>
                </div>
              </div>
              <div className="text-[11px]">
                <p className="text-sm">John Smith</p>
                <p className="mt-1 text-muted">The accordion component delivers large amounts of content in a small space through progressive disclosure. The user gets key details about the underlying content and can choose to expand that content within the constraints of the accordion.</p>
                <div className="mt-2"><Stars value={5} /></div>
              </div>
            </div>
          </section>
          <Footer />
        </main>

        <aside className="border-t border-line p-3 sm:p-4 lg:w-72 lg:shrink-0 lg:border-l lg:border-t-0" aria-label="Related reads">
          <h2 className="mb-3 text-xs">Related Reads</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {related.map((b) => <BookCard key={b.id} book={b} variant="compact" />)}
          </div>
        </aside>
      </div>
    </div>
  );
}
