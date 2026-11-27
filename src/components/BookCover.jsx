// Generated book cover so the UI works without image assets. Swap for <img> when real covers exist.
export default function BookCover({ book, className = '', back = false }) {
  const { bg, fg, accent } = book.cover;

  if (back) {
    // Outer box is the size container and is exactly 2:3 (same as the SVG front). overflow-hidden stops
    // text from stretching it. The inner box uses cqw units, which resolve against the outer container.
    return (
      <div
        className={`aspect-[2/3] overflow-hidden [container-type:inline-size] ${className}`}
        style={{ background: bg, color: fg }}
      >
        <div className="flex h-full flex-col justify-between p-[8cqw] leading-snug [font-size:4.4cqw]">
          <p className="text-center italic opacity-90">“Unspeaking route to clarity in a cluttered world.”</p>
          <div>
            <p className="mb-1 font-semibold">Discover how less can truly be more.</p>
            <p className="opacity-80">{book.description} Whether you’re overwhelmed, over-committed, or just over it, this book offers a mindful approach to building a simpler, more fulfilling life.</p>
          </div>
          <div className="flex items-end justify-between">
            <span className="rounded-sm bg-white px-[3cqw] py-[1.5cqw] font-bold text-black [font-size:4cqw]">||| ||| |||</span>
            <span className="h-[8cqw] w-[8cqw] rounded-full" style={{ background: accent }} />
          </div>
        </div>
      </div>
    );
  }

  // Real cover artwork when available; the generated SVG below is the fallback.
  if (book.image) {
    return (
      <img
        src={book.image}
        alt={`Cover of ${book.title} by ${book.author}`}
        className={`block aspect-[2/3] object-cover ${className}`}
        loading="lazy"
      />
    );
  }

  // Front cover is a single SVG image: all text lives in one 200x300 coordinate space,
  // so it scales together with the cover and can never clip or drift out of alignment.
  const lines = wrap(book.title.toUpperCase(), 11);
  const longest = Math.max(...lines.map((l) => l.length));
  const titleSize = Math.min(34, Math.max(14, 160 / (longest * 0.72)));
  const lineHeight = titleSize * 1.15;
  const blockHeight = lines.length * lineHeight;
  const firstBaseline = 140 - blockHeight / 2 + titleSize;
  const author = book.author.toUpperCase();
  const authorSize = Math.min(11, 160 / (author.length * 0.72));

  return (
    <svg
      viewBox="0 0 200 300"
      className={`block h-auto ${className}`}
      role="img"
      aria-label={`Cover of ${book.title} by ${book.author}`}
      textAnchor="middle"
    >
      <rect width="200" height="300" fill={bg} />
      {lines.map((line, i) => (
        <text
          key={line + i}
          x="100"
          y={firstBaseline + i * lineHeight}
          fill={fg}
          fontSize={titleSize}
          fontWeight="800"
        >
          {line}
        </text>
      ))}
      <rect x="80" y={firstBaseline + (lines.length - 1) * lineHeight + 14} width="40" height="4" rx="2" fill={accent} />
      <text x="100" y="272" fill={fg} fontSize={authorSize} fontWeight="700" letterSpacing="1">
        {author}
      </text>
    </svg>
  );
}

// Greedy word wrap by character count (long single words are kept whole and the font shrinks to fit).
function wrap(text, maxChars) {
  const lines = [];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= maxChars) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  return lines;
}
