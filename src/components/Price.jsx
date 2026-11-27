import { formatPrice } from '../data/books.js';

/** Current price, with the list price struck through while a book is on sale. */
export default function Price({ book }) {
  return (
    <>
      {formatPrice(book.price)}
      {book.listPrice && (
        <>
          <s className="ml-2 text-[0.7em] font-normal text-muted">{formatPrice(book.listPrice)}</s>
          <span className="ml-2 bg-green-700 px-1.5 py-0.5 align-middle text-[0.6em] font-normal text-white">Sale</span>
        </>
      )}
    </>
  );
}
