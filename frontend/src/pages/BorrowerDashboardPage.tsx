import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Compass, MessageSquare, Send, Star } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { BorrowRequest } from '../types';

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-[#FDF4E1] text-[#B7791F]',
  accepted: 'bg-[#E6EFE9] text-[#1F4E3D]',
  borrowed: 'bg-[#E9F0F7] text-[#34597E]',
  returned: 'bg-[#F3EDE3] text-[#5A635D]',
  rejected: 'bg-[#FEECEB] text-[#B42318]',
  cancelled: 'bg-[#F3EDE3] text-[#5A635D]',
};

export function BorrowerDashboardPage() {
  const { user } = useAuth();
  const [outgoing, setOutgoing] = useState<BorrowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [reviewDraft, setReviewDraft] = useState<Record<string, { rating: number; comment: string }>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadRequests() {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.get<{ outgoing: BorrowRequest[] }>('/requests');
      setOutgoing(data.outgoing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load borrowing requests');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, [user?.id]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  }

  async function handleCancel(reqId: string) {
    try {
      await apiClient.patch(`/requests/${reqId}/cancel`);
      flash('Request cancelled.');
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel');
    }
  }

  async function handleSendMessage(reqId: string) {
    const body = (replyText[reqId] || '').trim();
    if (!body) return;
    try {
      await apiClient.post(`/requests/${reqId}/messages`, { body });
      setReplyText((prev) => ({ ...prev, [reqId]: '' }));
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    }
  }

  async function handleReview(reqId: string) {
    const draft = reviewDraft[reqId] || { rating: 5, comment: '' };
    try {
      await apiClient.post(`/requests/${reqId}/review`, draft);
      flash('Review published! Thank you.');
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    }
  }

  if (!user) return null;

  if (user.accountMode === 'lender') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-8">
          <h1 className="font-display text-2xl font-bold">Borrower Hub Locked in Lender-Only Mode</h1>
          <p className="mt-2 text-sm text-[#5A635D]">
            Switch your account mode to <strong>Borrower</strong> or <strong>Both</strong> in Profile to borrow items.
          </p>
          <Link to="/profile" className="mt-4 inline-block rounded-full bg-[#1F4E3D] px-5 py-2 text-sm font-semibold text-white">
            Open Profile Settings
          </Link>
        </div>
      </div>
    );
  }

  const activeBorrows = outgoing.filter((r) => ['accepted', 'borrowed'].includes(r.status)).length;
  const pendingReqs = outgoing.filter((r) => r.status === 'pending').length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Borrower Hub</h1>
          <p className="mt-1 text-sm text-[#5A635D]">
            Track items you&apos;ve requested or borrowed, check return due dates, and message lenders.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#1F4E3D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173C2F]"
        >
          <Compass size={16} /> Browse More Items
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#34597E]">{activeBorrows}</div>
          <div className="text-xs text-[#5A635D]">Active Borrows</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#B7791F]">{pendingReqs}</div>
          <div className="text-xs text-[#5A635D]">Pending Approval</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#1F4E3D]">
            {outgoing.filter((r) => r.status === 'returned').length}
          </div>
          <div className="text-xs text-[#5A635D]">Returned Items</div>
        </div>
      </div>

      {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      {loading ? (
        <div className="mt-8 rounded-2xl border border-[#E5DDD0] bg-white p-10 text-center text-[#5A635D]">
          Loading your borrowing activity...
        </div>
      ) : outgoing.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#D4C8B6] bg-white p-10 text-center text-sm text-[#5A635D]">
          You haven&apos;t sent any borrowing requests yet. Explore the catalog to borrow books or tools!
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {outgoing.map((req) => {
            const draft = reviewDraft[req.id] || { rating: 5, comment: '' };
            return (
              <div key={req.id} className="rounded-2xl border border-[#E5DDD0] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link to={`/items/${req.item?.id}`} className="font-display text-xl font-bold hover:underline">
                      {req.item?.title || 'Item'}
                    </Link>
                    <div className="text-xs text-[#5A635D]">
                      Lender: <strong>{req.lender?.name}</strong> ({req.lender?.location}) • Requested{' '}
                      <strong>{req.requestedDays} days</strong>
                      {req.dueDate && (
                        <>
                          {' '}
                          • <Clock size={11} className="inline" /> Return by{' '}
                          <strong>{new Date(req.dueDate).toLocaleDateString()}</strong>
                        </>
                      )}
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${STATUS_BADGE[req.status]}`}>
                    {req.status}
                  </span>
                </div>

                {req.item?.pickupNotes && ['accepted', 'borrowed'].includes(req.status) && (
                  <div className="mt-3 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2 text-xs">
                    <strong>Pickup Instructions:</strong> {req.item.pickupNotes}
                  </div>
                )}

                {['pending', 'accepted'].includes(req.status) && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => handleCancel(req.id)}
                      className="rounded-full border border-[#D4C8B6] px-3.5 py-1 text-xs font-semibold text-[#5A635D] hover:bg-[#F3EDE3]"
                    >
                      Cancel Request
                    </button>
                  </div>
                )}

                {/* Messages */}
                <div className="mt-3 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-3">
                  <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[#5A635D]">
                    <MessageSquare size={12} /> Coordination Chat
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {req.messages.length === 0 ? (
                      <div className="text-xs text-[#5A635D]">No messages yet.</div>
                    ) : (
                      req.messages.map((m, idx) => (
                        <div
                          key={m._id || idx}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                            m.sender === user.id ? 'border-[#C9DFD1] bg-[#E6EFE9]' : 'border-[#E5DDD0] bg-white'
                          }`}
                        >
                          <strong>{m.senderName}:</strong> {m.body}
                        </div>
                      ))
                    )}
                  </div>
                  {!['rejected', 'cancelled'].includes(req.status) && (
                    <div className="mt-2 flex gap-2">
                      <input
                        value={replyText[req.id] || ''}
                        onChange={(e) => setReplyText((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        placeholder="Message lender about pickup or return..."
                        className="flex-1 rounded-lg border border-[#D4C8B6] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSendMessage(req.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D4C8B6] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#F3EDE3]"
                      >
                        <Send size={12} /> Send
                      </button>
                    </div>
                  )}
                </div>

                {/* Review form */}
                {req.status === 'returned' && !req.review && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-[#FDF4E1] p-3">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                      <Star size={14} className="fill-amber-400 text-amber-400" /> Leave a review for {req.lender?.name}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={draft.rating}
                        onChange={(e) =>
                          setReviewDraft((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, rating: Number(e.target.value) },
                          }))
                        }
                        className="rounded-lg border border-[#D4C8B6] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value={5}>★★★★★ (5/5)</option>
                        <option value={4}>★★★★☆ (4/5)</option>
                        <option value={3}>★★★☆☆ (3/5)</option>
                        <option value={2}>★★☆☆☆ (2/5)</option>
                        <option value={1}>★☆☆☆☆ (1/5)</option>
                      </select>
                      <input
                        value={draft.comment}
                        onChange={(e) =>
                          setReviewDraft((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, comment: e.target.value },
                          }))
                        }
                        placeholder="How was the item and handoff?"
                        className="min-w-[200px] flex-1 rounded-lg border border-[#D4C8B6] bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleReview(req.id)}
                        className="rounded-full bg-[#1F4E3D] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Submit Review
                      </button>
                    </div>
                  </div>
                )}

                {req.review && (
                  <div className="mt-2 text-xs text-[#5A635D]">
                    <strong>Your Review:</strong> {'★'.repeat(req.review.rating)} {req.review.comment}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
