import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Hammer, MapPin, Plus, Search, Sparkles, Star } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ItemArtwork } from '../components/ItemArtwork';
import { BOOK_CATEGORIES, HOUSEHOLD_CATEGORIES, type CommunityStats, type Item } from '../types';

export function HomePage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'book' | 'household'>('all');
  const [category, setCategory] = useState('all');
  const [location, setLocation] = useState('all');
  const [status, setStatus] = useState<'all' | 'available'>('all');
  const [sort, setSort] = useState('newest');

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params: Record<string, string> = {};
        if (q.trim()) params.q = q.trim();
        if (type !== 'all') params.type = type;
        if (category !== 'all') params.category = category;
        if (location !== 'all') params.location = location;
        if (status !== 'all') params.status = status;
        if (sort !== 'newest') params.sort = sort;

        const [itemsRes, statsRes] = await Promise.all([
          apiClient.get<{ items: Item[] }>('/items', { params }),
          apiClient.get<CommunityStats>('/stats'),
        ]);
        setItems(Array.isArray(itemsRes.data?.items) ? itemsRes.data.items : []);
        setStats(statsRes.data && typeof statsRes.data === 'object' ? statsRes.data : null);
      } catch (err) {
        setItems([]);
        setStats(null);
        setError(err instanceof Error ? err.message : 'Could not load items');
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [q, type, category, location, status, sort]);

  const categories =
    type === 'book'
      ? BOOK_CATEGORIES
      : type === 'household'
        ? HOUSEHOLD_CATEGORIES
        : [...BOOK_CATEGORIES.slice(0, 4), ...HOUSEHOLD_CATEGORIES.slice(0, 4)];

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[#E5DDD0] bg-gradient-to-br from-[#FAF7F2] via-[#F7F2E8] to-[#EFE8DB] py-10">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#E6EFE9] px-3 py-1 text-xs font-semibold text-[#1F4E3D]">
              <Sparkles size={13} /> Neighborhood Library &amp; Tool Shed
            </span>
            <h1 className="font-display text-3xl font-bold leading-tight text-[#1E2420] sm:text-5xl">
              Lend what sits idle. Borrow what you need nearby.
            </h1>
            <p className="mt-3 max-w-2xl text-base text-[#5A635D] sm:text-lg">
              Share books, tools, kitchen appliances, camping gear, and board games across your community. Save money,
              reduce waste, and connect with neighbors.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={user ? '/lender' : '/register'}
                className="inline-flex items-center gap-2 rounded-full bg-[#1F4E3D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173C2F]"
              >
                <Plus size={16} /> {user ? 'Share an Item' : 'Join & Start Sharing'}
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D4C8B6] bg-white px-5 py-2.5 text-sm font-semibold text-[#1E2420] hover:bg-[#F7F3EB]"
                >
                  Sign In / Try Demo
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E5DDD0] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="rounded-xl bg-[#F7F3EB] p-4">
              <div className="font-display text-2xl font-bold text-[#1F4E3D]">{stats?.availableItems ?? '—'}</div>
              <div className="mt-1 text-xs font-medium text-[#5A635D]">Available Now</div>
            </div>
            <div className="rounded-xl bg-[#F7F3EB] p-4">
              <div className="font-display text-2xl font-bold text-[#34597E]">{stats?.booksCount ?? '—'}</div>
              <div className="mt-1 text-xs font-medium text-[#5A635D]">Shared Books</div>
            </div>
            <div className="rounded-xl bg-[#F7F3EB] p-4">
              <div className="font-display text-2xl font-bold text-[#C2623C]">{stats?.householdCount ?? '—'}</div>
              <div className="mt-1 text-xs font-medium text-[#5A635D]">Household &amp; Tools</div>
            </div>
            <div className="rounded-xl bg-[#F7F3EB] p-4">
              <div className="font-display text-2xl font-bold text-[#1F4E3D]">{stats?.completedLoans ?? '—'}</div>
              <div className="mt-1 text-xs font-medium text-[#5A635D]">Completed Loans</div>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#5A635D]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search books, authors, drills, board games, locations..."
                className="w-full rounded-full border border-[#D4C8B6] bg-white py-2.5 pr-4 pl-10 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-full border border-[#E5DDD0] bg-[#F3EDE3] p-1">
              <button
                type="button"
                onClick={() => {
                  setType('all');
                  setCategory('all');
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                  type === 'all' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('book');
                  setCategory('all');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${
                  type === 'book' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
                }`}
              >
                <BookOpen size={14} /> Books
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('household');
                  setCategory('all');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${
                  type === 'household' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
                }`}
              >
                <Hammer size={14} /> Household
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategory('all')}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  category === 'all'
                    ? 'border-[#1F4E3D] bg-[#1F4E3D] text-white'
                    : 'border-[#E5DDD0] bg-white text-[#5A635D] hover:border-[#D4C8B6]'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat === category ? 'all' : cat)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    category === cat
                      ? 'border-[#1F4E3D] bg-[#1F4E3D] text-white'
                      : 'border-[#E5DDD0] bg-white text-[#5A635D] hover:border-[#D4C8B6]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStatus(status === 'available' ? 'all' : 'available')}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  status === 'available'
                    ? 'border-[#1F4E3D] bg-[#1F4E3D] text-white'
                    : 'border-[#D4C8B6] bg-white text-[#5A635D]'
                }`}
              >
                Available Only
              </button>

              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Filter by location"
                className="rounded-full border border-[#D4C8B6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E2420]"
              >
                <option value="all">All Locations</option>
                {stats?.locations?.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort items"
                className="rounded-full border border-[#D4C8B6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E2420]"
              >
                <option value="newest">Newest First</option>
                <option value="available_first">Available First</option>
                <option value="rating">Top Rated</option>
                <option value="popular">Most Borrowed</option>
              </select>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl border border-[#E5DDD0] bg-white" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#D4C8B6] bg-white p-12 text-center text-[#5A635D]">
            <p className="mb-3">No items match your search or filters.</p>
            <button
              type="button"
              onClick={() => {
                setQ('');
                setType('all');
                setCategory('all');
                setLocation('all');
                setStatus('all');
              }}
              className="rounded-full border border-[#D4C8B6] bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#1E2420]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const ownerId = item.owner?._id || item.owner?.id;
              return (
                <Link
                  key={item.id}
                  to={`/items/${item.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white transition hover:-translate-y-1 hover:border-[#D4C8B6] hover:shadow-lg"
                >
                  <div className="relative">
                    <ItemArtwork
                      title={item.title}
                      itemType={item.itemType}
                      category={item.category}
                      authorOrBrand={item.authorOrBrand}
                      imageUrl={item.imageUrl}
                    />
                    <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.itemType === 'book'
                            ? 'bg-[#E9F0F7] text-[#34597E]'
                            : 'bg-[#FAEAE3] text-[#C2623C]'
                        }`}
                      >
                        {item.itemType === 'book' ? 'Book' : 'Household'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === 'available'
                            ? 'bg-[#E6EFE9] text-[#1F4E3D]'
                            : 'bg-[#FDF4E1] text-[#B7791F]'
                        }`}
                      >
                        {item.status === 'available' ? 'Available' : 'Borrowed'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A635D]">
                        {item.category}
                      </span>
                      {item.rating?.avg && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Star size={12} fill="currentColor" /> {item.rating.avg}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display mt-1 text-lg font-bold leading-snug text-[#1E2420] group-hover:text-[#1F4E3D]">
                      {item.title}
                    </h3>
                    {item.authorOrBrand && <p className="text-xs font-medium text-[#5A635D]">{item.authorOrBrand}</p>}
                    <p className="mt-1.5 line-clamp-2 text-xs text-[#5A635D]">{item.description}</p>

                    <div className="mt-auto flex items-center justify-between border-t border-[#F3EDE3] pt-3 text-xs">
                      <span
                        onClick={(e) => {
                          if (ownerId) {
                            e.preventDefault();
                            window.location.href = `/users/${ownerId}`;
                          }
                        }}
                        className="inline-flex items-center gap-2 font-semibold text-[#1E2420] hover:underline"
                      >
                        <span
                          className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold text-white"
                          style={{ background: item.owner?.avatarColor || '#1F4E3D' }}
                        >
                          {(item.owner?.name || 'N')
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)}
                        </span>
                        <span className="truncate">{item.owner?.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#5A635D]">
                        <MapPin size={11} /> {item.location}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
