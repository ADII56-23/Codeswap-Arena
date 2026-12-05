import React, { useState, useEffect } from 'react';
import { NavLink, useParams, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Trophy,
  Users,
  Code2,
  GitBranch,
  Repeat2,
  FileCheck2,
  Award,
  Settings,
  ArrowLeft,
  Shield,
  AlertTriangle,
  FileText,
  UserCheck,
  Layers,
  Sparkles,
  PanelLeftOpen,
  X,
  History,
  KeyRound,
  Terminal
} from 'lucide-react';

export default function Sidebar() {
  const { user } = useAuth();
  const { id: contestId } = useParams();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isContestView = Boolean(contestId) && location.pathname.includes('/organizer/contests/');
  const isAdmin = user?.role === 'admin';
  const isStudentPortal = user?.role === 'student' || user?.role === 'participant';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const adminNav = [
    { name: 'Platform Overview', path: '/admin/dashboard', icon: LayoutDashboard, exact: true },
    { name: 'Organizers', path: '/admin/organizers', icon: UserCheck },
    { name: 'All Contests', path: '/admin/contests', icon: Trophy },
    { name: 'Abuse Reports', path: '/admin/reports', icon: AlertTriangle },
    { name: 'Audit Logs', path: '/admin/audit-logs', icon: FileText },
    { name: 'Platform Settings', path: '/admin/settings', icon: Settings },
  ];

  const contestNav = [
    { name: 'Overview', path: `/organizer/contests/${contestId}`, icon: LayoutDashboard, exact: true },
    { name: 'Participants', path: `/organizer/contests/${contestId}/participants`, icon: Users },
    { name: 'Co-Organizers', path: `/organizer/contests/${contestId}/co-organizers`, icon: UserCheck },
    { name: 'Code Library', path: `/organizer/contests/${contestId}/code-blocks`, icon: Code2 },
    { name: 'Round Manager', path: `/organizer/contests/${contestId}/rounds`, icon: Layers },
    { name: 'Assignments', path: `/organizer/contests/${contestId}/assignments`, icon: GitBranch },
    { name: 'Swap Manager', path: `/organizer/contests/${contestId}/swaps`, icon: Repeat2, highlight: true },
    { name: 'Submissions', path: `/organizer/contests/${contestId}/submissions`, icon: FileCheck2 },
    { name: 'Evaluations', path: `/organizer/contests/${contestId}/evaluations`, icon: Award },
    { name: 'Leaderboard', path: `/organizer/contests/${contestId}/leaderboard`, icon: Trophy },
    { name: 'Contest Settings', path: `/organizer/contests/${contestId}/settings`, icon: Settings },
  ];

  const generalNav = [
    { name: 'Dashboard Overview', path: '/organizer/dashboard', icon: LayoutDashboard, exact: true },
    { name: 'My Contests', path: '/organizer/contests', icon: Trophy },
    { name: 'Code Library', path: '/organizer/code-library', icon: Code2 },
    { name: 'Create Contest', path: '/organizer/create-contest', icon: Sparkles },
    { name: 'Profile Settings', path: '/organizer/profile', icon: Settings },
  ];

  const studentNav = [
    { name: 'Arena Dashboard', path: '/student/dashboard', icon: LayoutDashboard, exact: true },
    { name: 'Join & My Contests', path: '/student/contests', icon: KeyRound },
    { name: 'Code Playground', path: '/student/playground', icon: Terminal },
    { name: 'Played History', path: '/student/history', icon: History },
    { name: 'Results & Standings', path: '/student/results', icon: Trophy },
    { name: 'Student Profile', path: '/student/profile', icon: Settings },
  ];

  const navItems = isAdmin
    ? adminNav
    : isStudentPortal
    ? studentNav
    : isContestView
    ? contestNav
    : generalNav;
  const sectionLabel = isAdmin
    ? 'Platform Admin Portal'
    : isStudentPortal
    ? 'Student Portal'
    : isContestView
    ? 'Contest Controls'
    : 'Organizer Navigation';

  const renderLinks = (onNavigate) => (
    <>
      {isContestView && (
        <NavLink
          to="/organizer/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-400 hover:text-[#facc15] transition-colors mb-4 rounded-lg hover:bg-[#18181c]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to All Contests
        </NavLink>
      )}

      {isAdmin ? (
        <div className="flex items-center gap-2 px-3 py-2 text-[#facc15] font-bold text-xs uppercase tracking-wider mb-2">
          <Shield className="w-4 h-4" /> {sectionLabel}
        </div>
      ) : (
        <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
          {sectionLabel}
        </div>
      )}

      <nav className="space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={Boolean(item.exact)}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-[#facc15] text-black font-bold shadow-sm shadow-[#facc15]/20'
                  : item.highlight
                  ? 'text-[#facc15] hover:text-[#fde047] bg-[#facc15]/10 hover:bg-[#facc15]/15 border border-[#facc15]/25'
                  : 'text-zinc-400 hover:text-white hover:bg-[#18181c]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <item.icon className={`w-4 h-4 shrink-0 ${item.highlight && !isActive ? 'text-[#facc15]' : ''}`} />
                  <span className="truncate">{item.name}</span>
                </div>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </>
  );

  return (
    <>
      {/* Mobile / Tablet Compact Portal Bar */}
      <div className="lg:hidden bg-[#0d0d10] border-b border-[#1f1f24] px-4 py-2.5 flex items-center justify-between gap-3 sticky top-16 z-30">
        <div className="flex items-center gap-2 min-w-0">
          {isContestView && (
            <NavLink
              to="/organizer/dashboard"
              className="p-1.5 rounded-lg bg-[#18181c] border border-[#27272e] text-zinc-300 hover:text-[#facc15] shrink-0"
              title="Back to All Contests"
            >
              <ArrowLeft className="w-4 h-4" />
            </NavLink>
          )}
          <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] truncate">
            {sectionLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181c] hover:bg-[#222229] border border-[#27272e] text-xs font-semibold text-zinc-200 shrink-0"
        >
          <PanelLeftOpen className="w-4 h-4 text-[#facc15]" />
          Menu
        </button>
      </div>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0d0d10] border-r border-[#1f1f24] text-zinc-300 h-full overflow-y-auto p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#1f1f24]">
              <span className="text-xs font-bold uppercase tracking-wider text-white">Portal Menu</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181c]"
                aria-label="Close portal menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#0d0d10] border-r border-[#1f1f24] text-zinc-300 min-h-[calc(100vh-4rem)] flex-col p-4 shrink-0">
        {renderLinks()}
      </aside>
    </>
  );
}
