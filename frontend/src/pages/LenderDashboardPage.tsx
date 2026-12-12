import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Clock, Edit3, MessageSquare, PackageCheck, PauseCircle, PlayCircle, Plus, Send, Trash2, X } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ItemArtwork } from '../components/ItemArtwork';
import { ItemFormModal } from '../components/ItemFormModal';
import type { BorrowRequest, Item } from '../types';

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-[#FDF4E1] text-[#B7791F]',
  accepted: 'bg-[#E6EFE9] text-[#1F4E3D]',
  borrowed: 'bg-[#E9F0F7] text-[#34597E]',
  returned: 'bg-[#F3EDE3] text-[#5A635D]',
  rejected: 'bg-[#FEECEB] text-[#B42318]',
  cancelled: 'bg-[#F3EDE3] text-[#5A635D]',
};

export function LenderDashboardPage() {
  const { user } = useAuth();
  const [myItems, setMyItems] = useState<Item[]>([]);
  const [incoming, setIncoming] = useState<BorrowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalItem, setModalItem] = useState<Item | null | undefined>(undefined);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadData() {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [itemsRes, reqRes] = await Promise.all([
        apiClient.get<{ items: Item[] }>('/items', { params: { ownerId: user.id } }),
        apiClient.get<{ incoming: BorrowRequest[] }>('/requests'),
      ]);
      setMyItems(itemsRes.data.items);
      setIncoming(reqRes.data.incoming);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lender dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.id]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  }

  async function handleAction(reqId: string, action: 'accept' | 'reject' | 'mark-borrowed' | 'mark-returned' | 'cancel', msg: string) {
    try {
      await apiClient.patch(`/requests/${reqId}/${action}`);
      flash(msg);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  }

  async function handleSendMessage(reqId: string) {
    const body = (replyText[reqId] || '').trim();
    if (!body) return;
    try {
      await apiClient.post(`/requests/${reqId}/messages`, { body });
      setReplyText((prev) => ({ ...prev, [reqId]: '' }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed');
    }
  }

  async function handleTogglePause(item: Item) {
    try {
      const nextStatus = item.status === 'paused' ? 'available' : 'paused';
      await apiClient.put(`/items/${item.id}`, { status: nextStatus });
      flash(nextStatus === 'paused' ? 'Listing paused.' : 'Listing is now available.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update item');
    }
  }

  async function handleDelete(item: Item) {
    try {
      await apiClient.delete(`/items/${item.id}`);
      flash('Item deleted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item');
    }
  }

  if (!user) return null;

  if (user.accountMode === 'borrower') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-8">
          <h1 className="font-display text-2xl font-bold">Lender Hub Locked in Borrower-Only Mode</h1>
          <p className="mt-2 text-sm text-[#5A635D]">
            Switch your account mode to <strong>Lender</strong> or <strong>Both</strong> in Profile to list items and manage lending requests.
          </p>
          <Link to="/profile" className="mt-4 inline-block rounded-full bg-[#1F4E3D] px-5 py-2 text-sm font-semibold text-white">
            Open Profile Settings
          </Link>
        </div>
      </div>
    );
  }

  const pendingCount = incoming.filter((r) => r.status === 'pending').length;
  const activeCount = incoming.filter((r) => ['accepted', 'borrowed'].includes(r.status)).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Lender Hub</h1>
          <p className="mt-1 text-sm text-[#5A635D]">
            Manage the books &amp; household items you lend, and accept or reject incoming requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalItem(null)}
          className="inline-flex items-center gap-2 rounded-full bg-[#1F4E3D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173C2F]"
        >
          <Plus size={16} /> Add Item to Lend
        </button>
      </div>

      {/* Summary Cards */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#1F4E3D]">{myItems.length}</div>
          <div className="text-xs text-[#5A635D]">My Listed Items</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#B7791F]">{pendingCount}</div>
          <div className="text-xs text-[#5A635D]">Pending Requests</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#34597E]">{activeCount}</div>
          <div className="text-xs text-[#5A635D]">Currently Lent Out</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#1F4E3D]">
            {incoming.filter((r) => r.status === 'returned').length}
          </div>
          <div className="text-xs text-[#5A635D]">Completed Returns</div>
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
          Loading your lender workspace...
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Incoming Borrowing Requests */}
          <section className="lg:col-span-6">
            <h2 className="font-display mb-3 text-xl font-bold">Incoming Borrowing Requests ({incoming.length})</h2>
            {incoming.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4C8B6] bg-white p-8 text-center text-sm text-[#5A635D]">
                No borrowing requests yet.
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {incoming.map((req) => (
                  <div key={req.id} className="rounded-2xl border border-[#E5DDD0] bg-white p-4 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link to={`/items/${req.item?.id}`} className="font-display text-lg font-bold hover:underline">
                          {req.item?.title || 'Item'}
                        </Link>
                        <div className="text-xs text-[#5A635D]">
                          Requested by <strong>{req.borrower?.name}</strong> ({req.borrower?.location}) •{' '}
                          <strong>{req.requestedDays} days</strong>
                          {req.dueDate && (
                            <>
                              {' '}
                              • <Clock size={11} className="inline" /> Due {new Date(req.dueDate).toLocaleDateString()}
                            </>
                          )}
                        </div>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[req.status]}`}>
                        {req.status}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {req.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(req.id, 'accept', 'Request accepted!')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#1F4E3D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#173C2F]"
                          >
                            <Check size={13} /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(req.id, 'reject', 'Request rejected.')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FEECEB] px-3.5 py-1.5 text-xs font-semibold text-[#B42318] hover:bg-red-100"
                          >
                            <X size={13} /> Reject
                          </button>
                        </>
                      )}

                      {req.status === 'accepted' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(req.id, 'mark-borrowed', 'Marked as handed off / borrowed.')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#1F4E3D] px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            <PackageCheck size={13} /> Mark Handed Off
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(req.id, 'mark-returned', 'Marked returned and available.')}
                            className="inline-flex items-center gap-1 rounded-full border border-[#D4C8B6] bg-white px-3.5 py-1.5 text-xs font-semibold"
                          >
                            Mark Returned
                          </button>
                        </>
                      )}

                      {req.status === 'borrowed' && (
                        <button
                          type="button"
                          onClick={() => handleAction(req.id, 'mark-returned', 'Confirmed return! Item is available again.')}
                          className="inline-flex items-center gap-1 rounded-full bg-[#1F4E3D] px-3.5 py-1.5 text-xs font-semibold text-white"
                        >
                          <CheckCircle2 size={13} /> Confirm Returned
                        </button>
                      )}
                    </div>

                    {/* Coordination Messages */}
                    <div className="mt-3 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-3">
                      <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[#5A635D]">
                        <MessageSquare size={12} /> Pickup &amp; Return Messages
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
                            placeholder="Message borrower..."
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
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* My Listed Items */}
          <section className="lg:col-span-6">
            <h2 className="font-display mb-3 text-xl font-bold">My Shared Shelf ({myItems.length})</h2>
            {myItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4C8B6] bg-white p-8 text-center text-sm text-[#5A635D]">
                You haven&apos;t listed any items yet. Click &ldquo;Add Item to Lend&rdquo; to share your first book or tool!
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {myItems.map((item) => (
                  <div key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white">
                    <Link to={`/items/${item.id}`} className="relative">
                      <ItemArtwork
                        title={item.title}
                        itemType={item.itemType}
                        category={item.category}
                        authorOrBrand={item.authorOrBrand}
                        imageUrl={item.imageUrl}
                        className="h-36"
                      />
                      <span
                        className={`absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === 'available'
                            ? 'bg-[#E6EFE9] text-[#1F4E3D]'
                            : item.status === 'borrowed'
                              ? 'bg-[#FDF4E1] text-[#B7791F]'
                              : 'bg-[#F3EDE3] text-[#5A635D]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </Link>

                    <div className="flex flex-1 flex-col p-3.5">
                      <div className="text-[11px] font-bold uppercase text-[#5A635D]">{item.category}</div>
                      <Link to={`/items/${item.id}`} className="font-display text-base font-bold hover:underline">
                        {item.title}
                      </Link>
                      <div className="mt-auto flex flex-wrap gap-1.5 border-t border-[#F3EDE3] pt-3">
                        <button
                          type="button"
                          onClick={() => setModalItem(item)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D4C8B6] px-2.5 py-1 text-xs font-semibold hover:bg-[#F7F3EB]"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        {item.status !== 'borrowed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleTogglePause(item)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#D4C8B6] px-2.5 py-1 text-xs font-semibold hover:bg-[#F7F3EB]"
                            >
                              {item.status === 'paused' ? <PlayCircle size={12} /> : <PauseCircle size={12} />}
                              {item.status === 'paused' ? 'Activate' : 'Pause'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#FEECEB] px-2.5 py-1 text-xs font-semibold text-[#B42318] hover:bg-red-100"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {modalItem !== undefined && (
        <ItemFormModal
          existingItem={modalItem}
          defaultLocation={user.location}
          onClose={() => setModalItem(undefined)}
          onSaved={() => {
            setModalItem(undefined);
            flash(modalItem ? 'Item updated!' : 'New item published!');
            loadData();
          }}
        />
      )}
    </div>
  );
}
