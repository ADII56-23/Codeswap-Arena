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
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-10">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white mx-auto flex items-center justify-center shadow-lg shadow-indigo-600/30 mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Enter with Contest Code / PIN</h1>
          <p className="text-xs text-slate-500 mt-1">
            Enter your contest code, type your name or team name, choose a language, and start competing immediately
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 text-center">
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
                className="w-full text-center tracking-[0.2em] font-mono text-2xl font-extrabold py-3 rounded-2xl border-2 border-indigo-200 focus:outline-none focus:border-indigo-600 transition-colors uppercase bg-indigo-50/20 text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
          >
            {loading ? 'Checking Code...' : 'Verify Contest Code'}
            <KeyRound className="w-4 h-4" />
          </button>
        </form>

        {/* Verified Contest Direct Entry Form */}
        {verifiedContest && (
          <form onSubmit={handleEnterContest} className="mt-8 pt-6 border-t border-slate-100 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" /> Contest Found!
              </div>
              <h3 className="text-base font-bold text-slate-900">{verifiedContest.name}</h3>
              <p className="text-xs text-slate-600 line-clamp-2">{verifiedContest.description}</p>
              <p className="text-[11px] text-slate-500">
                Organized by {verifiedContest.organizer_name} • {verifiedContest.total_rounds || 4} Rounds
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Your Name / Team Name *
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Team Beta or Alex"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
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
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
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
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm shadow-md shadow-indigo-600/30 flex items-center justify-center gap-1.5 transition-all"
            >
              {isEntering ? 'Entering Contest...' : 'Enter Contest Now'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
