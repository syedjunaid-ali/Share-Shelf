import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BookMarked, Compass, HandHeart, LogOut, Menu, PackageCheck, Shield, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-white text-[#1F4E3D] shadow-sm ring-1 ring-[#E5DDD0]'
        : 'text-[#5A635D] hover:bg-[#F3EDE3] hover:text-[#1E2420]'
    }`;

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5DDD0] bg-[#FAF7F2]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#1F4E3D] text-white shadow-sm">
            <BookMarked size={20} />
          </span>
          <span>
            <span className="font-display block text-xl font-bold leading-none text-[#1E2420]">ShareShelf</span>
            <span className="mt-0.5 block text-[11px] font-medium text-[#5A635D]">
              Community Lending &amp; Borrowing
            </span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          <NavLink to="/" end className={navClass}>
            <Compass size={15} /> Browse
          </NavLink>

          {user && user.accountMode !== 'borrower' && (
            <NavLink to="/lender" className={navClass}>
              <HandHeart size={15} /> Lender Hub
            </NavLink>
          )}

          {user && user.accountMode !== 'lender' && (
            <NavLink to="/borrower" className={navClass}>
              <PackageCheck size={15} /> Borrower Hub
            </NavLink>
          )}

          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>
              <Shield size={15} /> Admin
            </NavLink>
          )}

          {user ? (
            <div className="ml-2 flex items-center gap-2">
              <NavLink
                to="/profile"
                className="inline-flex items-center gap-2 rounded-full border border-[#D4C8B6] bg-white px-3 py-1.5 text-sm font-semibold text-[#1E2420] hover:bg-[#F7F3EB]"
              >
                <span
                  className="grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white"
                  style={{ background: user.avatarColor }}
                >
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </span>
                <span>{user.name.split(' ')[0]}</span>
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="rounded-full p-2 text-[#5A635D] hover:bg-[#F3EDE3] hover:text-[#1E2420]"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <div className="ml-2 flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C8B6] bg-white px-4 py-2 text-sm font-semibold text-[#1E2420] hover:bg-[#F7F3EB]"
              >
                <UserIcon size={15} /> Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E3D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173C2F]"
              >
                Join Free
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          className="rounded-lg border border-[#E5DDD0] bg-white p-2 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E5DDD0] bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            <NavLink to="/" end className={navClass} onClick={() => setMobileOpen(false)}>
              <Compass size={15} /> Browse Items
            </NavLink>
            {user && user.accountMode !== 'borrower' && (
              <NavLink to="/lender" className={navClass} onClick={() => setMobileOpen(false)}>
                <HandHeart size={15} /> Lender Hub
              </NavLink>
            )}
            {user && user.accountMode !== 'lender' && (
              <NavLink to="/borrower" className={navClass} onClick={() => setMobileOpen(false)}>
                <PackageCheck size={15} /> Borrower Hub
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navClass} onClick={() => setMobileOpen(false)}>
                <Shield size={15} /> Admin Dashboard
              </NavLink>
            )}
            {user ? (
              <>
                <NavLink to="/profile" className={navClass} onClick={() => setMobileOpen(false)}>
                  <UserIcon size={15} /> My Profile ({user.name})
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-left text-sm font-semibold text-[#B42318] hover:bg-[#FEECEB]"
                >
                  <LogOut size={15} /> Sign Out
                </button>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-full border border-[#D4C8B6] px-4 py-2 text-center text-sm font-semibold"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-full bg-[#1F4E3D] px-4 py-2 text-center text-sm font-semibold text-white"
                >
                  Join Free
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
