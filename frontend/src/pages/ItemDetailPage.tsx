import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, MapPin, ShieldCheck, Star } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ItemArtwork } from '../components/ItemArtwork';
import type { BorrowRequest, Item } from '../types';

interface ItemReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewerName: string;
}

export function ItemDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [item, setItem] = useState<Item | null>(null);
  const [reviews, setReviews] = useState<ItemReview[]>([]);
  const [myActiveRequest, setMyActiveRequest] = useState<BorrowRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [days, setDays] = useState(7);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiClient
      .get<{ item: Item; reviews: ItemReview[]; myActiveRequest: BorrowRequest | null }>(`/items/${id}`)
      .then(({ data }) => {
        setItem(data.item);
        setReviews(data.reviews);
        setMyActiveRequest(data.myActiveRequest);
        setDays(Math.min(7, data.item.maxLoanDays));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Item not found'))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleRequest(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!item) return;
    setError('');
    setSubmitting(true);
    try {
      const { data } = await apiClient.post<{ request: BorrowRequest }>('/requests', {
        itemId: item.id,
        requestedDays: days,
        message,
      });
      setMyActiveRequest(data.request);
      setNotice('Borrow request sent! Track updates in your Borrower Hub.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send request');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-[#5A635D]">Loading item...</div>;
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <p className="text-red-700">{error || 'Item not found'}</p>
        <Link to="/" className="mt-3 inline-block text-sm font-semibold text-[#1F4E3D] underline">
          Back to Browse
        </Link>
      </div>
    );
  }

  const ownerId = item.owner?._id || item.owner?.id;
  const isOwner = Boolean(user && ownerId && user.id === ownerId);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link to="/" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#5A635D] hover:text-[#1E2420]">
        <ArrowLeft size={15} /> Back to Explore
      </Link>

      <div className="grid gap-8 rounded-2xl border border-[#E5DDD0] bg-white p-6 shadow-sm md:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-[#E5DDD0] md:col-span-5">
          <ItemArtwork
            title={item.title}
            itemType={item.itemType}
            category={item.category}
            authorOrBrand={item.authorOrBrand}
            imageUrl={item.imageUrl}
            className="h-72 md:h-full md:min-h-[320px]"
          />
        </div>

        <div className="flex flex-col gap-3 md:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                item.itemType === 'book' ? 'bg-[#E9F0F7] text-[#34597E]' : 'bg-[#FAEAE3] text-[#C2623C]'
              }`}
            >
              {item.itemType === 'book' ? 'Book' : 'Household Item'}
            </span>
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                item.status === 'available' ? 'bg-[#E6EFE9] text-[#1F4E3D]' : 'bg-[#FDF4E1] text-[#B7791F]'
              }`}
            >
              {item.status === 'available' ? 'Available Now' : 'Currently Borrowed'}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5A635D]">{item.category}</span>
          </div>

          <h1 className="font-display text-3xl font-bold text-[#1E2420]">{item.title}</h1>
          {item.authorOrBrand && (
            <div className="text-sm font-semibold text-[#5A635D]">
              {item.itemType === 'book' ? `by ${item.authorOrBrand}` : item.authorOrBrand}
            </div>
          )}

          <p className="text-sm leading-relaxed text-[#1E2420]">{item.description}</p>

          <div className="flex flex-wrap gap-2 text-xs text-[#5A635D]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E5DDD0] bg-[#F7F3EB] px-3 py-1">
              Condition: <strong className="text-[#1E2420]">{item.condition}</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E5DDD0] bg-[#F7F3EB] px-3 py-1">
              <Calendar size={12} /> Max {item.maxLoanDays} days
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E5DDD0] bg-[#F7F3EB] px-3 py-1">
              <MapPin size={12} /> {item.location}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E5DDD0] bg-[#F7F3EB] px-3 py-1">
              <ShieldCheck size={12} /> Community Trust
            </span>
          </div>

          {item.pickupNotes && (
            <div className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#1E2420]">
              <strong>Pickup notes:</strong> {item.pickupNotes}
            </div>
          )}

          {ownerId && (
            <Link
              to={`/users/${ownerId}`}
              className="mt-1 flex items-center justify-between rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-4 py-3 hover:bg-[#F3EDE3]"
            >
              <div className="flex items-center gap-3">
                <span
                  className="grid h-9 w-9 place-items-center rounded-full text-xs font-bold text-white"
                  style={{ background: item.owner?.avatarColor || '#1F4E3D' }}
                >
                  {(item.owner?.name || 'N')
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </span>
                <div>
                  <div className="text-sm font-bold">Shared by {item.owner?.name}</div>
                  <div className="text-xs text-[#5A635D]">{item.owner?.location}</div>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#1F4E3D]">View Shelf →</span>
            </Link>
          )}

          {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <CheckCircle2 size={16} /> {notice}
            </div>
          )}

          {/* Request / Status Panel */}
          <div className="mt-2 border-t border-[#E5DDD0] pt-4">
            {isOwner ? (
              <div className="flex items-center justify-between rounded-xl bg-[#F7F3EB] p-4 text-sm">
                <span>You own this listing.</span>
                <Link to="/lender" className="rounded-full bg-[#1F4E3D] px-4 py-2 text-xs font-semibold text-white">
                  Manage in Lender Hub
                </Link>
              </div>
            ) : myActiveRequest ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-[#E6EFE9] p-4 text-sm">
                <div>
                  <strong className="text-[#1F4E3D]">
                    Request Status: {myActiveRequest.status.toUpperCase()}
                  </strong>
                  <p className="text-xs text-[#5A635D]">Open Borrower Hub to coordinate pickup or send messages.</p>
                </div>
                <Link to="/borrower" className="rounded-full bg-[#1F4E3D] px-4 py-2 text-xs font-semibold text-white">
                  Go to Borrower Hub
                </Link>
              </div>
            ) : item.status === 'available' ? (
              user?.accountMode === 'lender' ? (
                <div className="rounded-xl bg-[#FDF4E1] p-4 text-xs text-[#B7791F]">
                  Your account is in <strong>Lender-only</strong> mode. Switch to Both or Borrower mode in{' '}
                  <Link to="/profile" className="underline">
                    Profile
                  </Link>{' '}
                  to borrow items.
                </div>
              ) : (
                <form onSubmit={handleRequest} className="flex flex-col gap-3 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
                  <div className="text-sm font-bold">Request to Borrow</div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Days (max {item.maxLoanDays})</label>
                      <input
                        type="number"
                        min={1}
                        max={item.maxLoanDays}
                        value={days}
                        onChange={(e) => setDays(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold">Message to lender</label>
                      <input
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="When would you like to pick it up?"
                        className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="self-end rounded-full bg-[#1F4E3D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#173C2F] disabled:opacity-50"
                  >
                    {submitting ? 'Sending...' : user ? 'Send Borrowing Request' : 'Sign In to Borrow'}
                  </button>
                </form>
              )
            ) : (
              <div className="rounded-xl bg-[#FDF4E1] p-4 text-sm text-[#B7791F]">
                Currently borrowed
                {item.activeBorrow?.dueDate
                  ? ` — expected back ${new Date(item.activeBorrow.dueDate).toLocaleDateString()}`
                  : '.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-8 rounded-2xl border border-[#E5DDD0] bg-white p-6">
        <h2 className="font-display mb-3 flex items-center gap-2 text-xl font-bold">
          <Star size={18} className="fill-amber-400 text-amber-400" />
          Borrower Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#5A635D]">No reviews yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
                <div className="flex items-center justify-between">
                  <strong className="text-sm">{rev.reviewerName}</strong>
                  <span className="text-xs font-bold text-amber-600">
                    {'★'.repeat(rev.rating)}
                    {'☆'.repeat(5 - rev.rating)}
                  </span>
                </div>
                {rev.comment && <p className="mt-1 text-xs text-[#5A635D]">{rev.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
