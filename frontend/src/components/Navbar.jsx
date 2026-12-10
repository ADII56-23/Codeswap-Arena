import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Code2, KeyRound, LogOut, Compass, Trophy, Menu, X, ChevronRight } from 'lucide-react';
import { UserAvatar } from './AvatarLibrary';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [dropdownOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const getDashboardLink = () => {
    if (user?.role === 'organizer') return '/organizer/dashboard';
    if (user?.role === 'participant' || user?.role === 'student') return '/student/dashboard';
    if (user?.role === 'admin') return '/admin/dashboard';
    return '/';
  };

  const getProfileLink = () => {
    if (user?.role === 'organizer') return '/organizer/profile';
    if (user?.role === 'participant' || user?.role === 'student') return '/student/profile';
    if (user?.role === 'admin') return '/admin/settings';
    return '/';
  };

  const displayName = user?.name || user?.full_name || user?.display_name || user?.username || user?.email || 'User';
  const isOrganizerContext = user?.role === 'organizer' || location.pathname.startsWith('/organizer');
  const inPortal =
    isAuthenticated &&
    (location.pathname.startsWith('/organizer') ||
      location.pathname.startsWith('/admin') ||
      (location.pathname.startsWith('/student') &&
        !location.pathname.startsWith('/student/bug-intro') &&
        !location.pathname.startsWith('/student/debug') &&
        !location.pathname.startsWith('/student/login') &&
        !location.pathname.startsWith('/student/register')));

  return (
    <nav className="bg-[#0a0a0b]/95 backdrop-blur-md border-b border-[#1f1f24] text-zinc-100 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-[#facc15] flex items-center justify-center shadow-lg shadow-[#facc15]/15 group-hover:scale-105 transition-transform">
                <Code2 className="w-5 h-5 text-black" />
              </div>
              <div>
                <span className="font-extrabold text-lg tracking-tight text-white">
                  CodeSwap<span className="text-[#facc15]">Arena</span>
                </span>
                <span className="hidden sm:block text-[10px] text-zinc-500 font-medium tracking-wider uppercase -mt-1">
                  Create • Swap • Debug • Win
                </span>
              </div>
            </Link>

            {/* Public Links (hidden duplicate links inside portal where Sidebar owns navigation) */}
            {!inPortal && (
              <div className="hidden md:flex items-center gap-1">
                <Link
                  to="/contests"
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    location.pathname === '/contests' || location.pathname === '/'
                      ? 'bg-[#18181c] text-[#facc15]'
                      : 'text-zinc-400 hover:text-white hover:bg-[#141418]'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  Discover Contests
                </Link>
                {!isOrganizerContext && (
                  <Link
                    to="/join-pin"
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                      location.pathname === '/join-pin'
                        ? 'bg-[#18181c] text-[#facc15]'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418]'
                    }`}
                  >
                    <KeyRound className="w-4 h-4" />
                    Join with PIN
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Right Side: Login Avatar Logo Only (reveals name/role on click) or Auth Buttons */}
          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((open) => !open)}
                  aria-label="Open account details"
                  aria-expanded={dropdownOpen}
                  title="Account"
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border p-0.5 ${
                    dropdownOpen
                      ? 'border-[#facc15] ring-2 ring-[#facc15]/40 shadow-md shadow-[#facc15]/20'
                      : 'border-[#facc15]/40 hover:border-[#facc15]'
                  }`}
                >
                  <UserAvatar avatarId={user?.avatar} name={displayName} size="sm" className="w-full h-full" />
                </button>

                {/* Minimal Account Popover (Clickable name -> Profile + Sign Out) */}
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#121215] border border-[#27272e] shadow-2xl py-1.5 text-zinc-200 z-50">
                    <Link
                      to={getProfileLink()}
                      onClick={() => setDropdownOpen(false)}
                      className="block px-4 py-2.5 border-b border-[#1f1f24] hover:bg-[#18181c] transition-colors group space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] text-zinc-500">Signed in as</p>
                        <span className="text-[10px] font-semibold text-[#facc15] opacity-80 group-hover:opacity-100 inline-flex items-center gap-0.5">
                          Profile <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                      <p className="text-sm font-bold truncate text-white group-hover:text-[#facc15] transition-colors">
                        {displayName}
                      </p>
                      <span className="inline-block text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30">
                        {user?.role}
                      </span>
                    </Link>

                    {!inPortal && (
                      <Link
                        to={getDashboardLink()}
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium hover:bg-[#18181c] transition-colors"
                      >
                        <Trophy className="w-4 h-4 text-[#facc15]" />
                        Open Portal
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-left flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2.5">
                <Link
                  to="/student/login"
                  className="px-3.5 py-1.5 rounded-full text-sm font-medium text-zinc-200 hover:text-white bg-[#141418] border border-[#27272e] hover:border-[#facc15]/40 transition-colors"
                >
                  Student Login
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded-full text-sm font-bold bg-[#facc15] hover:bg-[#fde047] text-black shadow-sm shadow-[#facc15]/20 transition-all"
                >
                  Organizer Login
                </Link>
              </div>
            )}

            {/* Mobile Menu Button ONLY on non-portal pages (portals use the Sidebar drawer as the single nav menu) */}
            {!inPortal && (
              <div className="flex md:hidden">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181c]"
                  aria-label="Toggle navigation menu"
                >
                  {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer ONLY for non-portal pages */}
      {!inPortal && mobileMenuOpen && (
        <div className="md:hidden border-t border-[#1f1f24] bg-[#0a0a0b] px-4 pt-2 pb-4 space-y-1">
          <Link
            to="/contests"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
          >
            Discover Contests
          </Link>
          {!isOrganizerContext && (
            <Link
              to="/join-pin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
            >
              Join with PIN
            </Link>
          )}
          {isAuthenticated ? (
            <>
              <Link
                to={getDashboardLink()}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-base font-medium text-[#facc15] hover:bg-[#18181c]"
              >
                Open Portal
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full text-left block px-3 py-2 rounded-lg text-base font-medium text-rose-400 hover:bg-[#18181c]"
              >
                Sign Out
              </button>
            </>
          ) : (
            <div className="pt-2 border-t border-[#1f1f24] flex flex-col gap-2">
              <Link
                to="/student/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center py-2 rounded-full bg-[#141418] border border-[#27272e] text-zinc-200 text-sm font-medium"
              >
                Student Login (Sign In / Sign Up)
              </Link>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center py-2 rounded-full bg-[#facc15] text-black text-sm font-bold"
              >
                Organizer Login (Sign In / Sign Up)
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
