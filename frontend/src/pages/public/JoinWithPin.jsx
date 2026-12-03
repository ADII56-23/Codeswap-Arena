import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { publicApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { KeyRound, ArrowRight, CheckCircle2, AlertCircle, Lock, UserCheck, Code2 } from 'lucide-react';

export default function JoinWithPin() {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedContest, setVerifiedContest] = useState(null);
  const [loading, setLoading] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('python');
  const [isEntering, setIsEntering] = useState(false);

  const { directEnterParticipant } = useAuth();
  const navigate = useNavigate();

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!pin.trim()) return;

    setErrorMsg('');
    setLoading(true);

    try {
      const res = await publicApi.verifyCode(pin.trim());
      if (res.success && res.data?.contest) {
        const c = res.data.contest;
        setVerifiedContest(c);
        if (Array.isArray(c.allowed_languages) && c.allowed_languages.length > 0) {
          setPreferredLanguage(c.allowed_languages[0]);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Invalid contest code or PIN. Please check with your organizer.');
      setVerifiedContest(null);
    } finally {
      setLoading(false);
    }
  };

  const handleEnterContest = async (e) => {
    e.preventDefault();
    if (!verifiedContest || !displayName.trim()) return;
    setErrorMsg('');
    setIsEntering(true);

    try {
      await directEnterParticipant({
        code: pin.trim(),
        display_name: displayName.trim(),
        preferred_language: preferredLanguage,
      });
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to enter contest.');
    } finally {
      setIsEntering(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-14 overflow-hidden bg-[#0a0a0b]">
      <div className="absolute inset-0 bg-dot-matrix opacity-55 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[#facc15]/[0.07] blur-[120px] pointer-events-none" />
      <div className="relative z-10 w-full max-w-lg bg-[#111114]/95 backdrop-blur-xl rounded-3xl border border-[#27272e] shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-8 sm:p-10">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-[#facc15] text-black font-bold mx-auto flex items-center justify-center shadow-lg shadow-[#facc15]/15 mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Enter with Contest Code / PIN</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Enter your contest code, type your name or team name, choose a language, and start competing immediately
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2 text-center">
              Contest Code or PIN
            </label>
            <div className="relative max-w-xs mx-auto">
              <input
                type="text"
                required
                maxLength={12}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.toUpperCase());
                  setVerifiedContest(null);
                }}
                placeholder="889900"
                className="w-full text-center tracking-[0.2em] font-mono text-2xl font-extrabold py-3 rounded-2xl border-2 border-[#facc15]/30 focus:outline-none focus:border-[#facc15] transition-colors uppercase bg-[#1c1a0e]/50 text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="w-full py-3 rounded-xl bg-[#18181c] hover:bg-[#222229] disabled:opacity-50 text-white border border-[#2d2d36] font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
          >
            {loading ? 'Checking Code...' : 'Verify Contest Code'}
            <KeyRound className="w-4 h-4" />
          </button>
        </form>

        {/* Verified Contest Direct Entry Form */}
        {verifiedContest && (
          <form onSubmit={handleEnterContest} className="mt-8 pt-6 border-t border-[#1f1f24] space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="p-4 rounded-2xl bg-[#1c1a0e]/80 border border-[#facc15]/25 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Contest Found!
              </div>
              <h3 className="text-base font-bold text-white">{verifiedContest.name}</h3>
              <p className="text-xs text-zinc-400 line-clamp-2">{verifiedContest.description}</p>
              <p className="text-[11px] text-zinc-400">
                Organized by {verifiedContest.organizer_name} • {verifiedContest.total_rounds || 4} Rounds
              </p>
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
                  placeholder="e.g. Team Beta or Alex"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Choose Programming Language *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(verifiedContest.allowed_languages || ['python']).map((lang) => (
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
              disabled={isEntering || !displayName.trim()}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-1.5 transition-all"
            >
              {isEntering ? 'Entering Contest...' : 'Enter Contest Now'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
