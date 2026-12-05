import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Code2, KeyRound, LogOut, User, Compass, Trophy, Shield, ChevronDown, Menu, X, History } from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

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

  const displayName = user?.name || user?.full_name || user?.display_name || user?.username || user?.email || 'User';
  const isOrganizerContext = user?.role === 'organizer' || location.pathname.startsWith('/organizer');
  const isStudentUser = user?.role === 'participant' || user?.role === 'student';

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

            {/* Desktop Navigation Links */}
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
          </div>

          {/* User / Auth Actions */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#121215] hover:bg-[#18181c] border border-[#27272e] transition-all text-sm font-medium"
                >
                  <div className="w-7 h-7 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30 flex items-center justify-center font-bold text-xs uppercase">
                    {displayName.charAt(0)}
                  </div>
                  <span className="text-zinc-200 max-w-[140px] truncate">{displayName}</span>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30">
                    {user?.role}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                </button>

                {/* Dropdown Menu */}
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#121215] border border-[#27272e] shadow-2xl py-1 text-zinc-200 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2 border-b border-[#1f1f24]">
                      <p className="text-xs text-zinc-500">Signed in as</p>
                      <p className="text-sm font-semibold truncate text-white">{displayName}</p>
                    </div>

                    <Link
                      to={getDashboardLink()}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                    >
                      <Trophy className="w-4 h-4 text-[#facc15]" />
                      Dashboard
                    </Link>

                    {isStudentUser && (
                      <>
                        <Link
                          to="/student/contests"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                        >
                          <KeyRound className="w-4 h-4 text-[#facc15]" />
                          Join &amp; My Contests
                        </Link>
                        <Link
                          to="/student/playground"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                        >
                          <Code2 className="w-4 h-4 text-[#facc15]" />
                          Code Playground
                        </Link>
                        <Link
                          to="/student/history"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                        >
                          <History className="w-4 h-4 text-[#facc15]" />
                          Played History
                        </Link>
                        <Link
                          to="/student/profile"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                        >
                          <User className="w-4 h-4 text-zinc-400" />
                          Student Profile
                        </Link>
                      </>
                    )}

                    {user?.role === 'organizer' && (
                      <Link
                        to="/organizer/profile"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                      >
                        <User className="w-4 h-4 text-zinc-400" />
                        Organizer Profile
                      </Link>
                    )}

                    {user?.role === 'admin' && (
                      <Link
                        to="/admin/settings"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#18181c] transition-colors"
                      >
                        <Shield className="w-4 h-4 text-[#facc15]" />
                        Platform Settings
                      </Link>
                    )}

                    <div className="border-t border-[#1f1f24] my-1"></div>

                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-left flex items-center gap-2 px-4 py-2.5 text-sm text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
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
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181c]"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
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
                My Dashboard
              </Link>
              {isStudentUser && (
                <>
                  <Link
                    to="/student/contests"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
                  >
                    Join &amp; My Contests
                  </Link>
                  <Link
                    to="/student/playground"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
                  >
                    Code Playground
                  </Link>
                  <Link
                    to="/student/history"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
                  >
                    Played History
                  </Link>
                  <Link
                    to="/student/results"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
                  >
                    Results &amp; Standings
                  </Link>
                  <Link
                    to="/student/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
                  >
                    Student Profile
                  </Link>
                </>
              )}
              {user?.role === 'organizer' && (
                <Link
                  to="/organizer/code-library"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-base font-medium text-zinc-300 hover:bg-[#18181c]"
                >
                  Code Library
                </Link>
              )}
              <button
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
