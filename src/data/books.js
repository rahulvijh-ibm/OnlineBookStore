// Mock data for UI testing. Covers are rendered by <BookCover /> from `cover` colours.
export const categories = [
  'All', 'Romance', 'Mystery', 'Science Fiction', 'Fantasy', 'Historical', 'Biography', 'Self-help',
  'Memoir', 'Travel', 'Cooking', "Children's", 'Young Adult', 'Comics & Graphic Novels', 'Poetry',
  'Drama', 'Science', 'Philosophy', 'Religion', 'Language Learning',
];

const b = (id, title, author, price, format, tags, description, cover, extra = {}) => ({
  id, title, author, price, format, tags, description, cover,
  image: `/covers/${id}.png`,
  language: 'English', delivery: 'Mon, 21 Jul', rating: 5, sold: 145,
  publisher: 'ABC Publishers', ...extra,
});

export const books = [
  b(1, 'The Art of Focus', 'Arjun Patel', 399, 'Paperback', ['Non-fiction', 'Self-help'],
    'Practical guide to mastering focus & boosting productivity every day.',
    { bg: '#f1ece1', fg: '#1a1a1a', accent: '#d33b2c' }, { shelf: 'recommended' }),
  b(2, 'The Art of Learning', 'Raj Patel', 259, 'Paperback', ['Non-fiction', 'Self-help'],
    'Master the mindset and methods for effective lifelong learning.',
    { bg: '#d2392b', fg: '#fff', accent: '#f4d35e' }, { shelf: 'recommended' }),
  b(3, 'The Path to Success', 'James Wright', 359, 'Paperback', ['Non-fiction', 'Self-help'],
    'A practical guide to achieving goals with clarity and confidence.',
    { bg: '#12607c', fg: '#fff', accent: '#f2b632' }, { shelf: 'recommended' }),
  b(4, 'The Midnight Hour', 'James Adams', 299, 'Paperback', ['Fiction', 'Thriller'],
    'Gripping tale of a clock’s journey & the shadows of a forgotten past.',
    { bg: '#0e3b43', fg: '#e8f4f2', accent: '#7fd1c7' }, { shelf: 'bestsellers', category: 'Mystery' }),
  b(5, 'Beneath the Stars', 'Jessica Martin', 499, 'Hard Cover', ['Fiction', 'Love', 'Drama'],
    'A heartfelt romance where love blooms under an endless night sky.',
    { bg: '#24243e', fg: '#fff', accent: '#e0907a' }, { shelf: 'bestsellers', category: 'Romance' }),
  b(6, 'The Final Frontier', 'Laura Mitchell', 359, 'Paperback', ['Science Fiction', 'Space'],
    'A rocket launch becomes humanity’s boldest journey beyond the stars.',
    { bg: '#0b2a52', fg: '#fff', accent: '#ff7a3d' }, { shelf: 'bestsellers', category: 'Science Fiction' }),
  b(7, 'Joy of Minimalism', 'Daniel Reed', 149, 'Paperback', ['Non-fiction', 'Self-help'],
    'Declutter your life to uncover peace, clarity, and joy.',
    { bg: '#ffd21f', fg: '#1a1a1a', accent: '#1a1a1a' }, { shelf: 'new' }),
  b(8, 'The Vanishing House', 'Clara Nelson', 99, 'eBook', ['Fiction', 'Horror'],
    'A chilling mystery unfolds as a house that disappears.',
    { bg: '#0f1f1a', fg: '#dfe9e4', accent: '#6f9a86' }, { shelf: 'new', category: 'Mystery' }),
  b(9, 'The Lost Kitten', 'Emily Parker', 339, 'Hard Cover', ['Fiction', "Children's"],
    'A heartwarming tale of courage, friendship, and finding home.',
    { bg: '#f58220', fg: '#fff', accent: '#ffe3b8' }, { shelf: 'new', category: "Children's" }),
];

export const shelves = [
  { key: 'recommended', title: 'Recommended for You' },
  { key: 'bestsellers', title: 'Bestsellers this Month' },
  { key: 'new', title: 'New Launches' },
];

export const getBook = (id) => books.find((x) => x.id === Number(id));
export const formatPrice = (n) => `₹${n.toLocaleString('en-IN')}`;
