import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../lib/api';

const DEMO_USERS = [
  { label: 'Maya Lin (Lend & Borrow)', email: 'maya@shareshelf.local', roleTag: 'User' },
  { label: 'Arjun Patel (Lender)', email: 'arjun@shareshelf.local', roleTag: 'Lender' },
  { label: 'Marcus Vance (Borrower)', email: 'marcus@shareshelf.local', roleTag: 'Borrower' },
  { label: 'Admin Coordinator', email: 'admin@shareshelf.local', roleTag: 'Admin' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const loggedIn = await login(email, password);
      navigate(loggedIn.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Login failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleDemo(demoEmail: string) {
    setError('');
    setLoading(true);
    try {
      const loggedIn = await login(demoEmail, 'shareshelf');
      navigate(loggedIn.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Demo sign-in failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-7 shadow-sm">
        <h1 className="font-display text-2xl font-bold">Sign in to ShareShelf</h1>
        <p className="mt-1 text-sm text-[#5A635D]">Access your Lender Hub, Borrower Hub, and neighborhood shelf.</p>

        {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
          <div>
            <label className="mb-1 block text-sm font-semibold">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2.5 text-sm focus:border-[#1F4E3D] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2.5 text-sm focus:border-[#1F4E3D] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded-full bg-[#1F4E3D] py-2.5 text-sm font-semibold text-white hover:bg-[#173C2F] disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-[#5A635D]">
          New to ShareShelf?{' '}
          <Link to="/register" className="font-semibold text-[#1F4E3D] underline">
            Create an account
          </Link>
        </p>

        <div className="mt-6 border-t border-[#E5DDD0] pt-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#5A635D]">
            <Sparkles size={13} className="text-[#C2623C]" />
            Quick Demo Accounts (password: <code>shareshelf</code>)
          </div>
          <div className="grid gap-2">
            {DEMO_USERS.map((d) => (
              <button
                key={d.email}
                type="button"
                disabled={loading}
                onClick={() => handleDemo(d.email)}
                className="flex items-center justify-between rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2 text-left text-xs font-semibold hover:bg-[#F3EDE3]"
              >
                <span>{d.label}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-[#5A635D] ring-1 ring-[#E5DDD0]">
                  {d.roleTag}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
