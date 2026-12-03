import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const isOrganizerContext = user?.role === 'organizer' || location.pathname.startsWith('/organizer');
  return (
    <footer className="bg-[#070708] border-t border-[#1f1f24] text-zinc-400 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Brand & Tagline */}
          <div className="md:col-span-6 space-y-3">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-lg bg-[#121215] border border-[#27272e] flex items-center justify-center text-[#facc15] group-hover:border-[#facc15]/50 transition-colors">
                <Terminal className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-base tracking-tight text-white">
                CodeSwap<span className="text-[#facc15]">Arena</span>
              </span>
            </Link>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-sm leading-relaxed">
              A multi-organizer code debugging competition platform. Create challenges, introduce intentional bugs, swap anonymously, and debug to win.
            </p>
          </div>

          {/* Explore Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-600">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/contests" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                  Discover Contests
                </Link>
              </li>
              {!isOrganizerContext && (
                <li>
                  <Link to="/join-pin" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                    Join with PIN
                  </Link>
                </li>
              )}
              <li>
                <Link to="/student/login" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                  Student Arena
                </Link>
              </li>
              <li>
                <Link to="/student/results" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                  Results &amp; Standings
                </Link>
              </li>
            </ul>
          </div>

          {/* Site / Portal Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-600">
              Site
            </h3>
            <ul className="space-y-2.5 text-sm">
              {!isAuthenticated ? (
                <li>
                  <Link to="/login" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                    Organizer Login
                  </Link>
                </li>
              ) : (
                <li>
                  <Link
                    to={user?.role === 'organizer' ? '/organizer/dashboard' : user?.role === 'admin' ? '/admin/dashboard' : '/student/dashboard'}
                    className="text-zinc-300 hover:text-[#facc15] transition-colors"
                  >
                    My Dashboard
                  </Link>
                </li>
              )}
              <li>
                <Link to="/organizer/create-contest" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                  Create Contest
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-zinc-300 hover:text-[#facc15] transition-colors">
                  Admin Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal / Copyright Bar */}
      <div className="border-t border-[#1f1f24]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-600">
          <span>&copy; {new Date().getFullYear()} CodeSwap Arena. Create. Swap. Debug. Win.</span>
          <span>Multi-Language Competitive Debugging Platform</span>
        </div>
      </div>
    </footer>
  );
}
