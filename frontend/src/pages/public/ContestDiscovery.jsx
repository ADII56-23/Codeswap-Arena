import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { publicApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import ContestCard from '../../components/ContestCard';
import Loading from '../../components/Loading';
import { Search, Filter, KeyRound, Swords, Trophy } from 'lucide-react';

const PREVIEW_TABS = [
  {
    id: 'py',
    label: 'main.py',
    comment: '# 40-line challenge · max 6 bugs',
    code: 'print("ready to swap and debug")',
    output: 'ready to swap and debug',
  },
  {
    id: 'js',
    label: 'main.js',
    comment: '// no install · browser sandbox',
    code: 'console.log("ready when you are");',
    output: 'ready when you are',
  },
  {
    id: 'cpp',
    label: 'main.cpp',
    comment: '// fast C++17 automated judge',
    code: 'cout << "all tests green" << endl;',
    output: 'all tests green',
  },
];

export default function ContestDiscovery() {
  const { isAuthenticated, isOrganizer, isParticipant, isAdmin } = useAuth();
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [activeTab, setActiveTab] = useState('py');

  const fetchContests = async () => {
    setLoading(true);
    try {
      const res = await publicApi.getContests({
        search: search || undefined,
        status: statusFilter || undefined,
        language: languageFilter || undefined,
      });
      if (res.success && res.data) {
        setContests(res.data.contests || []);
      }
    } catch (err) {
      console.error('Failed to load contests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchContests();
    }, 250);
    return () => clearTimeout(delayDebounce);
  }, [search, statusFilter, languageFilter]);

  const currentPreview = PREVIEW_TABS.find((t) => t.id === activeTab) || PREVIEW_TABS[0];

  return (
    <div className="bg-[#0a0a0b] text-zinc-100">
      {/* 1. Pixel-dot Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#1b1b20] bg-[#0a0a0b]">
        <div className="absolute inset-0 bg-dot-matrix opacity-70 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#0a0a0b] to-transparent pointer-events-none" />
        <div className="max-w-5xl mx-auto px-6 sm:px-8 lg:px-10 py-24 sm:py-36 text-center relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-[#121215] border border-[#27272e] text-[#facc15] mx-auto flex items-center justify-center mb-7 shadow-lg">
            <Swords className="w-7 h-7" />
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
            Create. Swap. <span className="text-[#facc15]">Debug.</span> Win.
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base max-w-2xl mx-auto mt-5 leading-relaxed">
            Multi-organizer competitive debugging arena. Receive working ~40-line code, introduce up to 6 clever bugs, swap anonymously with peers, and repair faster than anyone else.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            {isAuthenticated ? (
              isOrganizer ? (
                <>
                  <Link
                    to="/organizer/dashboard"
                    className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold shadow-lg shadow-[#facc15]/15 transition-all"
                  >
                    Go to Organizer Dashboard
                  </Link>
                  <Link
                    to="/organizer/create-contest"
                    className="px-6 py-2.5 rounded-full bg-[#121215] hover:bg-[#18181c] border border-[#27272e] text-zinc-100 text-sm font-semibold transition-all inline-flex items-center gap-2"
                  >
                    <Trophy className="w-4 h-4 text-[#facc15]" /> Create Contest
                  </Link>
                </>
              ) : isParticipant ? (
                <>
                  <Link
                    to="/student/dashboard"
                    className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold shadow-lg shadow-[#facc15]/15 transition-all"
                  >
                    Go to Student Arena
                  </Link>
                  <Link
                    to="/student/results"
                    className="px-6 py-2.5 rounded-full bg-[#121215] hover:bg-[#18181c] border border-[#27272e] text-zinc-100 text-sm font-semibold transition-all"
                  >
                    View Results
                  </Link>
                </>
              ) : (
                <Link
                  to={isAdmin ? '/admin/dashboard' : '/'}
                  className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold shadow-lg shadow-[#facc15]/15 transition-all"
                >
                  Go to Admin Dashboard
                </Link>
              )
            ) : (
              <>
                <Link
                  to="/student/login"
                  className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold shadow-lg shadow-[#facc15]/15 transition-all"
                >
                  Enter Student Arena
                </Link>
                <Link
                  to="/join-pin"
                  className="px-6 py-2.5 rounded-full bg-[#121215] hover:bg-[#18181c] border border-[#27272e] text-zinc-100 text-sm font-semibold transition-all inline-flex items-center gap-2"
                >
                  <KeyRound className="w-4 h-4 text-[#facc15]" /> Join with PIN
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-2.5 text-sm font-semibold text-[#facc15] hover:text-[#fde047] transition-colors"
                >
                  Organizer Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 py-20 sm:py-28 space-y-28 sm:space-y-36">
        {/* 2. "Three ways in" Feature Row */}
        <section>
          <div className="max-w-2xl mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Three stages. One arena.
            </h2>
            <p className="text-sm text-zinc-400 mt-3 leading-relaxed">
              Sabotage cleanly, swap anonymously, and repair under decreasing timers. Same brand, same editor feel.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <div className="bg-[#0f0f12] border border-[#1f1f25] hover:border-[#facc15]/35 rounded-2xl p-8 min-h-[220px] flex flex-col justify-between transition-colors">
              <div>
                <h3 className="text-lg font-bold text-white mb-2.5">Bug Introduction</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Receive a ready-made ~40-line program in your chosen language and insert 1 to 6 intentional bugs while keeping I/O intact.
                </p>
              </div>
              <Link
                to={isOrganizer ? '/organizer/contests' : isParticipant ? '/student/dashboard' : '/student/login'}
                className="mt-8 inline-block text-sm font-bold text-[#facc15] hover:text-[#fde047] transition-colors"
              >
                {isOrganizer ? 'Manage contests' : isParticipant ? 'Open workspace' : 'Enter with contest code'}
              </Link>
            </div>

            <div className="bg-[#0f0f12] border border-[#1f1f25] hover:border-[#facc15]/35 rounded-2xl p-8 min-h-[220px] flex flex-col justify-between transition-colors">
              <div>
                <h3 className="text-lg font-bold text-white mb-2.5">Anonymous Swap</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Our mathematical derangement engine assigns every team a peer&apos;s sabotaged code with zero sender identity exposed.
                </p>
              </div>
              <a
                href="#live-contests"
                className="mt-8 inline-block text-sm font-bold text-[#facc15] hover:text-[#fde047] transition-colors"
              >
                Browse live contests
              </a>
            </div>

            <div className="bg-[#0f0f12] border border-[#1f1f25] hover:border-[#facc15]/35 rounded-2xl p-8 min-h-[220px] flex flex-col justify-between transition-colors">
              <div>
                <h3 className="text-lg font-bold text-white mb-2.5">Repair &amp; Evaluate</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Run custom stdin tests, fix the bugs before the clock runs out, and advance across 4 decreasing-time rounds.
                </p>
              </div>
              <Link
                to={isOrganizer ? '/organizer/create-contest' : isParticipant ? '/student/results' : '/login'}
                className="mt-8 inline-block text-sm font-bold text-[#facc15] hover:text-[#fde047] transition-colors"
              >
                {isOrganizer ? 'Create a contest' : isParticipant ? 'Check results' : 'Host a contest'}
              </Link>
            </div>
          </div>
        </section>

        {/* 3. "Hit run. Read the output." Interactive Code Showcase */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Hit run. Read the output.
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Sandboxed execution from the browser — the same Run loop for bug introduction, peer debugging, and hidden test evaluation.
            </p>
            <p className="text-sm text-zinc-400">
              Compete in{' '}
              <span className="text-[#facc15] font-medium">Python</span>,{' '}
              <span className="text-[#facc15] font-medium">JavaScript</span>,{' '}
              <span className="text-[#facc15] font-medium">C++</span>,{' '}
              <span className="text-[#facc15] font-medium">Java</span>, or{' '}
              <span className="text-[#facc15] font-medium">C</span>.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-[#0f0f12] border border-[#1f1f25] rounded-2xl overflow-hidden shadow-2xl">
              <div className="flex items-center gap-2 border-b border-[#1f1f25] px-5 pt-3 bg-[#0c0c0e]">
                {PREVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2.5 text-xs sm:text-sm font-mono transition-colors border-b-2 ${
                      activeTab === tab.id
                        ? 'text-white border-[#facc15] font-semibold'
                        : 'text-zinc-500 border-transparent hover:text-zinc-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="p-6 sm:p-8 font-mono text-xs sm:text-sm space-y-4 min-h-[156px]">
                <div className="text-zinc-500">{currentPreview.comment}</div>
                <div className="text-sky-300">{currentPreview.code}</div>
                <div className="pt-3 text-[#facc15]">{currentPreview.output}</div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. "Swap & Battle" Two-Card Matchup Showcase */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="bg-[#0f0f12] border border-[#1f1f25] rounded-2xl p-7 sm:p-8 space-y-6">
              <div className="flex items-center justify-between text-xs font-mono uppercase tracking-widest text-zinc-500">
                <span>TEAM ALPHA</span>
                <span className="text-[#facc15] font-bold">VS</span>
                <span>PEER CODE</span>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="rounded-xl bg-[#1c1a0e] border border-[#facc15]/25 p-5 sm:p-6">
                  <div className="text-2xl font-mono font-extrabold text-[#facc15]">01:12</div>
                  <div className="text-xs sm:text-sm text-zinc-400 mt-2">tests green · 0 unres</div>
                </div>
                <div className="rounded-xl bg-[#141418] border border-[#222229] p-5 sm:p-6">
                  <div className="text-2xl font-mono font-extrabold text-zinc-400">01:48</div>
                  <div className="text-xs sm:text-sm text-zinc-500 mt-2">still debugging</div>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-zinc-500">
                Same ~40-line base. Anonymous peer bugs. Fastest clean fix advances.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Arena Battle
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-md">
              Join a live contest round in seconds. Spot the subtle errors introduced by another team, run your fix, and race the server clock.
            </p>
            <div className="pt-2">
              <Link
                to={isOrganizer ? '/organizer/dashboard' : isParticipant ? '/student/dashboard' : '/student/login'}
                className="inline-flex items-center px-7 py-3.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold shadow-lg shadow-[#facc15]/15 transition-all"
              >
                {isOrganizer ? 'Open organizer dashboard' : 'Enter contest lobby'}
              </Link>
            </div>
          </div>
        </section>

        {/* 5. Live & Upcoming Contests Grid */}
        <section id="live-contests" className="space-y-8 pt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-white">
                Live &amp; Upcoming Contests
              </h2>
              <p className="text-sm text-zinc-400 mt-2">
                Pick a public competition or enter a private contest using your organizer&apos;s PIN.
              </p>
            </div>
          </div>

          {/* Search and Filters Bar */}
          <div className="bg-[#121215] rounded-2xl border border-[#222229] p-5 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by contest title or organizer..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#facc15] transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-zinc-500" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs font-medium text-zinc-200 focus:outline-none focus:border-[#facc15]"
                >
                  <option value="">All Statuses</option>
                  <option value="live">Live Now</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <select
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs font-medium text-zinc-200 focus:outline-none focus:border-[#facc15]"
              >
                <option value="">All Languages</option>
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
                <option value="c">C</option>
              </select>
            </div>
          </div>

          {loading ? (
            <Loading message="Fetching active competitions..." />
          ) : contests.length === 0 ? (
            <div className="bg-[#121215] rounded-2xl border border-[#222229] p-12 text-center max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-[#facc15]/10 text-[#facc15] mx-auto flex items-center justify-center mb-4 border border-[#facc15]/25">
                <Trophy className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">No Contests Found</h3>
              <p className="text-xs text-zinc-400 mt-1 mb-6">
                No public contests matched your search or filters. Try adjusting your criteria or join with a private PIN.
              </p>
              <Link
                to="/join-pin"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#facc15] text-black text-xs font-bold"
              >
                <KeyRound className="w-4 h-4" /> Enter Contest PIN
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {contests.map((c) => (
                <ContestCard key={c.id} contest={c} />
              ))}
            </div>
          )}
        </section>

        {/* 6. "Ready when you are" Warm Gold Glow CTA Banner */}
        <section className="rounded-2xl border border-[#facc15]/25 bg-gold-glow px-8 py-16 sm:py-24 text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Ready when you are
          </h2>
          <p className="text-sm text-zinc-400 max-w-xl mx-auto mt-4 leading-relaxed">
            Join a live debugging round with your contest code, enter with a private PIN, or sign in as an organizer to launch your own tournament.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            {isAuthenticated ? (
              isOrganizer ? (
                <>
                  <Link
                    to="/organizer/dashboard"
                    className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold transition-all"
                  >
                    Organizer Dashboard
                  </Link>
                  <Link
                    to="/organizer/create-contest"
                    className="px-6 py-2.5 rounded-full bg-[#0e0e11] hover:bg-[#18181c] border border-[#27272e] text-white text-sm font-semibold transition-all"
                  >
                    Create Contest
                  </Link>
                </>
              ) : isParticipant ? (
                <>
                  <Link
                    to="/student/dashboard"
                    className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold transition-all"
                  >
                    My Arena Dashboard
                  </Link>
                  <Link
                    to="/student/results"
                    className="px-6 py-2.5 rounded-full bg-[#0e0e11] hover:bg-[#18181c] border border-[#27272e] text-white text-sm font-semibold transition-all"
                  >
                    View Standings
                  </Link>
                </>
              ) : (
                <Link
                  to="/admin/dashboard"
                  className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold transition-all"
                >
                  Admin Dashboard
                </Link>
              )
            ) : (
              <>
                <Link
                  to="/student/login"
                  className="px-6 py-2.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black text-sm font-bold transition-all"
                >
                  Student Arena
                </Link>
                <Link
                  to="/join-pin"
                  className="px-6 py-2.5 rounded-full bg-[#0e0e11] hover:bg-[#18181c] border border-[#27272e] text-white text-sm font-semibold transition-all"
                >
                  Join with PIN
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-2.5 text-sm font-bold text-[#facc15] hover:text-[#fde047] transition-colors"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
