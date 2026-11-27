import { Link } from 'react-router-dom';
import BookCover from './BookCover.jsx';
import Icon from './Icon.jsx';
import Price from './Price.jsx';

function Meta({ book, showDescription }) {
  return (
    <div className="min-w-0 text-[11px] leading-relaxed text-white">
      <Link to={`/book/${book.id}`} className="block text-sm font-medium text-white hover:underline">{book.title}</Link>
      <p className="text-muted">by <a href="#author" className="text-link underline">{book.author}</a></p>
      {showDescription && <p className="mt-1 text-muted">{book.description}</p>}
      <p className="mt-2 text-white">{book.format}</p>
      <p className="text-link underline">{book.tags.join(', ')}</p>
      <p className="mt-2 text-base font-semibold"><Price book={book} /></p>
      <p className="mt-0.5 text-muted">Delivery by <strong className="text-white">{book.delivery}</strong></p>
    </div>
  );
}

/**
 * Reusable book card.
 * variant="default"  -> cover + details side by side (landing grid)
 * variant="compact"  -> smaller cover (related reads)
 * variant="cart"     -> checkout line with quantity stepper (`onQtyChange`)
 * variant="plain"    -> no panel background (modals)
 */
export default function BookCard({ book, variant = 'default', onQtyChange }) {
  const coverSize = variant === 'compact' ? 'w-16' : 'w-24 sm:w-28';

  return (
    <article className="flex gap-3">
      <Link to={`/book/${book.id}`} className={`${coverSize} shrink-0`} aria-label={book.title}>
        <BookCover book={book} className="w-full" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Meta book={book} showDescription />
        {variant === 'cart' && onQtyChange && (
          <div className="mt-2 inline-flex w-24 items-center justify-between border-b border-muted/60 px-2 py-1 text-xs">
            <span>{book.qty}</span>
            <span className="flex items-center gap-2">
              <button type="button" onClick={() => onQtyChange(book.qty - 1)} aria-label="Decrease quantity" className="hover:text-brand"><Icon name="minus" className="h-3 w-3" /></button>
              <button type="button" onClick={() => onQtyChange(book.qty + 1)} aria-label="Increase quantity" className="hover:text-brand"><Icon name="plus" className="h-3 w-3" /></button>
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
