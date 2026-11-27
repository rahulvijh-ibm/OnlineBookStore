import { categories } from '../data/books.js';

/**
 * Category sidebar. Static on `lg`+, slide-over drawer below that (toggled via `open`).
 */
export default function Sidebar({ active, onSelect, open, onClose }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-20 bg-black/60 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        className={`fixed inset-y-0 left-0 top-12 z-20 w-56 overflow-y-auto border-r border-line bg-layer pt-2 transition-transform lg:static lg:top-auto lg:z-auto lg:w-40 lg:shrink-0 lg:translate-x-0 lg:bg-bg ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Categories"
      >
        <ul>
          {categories.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => { onSelect(c); onClose?.(); }}
                className={`block w-full border-l-2 px-3 py-1.5 text-left text-[11px] hover:bg-layer-2 ${active === c ? 'border-brand bg-layer-2 text-white' : 'border-transparent text-muted'}`}
              >
                {c}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </>
  );
}
