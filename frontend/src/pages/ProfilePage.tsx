import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, MapPin, Star } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ItemArtwork } from '../components/ItemArtwork';
import type { AccountMode, Item, User } from '../types';

interface ProfileReview {
  id: string;
  rating: number;
  comment: string;
  reviewerName: string;
  itemTitle: string;
}

export function ProfilePage() {
  const { id } = useParams();
  const { user: authUser, setUser: setAuthUser } = useAuth();
  const targetId = id || authUser?.id;

  const [profile, setProfile] = useState<User | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [reviews, setReviews] = useState<ProfileReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [accountMode, setAccountMode] = useState<AccountMode>('both');
  const [bio, setBio] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const isMe = Boolean(authUser && targetId && authUser.id === targetId);

  useEffect(() => {
    if (!targetId) return;
    setLoading(true);
    apiClient
      .get<{ user: User; items: Item[]; reviews: ProfileReview[] }>(`/users/${targetId}`)
      .then(({ data }) => {
        setProfile(data.user);
        setItems(data.items);
        setReviews(data.reviews);
        setName(data.user.name);
        setLocation(data.user.location);
        setAccountMode(data.user.accountMode);
        setBio(data.user.bio || '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Profile not found'))
      .finally(() => setLoading(false));
  }, [targetId]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await apiClient.patch<{ user: User }>('/auth/me', { name, location, accountMode, bio });
      setProfile(data.user);
      setAuthUser(data.user);
      setEditing(false);
      setNotice('Profile updated!');
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile');
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-[#5A635D]">Loading profile...</div>;
  }

  if (!profile) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-red-700">{error || 'Profile not found'}</div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span
              className="grid h-14 w-14 place-items-center rounded-full text-lg font-bold text-white"
              style={{ background: profile.avatarColor }}
            >
              {profile.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold">{profile.name}</h1>
                <span className="rounded-full bg-[#F3EDE3] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#5A635D]">
                  {profile.accountMode === 'both' ? 'Lender & Borrower' : `${profile.accountMode} only`}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5A635D]">
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} /> {profile.location}
                </span>
                {profile.stats?.avgRating && (
                  <span className="inline-flex items-center gap-1">
                    <Star size={13} className="fill-amber-400 text-amber-400" /> {profile.stats.avgRating} (
                    {profile.stats.reviewCount} reviews)
                  </span>
                )}
              </div>
              {profile.bio && <p className="mt-2 text-sm text-[#1E2420]">{profile.bio}</p>}
            </div>
          </div>

          {isMe && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-full border border-[#D4C8B6] bg-white px-4 py-2 text-xs font-semibold hover:bg-[#F7F3EB]"
            >
              Edit Profile &amp; Mode
            </button>
          )}
        </div>

        {notice && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 size={16} /> {notice}
          </div>
        )}
        {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        {editing && (
          <form onSubmit={handleSave} className="mt-5 grid gap-3 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Location</label>
                <input required value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Account Mode</label>
                <select
                  value={accountMode}
                  onChange={(e) => setAccountMode(e.target.value as AccountMode)}
                  className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm"
                >
                  <option value="both">Both (Lend &amp; Borrow)</option>
                  <option value="lender">Lender Only</option>
                  <option value="borrower">Borrower Only</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Bio</label>
              <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="rounded-full px-4 py-1.5 text-xs font-semibold text-[#5A635D]">
                Cancel
              </button>
              <button type="submit" className="rounded-full bg-[#1F4E3D] px-5 py-1.5 text-xs font-semibold text-white">
                Save Changes
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#F7F3EB] p-4">
            <div className="font-display text-2xl font-bold text-[#1F4E3D]">{profile.stats?.sharedCount ?? 0}</div>
            <div className="text-xs text-[#5A635D]">Items Shared</div>
          </div>
          <div className="rounded-xl bg-[#F7F3EB] p-4">
            <div className="font-display text-2xl font-bold text-[#1F4E3D]">{profile.stats?.lentCompleted ?? 0}</div>
            <div className="text-xs text-[#5A635D]">Loans Completed</div>
          </div>
          <div className="rounded-xl bg-[#F7F3EB] p-4">
            <div className="font-display text-2xl font-bold text-[#34597E]">{profile.stats?.borrowedCompleted ?? 0}</div>
            <div className="text-xs text-[#5A635D]">Items Borrowed</div>
          </div>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="font-display mb-4 text-xl font-bold">
          {profile.name.split(' ')[0]}&apos;s Shared Shelf ({items.length})
        </h2>
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D4C8B6] bg-white p-8 text-center text-sm text-[#5A635D]">
            No active items on this shelf yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Link
                key={item.id}
                to={`/items/${item.id}`}
                className="overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white transition hover:shadow-md"
              >
                <ItemArtwork
                  title={item.title}
                  itemType={item.itemType}
                  category={item.category}
                  authorOrBrand={item.authorOrBrand}
                  imageUrl={item.imageUrl}
                  className="h-36"
                />
                <div className="p-3.5">
                  <div className="text-[11px] font-bold uppercase text-[#5A635D]">{item.category}</div>
                  <div className="font-display font-bold">{item.title}</div>
                  <div className="mt-1 text-xs text-[#5A635D]">{item.status}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {reviews.length > 0 && (
        <section className="mt-8 rounded-2xl border border-[#E5DDD0] bg-white p-6">
          <h2 className="font-display mb-3 text-xl font-bold">Community Reviews</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-3.5 text-xs">
                <strong>{rev.reviewerName}</strong> on <em>{rev.itemTitle}</em> — {'★'.repeat(rev.rating)}
                {rev.comment && <p className="mt-1 text-[#5A635D]">{rev.comment}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
