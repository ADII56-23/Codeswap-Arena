import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap,
  ArrowRight,
  Lock,
  Mail,
  User,
  Building,
  AlertCircle,
  Code2,
  KeyRound,
  ShieldCheck
} from 'lucide-react';

const LANGUAGES = ['python', 'javascript', 'cpp', 'java', 'c'];

export default function StudentLogin({ defaultMode = 'signin' }) {
  const [searchParams] = useSearchParams();
  const initialMode =
    searchParams.get('mode') === 'signup' || defaultMode === 'signup' ? 'signup' : 'signin';
  const pendingCode = searchParams.get('code') || searchParams.get('pin') || '';
  const pendingEventId = searchParams.get('event_id') || '';

  const [mode, setMode] = useState(
    searchParams.get('legacy') === '1' ? 'legacy' : initialMode
  );
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({
    full_name: '',
    email: '',
    institution: '',
    preferred_language: 'python',
    password: '',
    confirm_password: '',
  });
  const [legacyData, setLegacyData] = useState({
    pin: searchParams.get('pin') || '',
    participant_code: searchParams.get('participant_code') || '',
    access_code: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { loginStudent, registerStudent, joinContestAsStudent, loginParticipant } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (searchParams.get('legacy') === '1') {
      setMode('legacy');
    } else {
      const paramMode = searchParams.get('mode');
      setMode(paramMode === 'signup' || defaultMode === 'signup' ? 'signup' : 'signin');
    }
    setErrorMsg('');
  }, [defaultMode, searchParams]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  const finishAuthAndRedirect = async (preferredLanguage) => {
    if (pendingCode || pendingEventId) {
      try {
        await joinContestAsStudent({
          code: pendingCode || undefined,
          event_id: pendingEventId || undefined,
          preferred_language: preferredLanguage,
        });
        navigate('/student/dashboard');
        return;
      } catch (_) {
        navigate('/student/contests');
        return;
      }
    }
    navigate('/student/dashboard');
  };

  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const user = await loginStudent(loginData);
      await finishAuthAndRedirect(user?.preferred_language);
    } catch (err) {
      setErrorMsg(err.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (registerData.password !== registerData.confirm_password) {
      return setErrorMsg('Passwords do not match.');
    }

    setIsSubmitting(true);
    try {
      const user = await registerStudent(registerData);
      await finishAuthAndRedirect(user?.preferred_language);
    } catch (err) {
      setErrorMsg(err.message || 'Student registration failed.');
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
        pin: legacyData.pin.trim(),
        event_id: pendingEventId || undefined,
        participant_code: legacyData.participant_code.trim(),
        access_code: legacyData.access_code.trim(),
      });
      navigate('/student/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid Participant ID or Access Code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-14 overflow-hidden bg-[#0a0a0b]">
      <div className="absolute inset-0 bg-dot-matrix opacity-55 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[#facc15]/[0.07] blur-[120px] pointer-events-none" />
      <div className="relative z-10 w-full max-w-md bg-[#111114]/95 backdrop-blur-xl rounded-3xl border border-[#27272e] shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-8 sm:p-10">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-[#facc15] text-black font-bold mx-auto flex items-center justify-center shadow-lg shadow-[#facc15]/25 mb-4">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Student Portal</h1>
          <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
            {mode === 'signin'
              ? 'Sign in to access your contests, code playground, history, and standings'
              : mode === 'signup'
              ? 'Create your student account to join competitions and track your progress'
              : 'Sign in using an organizer-issued Participant ID and Access Code'}
          </p>
        </div>

        {/* Sign In / Sign Up Mode Switcher */}
        {mode !== 'legacy' && (
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#0a0a0b] border border-[#1f1f24] mb-6">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'signin'
                  ? 'bg-[#facc15] text-black shadow-sm shadow-[#facc15]/20'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-[#facc15] text-black shadow-sm shadow-[#facc15]/20'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {(pendingCode || pendingEventId) && mode !== 'legacy' && (
          <div className="mb-5 p-3 rounded-xl bg-[#1c1a0e] border border-[#facc15]/30 text-[#fde047] text-xs flex items-center justify-between gap-2">
            <span>
              Contest {pendingCode ? `code ${pendingCode}` : 'invite'} detected — sign in to join under your account.
            </span>
            <Link
              to={`/join-pin${pendingCode ? `?code=${encodeURIComponent(pendingCode)}` : ''}`}
              className="underline font-bold shrink-0 text-white hover:text-[#facc15]"
            >
              Quick PIN
            </Link>
          </div>
        )}

        {errorMsg && (
          <div className="mb-5 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {mode === 'signin' && (
          <form onSubmit={handleSignInSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={loginData.email}
                  onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                  placeholder="student@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={loginData.password}
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-sm shadow-lg shadow-[#facc15]/20 flex items-center justify-center gap-2 transition-all mt-2"
            >
              {isSubmitting ? 'Signing In...' : 'Sign In to Student Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignUpSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={registerData.full_name}
                  onChange={(e) => setRegisterData({ ...registerData, full_name: e.target.value })}
                  placeholder="Alex Morgan"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={registerData.email}
                  onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                  placeholder="alex@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                College / Institution
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={registerData.institution}
                  onChange={(e) => setRegisterData({ ...registerData, institution: e.target.value })}
                  placeholder="Metro State University"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Default Programming Language
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGES.map((lang) => (
                  <button
                    type="button"
                    key={lang}
                    onClick={() => setRegisterData({ ...registerData, preferred_language: lang })}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-mono uppercase font-bold border transition-all flex items-center gap-1 ${
                      registerData.preferred_language === lang
                        ? 'bg-[#facc15] border-[#facc15] text-black shadow-sm'
                        : 'bg-[#0a0a0b] border-[#27272e] text-zinc-400 hover:border-[#facc15]/50'
                    }`}
                  >
                    <Code2 className="w-3 h-3" />
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    placeholder="••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Confirm *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={registerData.confirm_password}
                    onChange={(e) => setRegisterData({ ...registerData, confirm_password: e.target.value })}
                    placeholder="••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-sm shadow-lg shadow-[#facc15]/20 flex items-center justify-center gap-2 transition-all mt-2"
            >
              {isSubmitting ? 'Creating Account...' : 'Create Student Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {mode === 'legacy' && (
          <form onSubmit={handleLegacySubmit} className="space-y-4">
            {!pendingEventId && (
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Contest PIN *
                </label>
                <input
                  type="text"
                  required
                  value={legacyData.pin}
                  onChange={(e) => setLegacyData({ ...legacyData, pin: e.target.value })}
                  placeholder="889900"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white font-mono text-sm focus:outline-none focus:border-[#facc15]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Participant ID *
              </label>
              <input
                type="text"
                required
                value={legacyData.participant_code}
                onChange={(e) => setLegacyData({ ...legacyData, participant_code: e.target.value.toUpperCase() })}
                placeholder="TEAM001"
                className="w-full px-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white font-mono uppercase text-sm focus:outline-none focus:border-[#facc15]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Access Code *
              </label>
              <input
                type="password"
                required
                value={legacyData.access_code}
                onChange={(e) => setLegacyData({ ...legacyData, access_code: e.target.value })}
                placeholder="Secret code from organizer"
                className="w-full px-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white font-mono text-sm focus:outline-none focus:border-[#facc15]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-sm shadow-lg shadow-[#facc15]/20 flex items-center justify-center gap-2 transition-all"
            >
              {isSubmitting ? 'Verifying...' : 'Sign In with Credentials'}
              <ShieldCheck className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full py-2 text-xs text-zinc-400 hover:text-[#facc15] transition-colors"
            >
              Back to Student Sign In / Sign Up
            </button>
          </form>
        )}

        {/* Quick Guest PIN & Secondary Links */}
        <div className="mt-6 pt-5 border-t border-[#1f1f24] space-y-2.5 text-center text-xs text-zinc-400">
          <div>
            Joining directly with a one-time Contest Code / PIN?{' '}
            <Link to="/join-pin" className="text-[#facc15] hover:text-[#fde047] font-semibold inline-flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5" /> Join with PIN
            </Link>
          </div>
          {mode !== 'legacy' && (
            <div>
              <button
                type="button"
                onClick={() => switchMode('legacy')}
                className="text-zinc-500 hover:text-zinc-300 underline"
              >
                Use organizer-issued Participant ID &amp; Access Code
              </button>
            </div>
          )}
          <div className="text-zinc-500 pt-1">
            Hosting a contest?{' '}
            <Link to="/login" className="text-zinc-300 hover:text-[#facc15] font-semibold">
              Organizer Portal →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
