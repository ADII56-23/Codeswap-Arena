import React from 'react';
import { Link } from 'react-router-dom';
import { Terminal } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-950 border-t border-slate-800/80 text-slate-300 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Brand & Tagline */}
          <div className="md:col-span-6 space-y-3">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-indigo-400 group-hover:border-indigo-500/50 transition-colors">
                <Terminal className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-base tracking-tight text-white">
                CodeSwap<span className="text-emerald-400">Arena</span>
              </span>
            </Link>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm leading-relaxed">
              A multi-organizer code debugging competition platform. Create challenges, introduce intentional bugs, swap anonymously, and debug to win.
            </p>
          </div>

          {/* Explore Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/contests" className="text-slate-300 hover:text-white transition-colors">
                  Discover Contests
                </Link>
              </li>
              <li>
                <Link to="/join-pin" className="text-slate-300 hover:text-white transition-colors">
                  Join with PIN
                </Link>
              </li>
              <li>
                <Link to="/student/login" className="text-slate-300 hover:text-white transition-colors">
                  Student Arena
                </Link>
              </li>
              <li>
                <Link to="/student/results" className="text-slate-300 hover:text-white transition-colors">
                  Results &amp; Standings
                </Link>
              </li>
            </ul>
          </div>

          {/* Site / Portal Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
              Site
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/login" className="text-slate-300 hover:text-white transition-colors">
                  Organizer Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-slate-300 hover:text-white transition-colors">
                  Register Organizer
                </Link>
              </li>
              <li>
                <Link to="/organizer/create-contest" className="text-slate-300 hover:text-white transition-colors">
                  Create Contest
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-slate-300 hover:text-white transition-colors">
                  Admin Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal / Copyright Bar */}
      <div className="border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} CodeSwap Arena. Create. Swap. Debug. Win.</span>
          <span>Multi-Language Competitive Debugging Platform</span>
        </div>
      </div>
    </footer>
  );
}
