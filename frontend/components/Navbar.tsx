import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link, NavLink } from 'react-router-dom';
import { Menu, X, LogOut, Shield, LayoutGrid, UserRound, HelpCircle } from 'lucide-react';
import { User } from '../types';
import { api } from '../services/api';
import Avatar from './Avatar';

interface NavbarProps {
  user: User | null;
  setUser: (user: User | null) => void;
}

export const Logo: React.FC = () => (
  <span className="flex items-center gap-2">
    <span className="w-7 h-7 rounded-lg bg-accent-strong flex items-center justify-center">
      <span className="block w-3 h-3 rounded-full border-2 border-white" />
    </span>
    <span className="font-display font-bold text-[17px] text-fg">MirrorMe</span>
  </span>
);

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 h-9 inline-flex items-center rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'text-fg bg-raised' : 'text-muted hover:text-fg'
  }`;

const Navbar: React.FC<NavbarProps> = ({ user, setUser }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const handleLogout = () => {
    api.auth.logout();
    setUser(null);
    navigate('/');
  };

  const isPublicLink = location.pathname.startsWith('/u/');

  // Guests opening a review link only need the brand and an optional way to get their own link.
  if (isPublicLink && !user) {
    return (
      <nav className="fixed top-0 inset-x-0 z-50 h-14 bg-ink/90 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <Link to="/"><Logo /></Link>
          <Link to="/register" className="text-sm font-medium text-muted hover:text-fg">
            Get your own link
          </Link>
        </div>
      </nav>
    );
  }

  return (
    <>
      <nav className="fixed top-0 inset-x-0 z-50 h-14 bg-ink/90 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0"><Logo /></Link>

          {/* Desktop */}
          <div className="hidden md:flex items-center gap-1">
            <NavLink to="/workflow" className={linkClass}>How it works</NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard" className={linkClass}>Inbox</NavLink>
                {user.role === 'admin' && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
                <div className="w-px h-5 bg-line mx-2" />
                <Link
                  to="/profile"
                  className="flex items-center gap-2 h-9 pl-1 pr-3 rounded-full border border-line hover:border-line-strong transition-colors"
                >
                  <Avatar user={user} size={28} />
                  <span className="text-sm font-medium max-w-[140px] truncate">@{user.username}</span>
                </Link>
                <button onClick={handleLogout} className="icon-btn" title="Sign out" aria-label="Sign out">
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>Log in</NavLink>
                <Link to="/register" className="btn btn-primary btn-sm ml-1">Get started</Link>
              </>
            )}
          </div>

          {/* Mobile trigger */}
          <div className="flex md:hidden items-center gap-2">
            {!user && <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>}
            <button
              onClick={() => setOpen(o => !o)}
              className="icon-btn"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile sheet */}
      {open && (
        <div className="md:hidden fixed inset-0 top-14 z-40 bg-ink animate-fade-in">
          <div className="px-4 py-4 space-y-1">
            {user && (
              <div className="flex items-center gap-3 px-3 py-3 mb-2 card">
                <Avatar user={user} size={40} />
                <div className="min-w-0">
                  <p className="font-semibold truncate">@{user.username}</p>
                  <p className="text-xs text-muted truncate">{user.email}</p>
                </div>
              </div>
            )}
            {user ? (
              <>
                <MobileLink to="/dashboard" icon={<LayoutGrid className="w-5 h-5" />}>Inbox</MobileLink>
                {user.role === 'admin' && <MobileLink to="/admin" icon={<Shield className="w-5 h-5" />}>Admin</MobileLink>}
                <MobileLink to="/profile" icon={<UserRound className="w-5 h-5" />}>Profile</MobileLink>
                <MobileLink to="/workflow" icon={<HelpCircle className="w-5 h-5" />}>How it works</MobileLink>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 h-12 rounded-xl text-danger font-medium hover:bg-raised"
                >
                  <LogOut className="w-5 h-5" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <MobileLink to="/workflow" icon={<HelpCircle className="w-5 h-5" />}>How it works</MobileLink>
                <MobileLink to="/login" icon={<UserRound className="w-5 h-5" />}>Log in</MobileLink>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

const MobileLink: React.FC<{ to: string; icon: React.ReactNode; children: React.ReactNode }> = ({ to, icon, children }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex items-center gap-3 px-3 h-12 rounded-xl font-medium ${isActive ? 'bg-raised text-fg' : 'text-muted hover:text-fg hover:bg-raised'}`
    }
  >
    {icon}
    {children}
  </NavLink>
);

export default Navbar;
