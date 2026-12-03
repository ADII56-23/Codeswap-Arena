import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { publicApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Loading from '../../components/Loading';
import { Trophy, Calendar, Users, Code2, ShieldAlert, CheckCircle2, ArrowRight, UserPlus, X } from 'lucide-react';

export default function ContestDetails() {
  const { id } = useParams();
  const [contest, setContest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('python');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const { directEnterParticipant } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    async function loadContest() {
      try {
        const res = await publicApi.getContest(id);
        if (res.success && res.data?.contest) {
          const c = res.data.contest;
          setContest(c);
          if (Array.isArray(c.allowed_languages) && c.allowed_languages.length > 0) {
            setPreferredLanguage(c.allowed_languages[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load contest:', err);
      } finally {
        setLoading(false);
      }
    }
    loadContest();
  }, [id]);

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    setJoinError('');
    setIsJoining(true);

    try {
      await directEnterParticipant({
        event_id: id,
        code: contest?.contest_code || undefined,
        display_name: displayName.trim(),
        preferred_language: preferredLanguage,
      });
      navigate('/student/dashboard');
    } catch (err) {
      setJoinError(err.message || 'Failed to enter contest.');
    } finally {
      setIsJoining(false);
    }
  };

  if (loading) return <Loading message="Loading contest details..." />;
  if (!contest) {
    return (
      <div className="max-w-md mx-auto my-16 text-center bg-[#121215] p-8 rounded-2xl border border-[#27272e]">
        <h2 className="text-lg font-bold text-white">Contest Not Found</h2>
        <p className="text-xs text-zinc-400 mt-1 mb-4">This contest does not exist or has been removed.</p>
        <Link to="/contests" className="px-4 py-2 rounded-xl bg-[#121215] text-white border border-[#27272e] text-xs font-semibold">
          Back to Contests
        </Link>
      </div>
    );
  }

  const {
    name,
    description,
    banner_url,
    organizer_name,
    organizer_organization,
    organizer_bio,
    allowed_languages = [],
    max_participants,
    registered_count = 0,
    rules,
    start_time,
    end_time,
    status,
  } = contest;

  const isLive = status === 'live';
  const seatsRemaining = Math.max(0, max_participants - registered_count);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Banner Header */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-900 border border-[#222229] text-white shadow-xl mb-8">
        {banner_url && (
          <img
            src={banner_url}
            alt={name}
            className="w-full h-56 sm:h-72 object-cover opacity-60"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent"></div>

        <div className="absolute bottom-6 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              {isLive ? (
                <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-rose-600 text-white">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#121215] animate-ping"></span> LIVE NOW
                </span>
              ) : (
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#facc15] text-black font-bold">
                  {status?.toUpperCase()}
                </span>
              )}
              <span className="text-xs font-mono text-slate-300">
                {seatsRemaining} Seats Remaining
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{name}</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Hosted by <span className="font-semibold text-white">{organizer_name}</span> {organizer_organization && `(${organizer_organization})`}
            </p>
          </div>

          <button
            onClick={() => setJoinModalOpen(true)}
            className="px-6 py-3 rounded-2xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-sm shadow-lg shadow-[#facc15]/20 flex items-center justify-center gap-2 transition-all shrink-0"
          >
            <UserPlus className="w-4 h-4" /> Join This Contest
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Description & Rules */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-6 shadow-sm">
            <h2 className="text-base font-bold text-white mb-3">About This Competition</h2>
            <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-wrap">{description}</p>
          </div>

          {rules && (
            <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-6 shadow-sm">
              <h2 className="text-base font-bold text-white mb-3 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500" /> Contest Rules & Guidelines
              </h2>
              <div className="text-sm text-zinc-400 leading-relaxed whitespace-pre-wrap font-sans bg-[#0e0e11] p-4 rounded-xl border border-[#1f1f24]">
                {rules}
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Timeline & Specs */}
        <div className="space-y-6">
          {/* Key Details Card */}
          <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Competition Specs</h3>

            <div>
              <span className="text-xs text-zinc-500 block mb-1">Contest Code & Format</span>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono font-bold text-sm px-3 py-1 rounded-lg bg-slate-900 text-[#fde047]">
                  {contest.contest_code || 'PUBLIC'}
                </span>
                <span className="text-xs font-semibold text-zinc-400">
                  {contest.total_rounds || 4} Rounds • Max {contest.max_errors_per_submission || 6} Errors
                </span>
              </div>

              <span className="text-xs text-zinc-500 block mb-1">Allowed Languages</span>
              <div className="flex flex-wrap gap-1.5">
                {allowed_languages.map((l) => (
                  <span
                    key={l}
                    className="text-xs font-mono uppercase px-2.5 py-1 rounded-lg bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25 font-semibold border border-[#facc15]/20"
                  >
                    {l}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#1f1f24]">
              <span className="text-xs text-zinc-500 block mb-1">Participant Capacity</span>
              <p className="text-sm font-semibold text-zinc-100">
                {registered_count} / {max_participants} registered
              </p>
            </div>

            <div className="pt-3 border-t border-[#1f1f24]">
              <span className="text-xs text-zinc-500 block mb-1">Scheduled Timeline</span>
              <p className="text-xs text-zinc-300">
                Start: {new Date(start_time).toLocaleString()}
              </p>
              <p className="text-xs text-zinc-300 mt-1">
                End: {new Date(end_time).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Organizer Card */}
          {organizer_bio && (
            <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-6 shadow-sm">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2">About Organizer</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{organizer_bio}</p>
            </div>
          )}
        </div>
      </div>

      {/* Join Modal */}
      {joinModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-md w-full p-6 sm:p-8 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setJoinModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400 hover:bg-[#18181c]"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-white mb-1">Enter {name}</h3>
            <p className="text-xs text-zinc-400 mb-6">
              Write your name or team name and pick a programming language to jump straight into the arena.
            </p>

            {joinError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 text-rose-300 text-xs border border-rose-200">
                {joinError}
              </div>
            )}

            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                  Your Name / Team Name *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Team Phoenix or Alex"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Choose Programming Language *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {allowed_languages.map((lang) => (
                    <button
                      type="button"
                      key={lang}
                      onClick={() => setPreferredLanguage(lang)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-mono uppercase font-bold border transition-all ${
                        preferredLanguage === lang
                          ? 'bg-[#facc15] border-[#facc15] text-black font-bold shadow-sm'
                          : 'bg-[#121215] border-[#27272e] text-zinc-400 hover:bg-[#0e0e11]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isJoining || !displayName.trim()}
                className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 transition-all mt-2"
              >
                {isJoining ? 'Entering Arena...' : 'Enter Contest Now'} <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
