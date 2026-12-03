import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { publicApi } from '../../services/api';
import {
  KeyRound,
  ArrowRight,
  UserCheck,
  ShieldCheck,
  AlertCircle,
  Code2,
  CheckCircle2,
  Users
} from 'lucide-react';

export default function StudentLogin() {
  const [searchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || searchParams.get('pin') || '';
  const eventIdParam = searchParams.get('event_id');

  // Direct entry mode (default): Contest Code + Name + Language
  const [entryMode, setEntryMode] = useState(
    searchParams.get('legacy') === '1' ? 'legacy' : 'direct'
  );

  // Direct entry state
  const [contestCode, setContestCode] = useState(initialCode);
  const [verifiedContest, setVerifiedContest] = useState(null);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('python');

  // Legacy credential login state
  const [pin, setPin] = useState(searchParams.get('pin') || '');
  const [participantCode, setParticipantCode] = useState(searchParams.get('participant_code') || '');
  const [accessCode, setAccessCode] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { directEnterParticipant, loginParticipant } = useAuth();
  const navigate = useNavigate();

  // Verify contest code whenever pre-filled or user clicks verify
  const checkContestCode = async (codeToCheck) => {
    const clean = (codeToCheck || contestCode).trim();
    if (!clean) {
      setVerifiedContest(null);
      return;
    }
    setVerifyingCode(true);
    setErrorMsg('');
    try {
      const res = await publicApi.verifyCode(clean);
      if (res.success && res.data?.contest) {
        const c = res.data.contest;
        setVerifiedContest(c);
        if (Array.isArray(c.allowed_languages) && c.allowed_languages.length > 0) {
          setPreferredLanguage(c.allowed_languages[0]);
        }
      }
    } catch (err) {
      setVerifiedContest(null);
      setErrorMsg(err.message || 'Contest code not found.');
    } finally {
      setVerifyingCode(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      checkContestCode(initialCode);
    } else if (eventIdParam) {
      publicApi
        .getContest(eventIdParam)
        .then((res) => {
          if (res.success && res.data?.contest) {
            const c = res.data.contest;
            setVerifiedContest(c);
            if (c.contest_code) setContestCode(c.contest_code);
            if (Array.isArray(c.allowed_languages) && c.allowed_languages.length > 0) {
              setPreferredLanguage(c.allowed_languages[0]);
            }
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleDirectSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      await directEnterParticipant({
        code: contestCode.trim(),
        event_id: eventIdParam || undefined,
        display_name: displayName.trim(),
        preferred_language: preferredLanguage,
      });
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to enter contest.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLegacySubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      await loginParticipant({
        pin: pin.trim(),
        event_id: eventIdParam || undefined,
        participant_code: participantCode.trim(),
        access_code: accessCode.trim(),
      });
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid Participant ID or Access Code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const availableLanguages = verifiedContest?.allowed_languages?.length
    ? verifiedContest.allowed_languages
    : ['python', 'javascript', 'cpp', 'java', 'c'];

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-14 overflow-hidden bg-[#0a0a0b]">
      <div className="absolute inset-0 bg-dot-matrix opacity-55 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[#facc15]/[0.07] blur-[120px] pointer-events-none" />
      <div className="relative z-10 w-full max-w-md bg-[#111114]/95 backdrop-blur-xl rounded-3xl border border-[#27272e] shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-8 sm:p-10">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#facc15] text-black font-bold mx-auto flex items-center justify-center shadow-lg shadow-[#facc15]/15 mb-4">
            <Users className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {entryMode === 'direct' ? 'Enter Contest Arena' : 'Issued Credential Login'}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            {entryMode === 'direct'
              ? 'Enter the contest code, write your name or team name, pick your language, and start competing!'
              : 'Sign in with an organizer-issued Participant ID and Access Code'}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {entryMode === 'direct' ? (
          <form onSubmit={handleDirectSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Contest Code / PIN *
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={contestCode}
                    onChange={(e) => {
                      setContestCode(e.target.value.toUpperCase());
                      if (verifiedContest) setVerifiedContest(null);
                    }}
                    onBlur={() => {
                      if (contestCode.trim().length >= 4 && !verifiedContest) {
                        checkContestCode(contestCode);
                      }
                    }}
                    placeholder="e.g. BUG2026 or 889900"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm font-mono focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => checkContestCode(contestCode)}
                  disabled={verifyingCode || !contestCode.trim()}
                  className="px-3.5 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-bold shrink-0"
                >
                  {verifyingCode ? '...' : 'Check'}
                </button>
              </div>
              {verifiedContest && (
                <div className="mt-2 p-2.5 rounded-xl bg-emerald-950/35 border border-emerald-500/25 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="font-bold block truncate">{verifiedContest.name}</span>
                    <span className="text-[11px] text-emerald-400">
                      {verifiedContest.total_rounds || 4} Rounds • Max {verifiedContest.max_errors_per_submission || 6} errors
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Your Name / Team Name *
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Team Alpha or Alex Morgan"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Programming Language *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableLanguages.map((lang) => (
                  <button
                    type="button"
                    key={lang}
                    onClick={() => setPreferredLanguage(lang)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-mono uppercase font-bold border transition-all flex items-center gap-1.5 ${
                      preferredLanguage === lang
                        ? 'bg-[#facc15] border-[#facc15] text-black font-bold shadow-sm'
                        : 'bg-[#121215] border-[#27272e] text-zinc-400 hover:bg-[#0e0e11]'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !displayName.trim() || (!contestCode.trim() && !eventIdParam)}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 transition-all mt-2"
            >
              {isSubmitting ? 'Entering Arena...' : 'Enter Contest Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleLegacySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Contest PIN (If Private Contest)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="6-digit PIN (e.g. 889900)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#27272e] text-sm font-mono focus:outline-none focus:border-[#facc15] transition-colors uppercase"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Participant ID *
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={participantCode}
                  onChange={(e) => setParticipantCode(e.target.value)}
                  placeholder="PART001"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#27272e] text-sm font-mono focus:outline-none focus:border-[#facc15] transition-colors uppercase"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Access Code *
              </label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm font-mono focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 transition-all mt-2"
            >
              {isSubmitting ? 'Verifying Credentials...' : 'Enter Contest Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-[#1f1f24] text-center space-y-2">
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setEntryMode(entryMode === 'direct' ? 'legacy' : 'direct');
            }}
            className="text-xs font-semibold text-zinc-400 hover:text-[#facc15] transition-colors"
          >
            {entryMode === 'direct'
              ? 'Have an organizer-issued Participant ID & Access Code?'
              : '← Back to Direct Contest Code & Name Entry'}
          </button>

          <p className="text-xs text-zinc-400">
            Browse public competitions:{' '}
            <Link to="/contests" className="font-semibold text-[#facc15] hover:text-[#facc15]">
              Contest Discovery
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
