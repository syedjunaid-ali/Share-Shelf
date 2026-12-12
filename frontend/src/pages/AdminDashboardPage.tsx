import { useEffect, useState } from 'react';
import { Shield, ShieldAlert, ShieldCheck, Trash2, Users, Package, Search } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AccountMode, UserRole } from '../types';

interface AdminOverview {
  totalUsers: number;
  suspendedUsers: number;
  totalItems: number;
  availableItems: number;
  activeLoans: number;
  completedLoans: number;
  pendingRequests: number;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountMode: AccountMode;
  location: string;
  isSuspended: boolean;
  itemsCount: number;
}

interface AdminItemRow {
  id: string;
  title: string;
  itemType: string;
  category: string;
  location: string;
  status: string;
  owner?: { name: string; email: string };
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'users' | 'items'>('users');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [items, setItems] = useState<AdminItemRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAdminData() {
    setLoading(true);
    setError('');
    try {
      const [ovRes, usersRes, itemsRes] = await Promise.all([
        apiClient.get<AdminOverview>('/admin/overview'),
        apiClient.get<{ users: AdminUserRow[] }>('/admin/users', { params: q ? { q } : {} }),
        apiClient.get<{ items: AdminItemRow[] }>('/admin/items', { params: q ? { q } : {} }),
      ]);
      setOverview(ovRes.data);
      setUsers(usersRes.data.users);
      setItems(itemsRes.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadAdminData, 150);
    return () => clearTimeout(t);
  }, [q]);

  async function toggleSuspend(u: AdminUserRow) {
    try {
      await apiClient.patch(`/admin/users/${u.id}`, { isSuspended: !u.isSuspended });
      loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user');
    }
  }

  async function toggleRole(u: AdminUserRow) {
    try {
      await apiClient.patch(`/admin/users/${u.id}`, { role: u.role === 'admin' ? 'user' : 'admin' });
      loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change role');
    }
  }

  async function deleteUser(u: AdminUserRow) {
    if (!window.confirm(`Delete user ${u.name} and all their listings?`)) return;
    try {
      await apiClient.delete(`/admin/users/${u.id}`);
      loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete user');
    }
  }

  async function deleteItem(item: AdminItemRow) {
    if (!window.confirm(`Delete listing "${item.title}"?`)) return;
    try {
      await apiClient.delete(`/admin/items/${item.id}`);
      loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item');
    }
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-8">
          <ShieldAlert size={34} className="mx-auto text-[#B42318]" />
          <h1 className="font-display mt-3 text-2xl font-bold">Admin Access Only</h1>
          <p className="mt-1 text-sm text-[#5A635D]">Sign in with an administrator account to access this dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6EFE9] px-3 py-0.5 text-xs font-semibold text-[#1F4E3D]">
            <Shield size={12} /> Admin Console
          </span>
          <h1 className="font-display mt-1 text-3xl font-bold">Platform Management</h1>
        </div>
      </div>

      {/* KPIs */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold">{overview?.totalUsers ?? '—'}</div>
          <div className="text-xs text-[#5A635D]">Total Users</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#B42318]">{overview?.suspendedUsers ?? '—'}</div>
          <div className="text-xs text-[#5A635D]">Suspended</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#1F4E3D]">{overview?.totalItems ?? '—'}</div>
          <div className="text-xs text-[#5A635D]">Total Items</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#34597E]">{overview?.activeLoans ?? '—'}</div>
          <div className="text-xs text-[#5A635D]">Active Loans</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#B7791F]">{overview?.pendingRequests ?? '—'}</div>
          <div className="text-xs text-[#5A635D]">Pending Requests</div>
        </div>
        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-4">
          <div className="font-display text-2xl font-bold text-[#1F4E3D]">{overview?.completedLoans ?? '—'}</div>
          <div className="text-xs text-[#5A635D]">Completed Loans</div>
        </div>
      </div>

      {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {/* Controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E5DDD0] bg-[#F3EDE3] p-1">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === 'users' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
            }`}
          >
            <Users size={15} /> Manage Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === 'items' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
            }`}
          >
            <Package size={15} /> Manage Items ({items.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#5A635D]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${tab}...`}
            className="w-full rounded-full border border-[#D4C8B6] bg-white py-2 pr-4 pl-9 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-[#E5DDD0] bg-white p-10 text-center text-[#5A635D]">
          Loading admin records...
        </div>
      ) : tab === 'users' ? (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E5DDD0] bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5DDD0] bg-[#FAF7F2] text-xs uppercase text-[#5A635D]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE3]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{u.name}</div>
                    <div className="text-xs text-[#5A635D]">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.location}</td>
                  <td className="px-4 py-3 text-xs capitalize">{u.accountMode}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.role === 'admin' ? 'bg-[#E9F0F7] text-[#34597E]' : 'bg-[#F3EDE3] text-[#5A635D]'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.itemsCount}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.isSuspended ? 'bg-[#FEECEB] text-[#B42318]' : 'bg-[#E6EFE9] text-[#1F4E3D]'
                      }`}
                    >
                      {u.isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleRole(u)}
                        disabled={u.id === user.id}
                        className="rounded-full border border-[#D4C8B6] px-2.5 py-1 text-xs font-semibold hover:bg-[#F7F3EB] disabled:opacity-40"
                      >
                        {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSuspend(u)}
                        disabled={u.id === user.id}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D4C8B6] px-2.5 py-1 text-xs font-semibold hover:bg-[#F7F3EB] disabled:opacity-40"
                      >
                        {u.isSuspended ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
                        {u.isSuspended ? 'Restore' : 'Suspend'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteUser(u)}
                        disabled={u.id === user.id}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FEECEB] px-2.5 py-1 text-xs font-semibold text-[#B42318] disabled:opacity-40"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E5DDD0] bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5DDD0] bg-[#FAF7F2] text-xs uppercase text-[#5A635D]">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE3]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{item.title}</div>
                    <div className="text-xs text-[#5A635D]">{item.category}</div>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize">{item.itemType}</td>
                  <td className="px-4 py-3 text-xs">{item.owner?.name || '—'}</td>
                  <td className="px-4 py-3 text-xs">{item.location}</td>
                  <td className="px-4 py-3 text-xs capitalize">{item.status}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => deleteItem(item)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FEECEB] px-3 py-1 text-xs font-semibold text-[#B42318] hover:bg-red-100"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
