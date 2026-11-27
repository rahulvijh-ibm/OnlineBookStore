import Icon from './Icon.jsx';

const selectClass =
  'w-full appearance-none border-b border-muted/50 bg-layer-2 px-3 py-2 pr-8 text-xs text-white focus:outline-2 focus:outline-brand';

function Field({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[10px] text-muted">{label}</span>
      <div className="relative">
        {children}
        <Icon name="chevron" className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
      </div>
    </label>
  );
}

/** Search box + filter selects. Wraps from 1 to 6 columns responsively. Brand is live; the rest are placeholders. */
export default function FilterBar({ query, onQuery, brand = 'All', onBrand, brands = [] }) {
  return (
    <div className="grid grid-cols-1 gap-2 border border-line bg-layer p-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr]">
      <label className="block min-w-0">
        <span className="mb-1 block text-[10px] text-muted">Search any book to read here</span>
        <div className="relative">
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search"
            className="w-full border-b border-muted/50 bg-layer-2 px-3 py-2 pr-8 text-xs text-white placeholder:text-muted focus:outline-2 focus:outline-brand"
          />
          <Icon name="search" className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        </div>
      </label>
      <Field label="Brand">
        <select className={selectClass} value={brand} onChange={(e) => onBrand?.(e.target.value)}>
          <option value="All">All</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </Field>
      <Field label="Language">
        <select className={selectClass} defaultValue="all"><option value="all">All</option><option>English</option><option>Hindi</option></select>
      </Field>
      <Field label="Format (Paperback, ebook etc)">
        <select className={selectClass} defaultValue="all"><option value="all">All</option><option>Paperback</option><option>Hard Cover</option><option>eBook</option></select>
      </Field>
      <Field label="Price Range">
        <select className={selectClass} defaultValue="all"><option value="all">All</option><option>Under ₹200</option><option>₹200 – ₹400</option><option>Above ₹400</option></select>
      </Field>
      <Field label="Sort by">
        <select className={selectClass} defaultValue="rel"><option value="rel">Relevance</option><option>Price: Low to High</option><option>Price: High to Low</option></select>
      </Field>
    </div>
  );
}
