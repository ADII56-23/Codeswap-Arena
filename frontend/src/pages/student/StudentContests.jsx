import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, publicApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Loading from '../../components/Loading';
import {
  KeyRound,
  Trophy,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Code2,
  Compass,
  Users,
  Sparkles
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

  if (loading) return <Loading message="Loading your contests..." />;

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
          Student Portal
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Join &amp; My Contests
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Join a contest using its Contest Code or PIN, switch between active contests, or enter open public competitions.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Join Contest by Code / PIN Card */}
      <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#facc15]/15 border border-[#facc15]/30 flex items-center justify-center text-[#facc15]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Join Contest with Code / PIN</h2>
            <p className="text-xs text-zinc-400">
              Enter a public Contest Code (e.g. BUG2026) or private 6-digit PIN from your organizer
            </p>
          </div>
        </div>

        <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              setVerifiedContest(null);
            }}
            placeholder="Enter Contest Code or PIN..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white font-mono uppercase tracking-wider text-sm focus:outline-none focus:border-[#facc15]"
          />
          <button
            type="submit"
            disabled={verifying || !codeInput.trim()}
            className="px-5 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] disabled:opacity-50 text-white border border-[#2d2d36] text-xs font-bold shrink-0"
          >
            {verifying ? 'Checking...' : 'Check Code'}
          </button>
        </form>

        {verifiedContest && (
          <form onSubmit={handleJoinWithCode} className="p-4 rounded-2xl bg-[#1c1a0e]/70 border border-[#facc15]/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Contest Verified
                </span>
                <h3 className="text-base font-bold text-white mt-0.5">{verifiedContest.name}</h3>
                <p className="text-xs text-zinc-400">
                  Organized by {verifiedContest.organizer_name} • {verifiedContest.total_rounds || 4} Rounds
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#facc15]/15 text-[#facc15] text-[11px] font-bold uppercase">
                {verifiedContest.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Display / Team Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name or Team Name"
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-xs focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Programming Language
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(verifiedContest.allowed_languages || ['python']).map((lang) => (
                    <button
                      type="button"
                      key={lang}
                      onClick={() => setPreferredLanguage(lang)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono uppercase font-bold border ${
                        preferredLanguage === lang
                          ? 'bg-[#facc15] border-[#facc15] text-black'
                          : 'bg-[#0a0a0b] border-[#27272e] text-zinc-300'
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
              className="px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs flex items-center gap-2"
            >
              {joining ? 'Joining...' : 'Join & Open Arena'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* My Joined Contests */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#facc15]" /> My Enrolled Contests ({enrolled.length})
        </h2>

        {enrolled.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#121215] border border-[#27272e] text-xs text-zinc-400">
            You haven&apos;t joined any contests under this account yet. Use a Contest Code / PIN above or pick an open public contest below.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enrolled.map((item) => {
              const isCurrent = item.event_id === activeEventId;
              return (
                <div
                  key={item.participant_id}
                  className={`p-5 rounded-2xl border bg-[#121215] flex flex-col justify-between gap-4 ${
                    isCurrent ? 'border-[#facc15]/50 shadow-lg shadow-[#facc15]/5' : 'border-[#27272e]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-[#18181c] border border-[#27272e] text-[#facc15] font-bold">
                        {item.participant_code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase">
                            Active Arena
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-[#18181c] text-zinc-300 border border-[#27272e] text-[10px] font-bold uppercase">
                          {item.event_status}
                        </span>
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-white">{item.event_name}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-2">{item.description}</p>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                      <span>Team: <strong className="text-zinc-300">{item.display_name}</strong></span>
                      {item.preferred_language && (
                        <span>Lang: <strong className="font-mono uppercase text-[#facc15]">{item.preferred_language}</strong></span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={switchingId === item.event_id}
                    onClick={() => handleSwitchContest(item.event_id)}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      isCurrent
                        ? 'bg-[#facc15] hover:bg-[#fde047] text-black'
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
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Compass className="w-5 h-5 text-[#facc15]" /> Open Public Contests
        </h2>

        {publicContests.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#121215] border border-[#27272e] text-xs text-zinc-400">
            No live or upcoming public contests right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicContests.map((c) => {
              const alreadyJoined = enrolled.some((e) => e.event_id === c.id);
              return (
                <div
                  key={c.id}
                  className="p-5 rounded-2xl bg-[#121215] border border-[#27272e] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] text-[10px] font-bold uppercase">
                        {c.status}
                      </span>
                      {c.contest_code && (
                        <span className="font-mono text-[11px] text-zinc-400">Code: {c.contest_code}</span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-white">{c.name}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-2">{c.description}</p>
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
                      className="w-full py-2 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Enter Joined Contest
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={joining}
                      onClick={() => handleQuickJoinPublic(c)}
                      className="w-full py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black text-xs font-bold flex items-center justify-center gap-1.5"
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
