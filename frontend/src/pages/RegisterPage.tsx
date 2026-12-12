import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../lib/api';
import type { AccountMode } from '../types';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState('');
  const [accountMode, setAccountMode] = useState<AccountMode>('both');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedLocation = location.trim();

    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (!trimmedLocation) {
      setError('Neighborhood / city is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please provide a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
        location: trimmedLocation,
        bio: bio.trim(),
        accountMode,
      });
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-7 shadow-sm">
        <h1 className="font-display text-2xl font-bold">Join ShareShelf</h1>
        <p className="mt-1 text-sm text-[#5A635D]">Create your free neighborhood lending &amp; borrowing account.</p>

        {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Kim"
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Neighborhood / City *</label>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Maple Grove"
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jordan@example.com"
              className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">How will you use ShareShelf?</label>
            <select
              value={accountMode}
              onChange={(e) => setAccountMode(e.target.value as AccountMode)}
              className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
            >
              <option value="both">Both — Lend &amp; Borrow (Recommended)</option>
              <option value="lender">Lender Only — Share items with neighbors</option>
              <option value="borrower">Borrower Only — Borrow items nearby</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">Short Bio (optional)</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell neighbors what books or household tools you enjoy sharing..."
              className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded-full bg-[#1F4E3D] py-2.5 text-sm font-semibold text-white hover:bg-[#173C2F] disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-[#5A635D]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#1F4E3D] underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
