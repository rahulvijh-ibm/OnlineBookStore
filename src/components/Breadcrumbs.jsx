import { Link } from 'react-router-dom';

/** Breadcrumb trail. Last item is plain text; others are links (`to`) or links to "#". */
export default function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[11px] text-muted">
      {items.map((it, i) => (
        <span key={it.label} className="flex items-center gap-1">
          {i < items.length - 1 ? <Link to={it.to ?? '#'} className="text-link hover:underline">{it.label}</Link> : <span className="text-white">{it.label}</span>}
          {i < items.length - 1 && <span>/</span>}
        </span>
      ))}
    </nav>
  );
}
