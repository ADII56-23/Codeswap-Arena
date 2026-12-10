import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi, publicApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Loading from '../../components/Loading';
import {
  KeyRound,
  Trophy,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Compass,
  Users,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Layers
} from 'lucide-react';

export default function StudentContests() {
  const { user, isStudent, joinContestAsStudent, switchStudentContest } = useAuth();
  const navigate = useNavigate();

  const [enrolled, setEnrolled] = useState([]);
  const [publicContests, setPublicContests] = useState([]);
  const [activeEventId, setActiveEventId] = useState(user?.eventId || null);
  const [loading, setLoading] = useState(true);

  const [codeInput, setCodeInput] = useState('');
  const [verifiedContest, setVerifiedContest] = useState(null);
  const [displayName, setDisplayName] = useState(user?.full_name || user?.name || '');
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferred_language || 'python');
  const [verifying, setVerifying] = useState(false);
  const [joining, setJoining] = useState(false);
  const [switchingId, setSwitchingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const codeInputRef = useRef(null);

  const loadContests = useCallback(async () => {
    try {
      const res = await authApi.getStudentContests();
      if (res.success && res.data) {
        setEnrolled(res.data.enrolledContests || []);
        setPublicContests(res.data.publicContests || []);
        setActiveEventId(res.data.activeEventId || user?.eventId || null);
      }
    } catch (err) {
      console.error('Failed to load student contests:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.eventId]);

  useEffect(() => {
    loadContests();
  }, [loadContests]);

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setVerifying(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await publicApi.verifyCode(codeInput.trim());
      if (res.success && res.data?.contest) {
        const c = res.data.contest;
        setVerifiedContest(c);
        if (Array.isArray(c.allowed_languages) && c.allowed_languages.length > 0) {
          setPreferredLanguage((cur) => (c.allowed_languages.includes(cur) ? cur : c.allowed_languages[0]));
        }
      }
    } catch (err) {
      setVerifiedContest(null);
      setErrorMsg(err.message || 'Invalid contest code or PIN.');
    } finally {
      setVerifying(false);
    }
  };

  const handleJoinWithCode = async (e) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setJoining(true);
    setErrorMsg('');
    try {
      await joinContestAsStudent({
        code: codeInput.trim(),
        display_name: displayName.trim() || undefined,
        preferred_language: preferredLanguage,
      });
      setSuccessMsg('Joined contest successfully!');
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to join contest.');
    } finally {
      setJoining(false);
    }
  };

  const handleQuickJoinPublic = async (contest) => {
    if (!isStudent) {
      navigate(`/join-pin?code=${encodeURIComponent(contest.contest_code || '')}`);
      return;
    }
    setJoining(true);
    setErrorMsg('');
    try {
      await joinContestAsStudent({
        event_id: contest.id,
        preferred_language: contest.allowed_languages?.includes(user?.preferred_language)
          ? user.preferred_language
          : contest.allowed_languages?.[0] || 'python',
      });
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to join public contest.');
    } finally {
      setJoining(false);
    }
  };

  const handleSwitchContest = async (eventId) => {
    if (eventId === activeEventId) {
      navigate('/student/dashboard');
      return;
    }
    setSwitchingId(eventId);
    setErrorMsg('');
    try {
      await switchStudentContest(eventId);
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to switch active contest.');
    } finally {
      setSwitchingId(null);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadContests();
    setRefreshing(false);
  };

  if (loading) return <Loading message="Loading your contests..." />;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-7">
      {/* Page Header + Summary Stats */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#facc15]">
            <Sparkles className="w-3.5 h-3.5" /> Student Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Join &amp; My Contests
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Enter a contest using its Contest Code or private 6-digit PIN, switch between enrolled arenas, or join live public competitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-[#121215] border border-[#27272e] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#facc15]" />
            <div className="leading-tight">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 block font-semibold">Enrolled</span>
              <span className="text-xs font-mono font-bold text-white">{enrolled.length} Contest{enrolled.length === 1 ? '' : 's'}</span>
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-[#121215] border border-[#27272e] flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-400" />
            <div className="leading-tight">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 block font-semibold">Open Public</span>
              <span className="text-xs font-mono font-bold text-white">{publicContests.length} Available</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3.5 py-2.5 rounded-xl bg-[#121215] hover:bg-[#18181c] border border-[#27272e] text-zinc-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            title="Refresh contests list"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#facc15]' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Join Contest by Code / PIN Card */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#141418] via-[#121215] to-[#1a170c] rounded-3xl border border-[#2a2a33] shadow-xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#facc15]/15 border border-[#facc15]/30 flex items-center justify-center text-[#facc15] shrink-0 shadow-inner">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Join Contest with Code / PIN</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Enter a public Contest Code (e.g. <span className="font-mono text-zinc-200">BUG2026</span>) or private 6-digit organizer PIN
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#18181c] border border-[#27272e] text-[11px] font-medium text-zinc-400 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#facc15]" /> Instant Verification
          </div>
        </div>

        <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={codeInputRef}
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                setVerifiedContest(null);
              }}
              placeholder="Enter Contest Code or 6-Digit PIN..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 font-mono uppercase tracking-wider text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
            />
          </div>
          <button
            type="submit"
            disabled={verifying || !codeInput.trim()}
            className="px-6 py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:bg-[#18181c] disabled:text-zinc-500 disabled:border disabled:border-[#27272e] text-black text-xs font-extrabold tracking-wide shrink-0 shadow-md shadow-[#facc15]/10 transition-all inline-flex items-center justify-center gap-1.5"
          >
            {verifying ? 'Checking...' : 'Check Code'}
            {!verifying && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </form>

        {verifiedContest && (
          <form onSubmit={handleJoinWithCode} className="p-4 sm:p-5 rounded-2xl bg-[#0e0e11]/90 border border-[#facc15]/35 space-y-4 shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1f1f24]">
              <div>
                <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Contest Verified
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">{verifiedContest.name}</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Organized by <span className="text-zinc-200 font-medium">{verifiedContest.organizer_name}</span> • {verifiedContest.total_rounds || 4} Rounds
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#facc15]/15 border border-[#facc15]/30 text-[#facc15] text-[11px] font-bold uppercase">
                {verifiedContest.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Display / Team Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name or Team Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-xs focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Programming Language
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(verifiedContest.allowed_languages || ['python']).map((lang) => (
                    <button
                      type="button"
                      key={lang}
                      onClick={() => setPreferredLanguage(lang)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-mono uppercase font-bold border transition-all ${
                        preferredLanguage === lang
                          ? 'bg-[#facc15] border-[#facc15] text-black'
                          : 'bg-[#0a0a0b] border-[#27272e] text-zinc-300 hover:border-[#facc15]/40'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={joining}
              className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs flex items-center gap-2 shadow-md shadow-[#facc15]/15"
            >
              {joining ? 'Joining...' : 'Join & Open Arena'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* My Enrolled Contests */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#facc15]" /> My Enrolled Contests
          </h2>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#18181c] border border-[#27272e] text-zinc-400">
            {enrolled.length}
          </span>
        </div>

        {enrolled.length === 0 ? (
          <div className="p-8 rounded-3xl bg-[#121215]/70 border border-dashed border-[#27272e] flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#18181c] border border-[#27272e] flex items-center justify-center text-[#facc15]">
              <Trophy className="w-6 h-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h3 className="text-sm font-bold text-white">No Enrolled Contests Yet</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                You haven&apos;t joined any contests under this account yet. Enter an organizer PIN above or explore open public contests below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => codeInputRef.current?.focus()}
              className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] border border-[#27272e] text-xs font-semibold text-[#facc15] inline-flex items-center gap-1.5 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" /> Enter a Contest Code
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enrolled.map((item) => {
              const isCurrent = item.event_id === activeEventId;
              return (
                <div
                  key={item.participant_id}
                  className={`p-5 rounded-2xl border bg-[#121215] hover:border-[#facc15]/40 transition-all flex flex-col justify-between gap-4 ${
                    isCurrent ? 'border-[#facc15]/50 shadow-lg shadow-[#facc15]/5' : 'border-[#27272e]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-[#18181c] border border-[#27272e] text-[#facc15] font-bold">
                        {item.participant_code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isCurrent && (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase">
                            Active Arena
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full bg-[#18181c] text-zinc-300 border border-[#27272e] text-[10px] font-bold uppercase">
                          {item.event_status}
                        </span>
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-white">{item.event_name}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">{item.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 pt-1">
                      <span>Team: <strong className="text-zinc-200">{item.display_name}</strong></span>
                      {item.preferred_language && (
                        <span>Lang: <strong className="font-mono uppercase text-[#facc15]">{item.preferred_language}</strong></span>
                      )}
                      {item.total_rounds && (
                        <span className="inline-flex items-center gap-1">
                          <Layers className="w-3 h-3 text-zinc-500" /> {item.total_rounds} Rounds
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={switchingId === item.event_id}
                    onClick={() => handleSwitchContest(item.event_id)}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      isCurrent
                        ? 'bg-[#facc15] hover:bg-[#fde047] text-black shadow-sm shadow-[#facc15]/15'
                        : 'bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36]'
                    }`}
                  >
                    {switchingId === item.event_id
                      ? 'Switching...'
                      : isCurrent
                      ? 'Go to Active Arena'
                      : 'Switch & Enter Contest'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Open Public Contests */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#facc15]" /> Open Public Contests
          </h2>
          <Link
            to="/contests"
            className="text-xs font-semibold text-[#facc15] hover:text-[#fde047] inline-flex items-center gap-1 transition-colors"
          >
            Browse Directory <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {publicContests.length === 0 ? (
          <div className="p-8 rounded-3xl bg-[#121215]/70 border border-dashed border-[#27272e] flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#18181c] border border-[#27272e] flex items-center justify-center text-zinc-400">
              <Compass className="w-6 h-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h3 className="text-sm font-bold text-white">No Live Public Contests Right Now</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Public competitions will appear here automatically once organizers publish live or upcoming arenas. Have a private PIN? Enter it in the card above.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] border border-[#27272e] text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#facc15]' : ''}`} />
              Check for New Contests
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicContests.map((c) => {
              const alreadyJoined = enrolled.some((e) => e.event_id === c.id);
              return (
                <div
                  key={c.id}
                  className="p-5 rounded-2xl bg-[#121215] border border-[#27272e] hover:border-[#facc15]/40 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          c.status === 'live'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30'
                        }`}
                      >
                        {c.status}
                      </span>
                      {c.contest_code && (
                        <span className="font-mono text-[11px] text-zinc-400 bg-[#18181c] px-2 py-0.5 rounded border border-[#27272e]">
                          {c.contest_code}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-white">{c.name}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">{c.description}</p>
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" /> {c.registered_count} joined
                      </span>
                      <span>{c.total_rounds || 4} Rounds</span>
                    </div>
                  </div>

                  {alreadyJoined ? (
                    <button
                      type="button"
                      onClick={() => handleSwitchContest(c.id)}
                      className="w-full py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Enter Joined Contest
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={joining}
                      onClick={() => handleQuickJoinPublic(c)}
                      className="w-full py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm shadow-[#facc15]/15 transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Join Contest
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
