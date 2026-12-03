import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Code2, ArrowRight, Lock, Mail, User, Building, AlertCircle } from 'lucide-react';

export default function OrganizerLogin({ defaultMode = 'signin' }) {
  const [searchParams] = useSearchParams();
  const initialMode =
    searchParams.get('mode') === 'signup' || defaultMode === 'signup' ? 'signup' : 'signin';

  const [mode, setMode] = useState(initialMode);
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({
    full_name: '',
    email: '',
    organization: '',
    password: '',
    confirm_password: '',
    bio: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { loginOrganizer, registerOrganizer } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    if (paramMode === 'signup' || paramMode === 'signin') {
      setMode(paramMode);
    } else {
      setMode(defaultMode);
    }
    setErrorMsg('');
  }, [defaultMode, searchParams]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      await loginOrganizer(loginData);
      navigate('/organizer/dashboard');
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
      await registerOrganizer(registerData);
      navigate('/organizer/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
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
            <Code2 className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Organizer Portal</h1>
          <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
            {mode === 'signin'
              ? 'Sign in to host, manage, and evaluate code competitions'
              : 'Create an organizer account to host your own code swap competitions'}
          </p>
        </div>

        {/* Sign In / Sign Up Mode Switcher */}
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

        {errorMsg && (
          <div className="mb-5 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {mode === 'signin' ? (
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
                  placeholder="organizer@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 transition-all mt-2"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In as Organizer'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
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
                  placeholder="Prof. Jane Doe"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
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
                  placeholder="jane@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                Organization / University (Optional)
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={registerData.organization}
                  onChange={(e) => setRegisterData({ ...registerData, organization: e.target.value })}
                  placeholder="Stanford ACM Student Chapter"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Confirm *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={registerData.confirm_password}
                    onChange={(e) => setRegisterData({ ...registerData, confirm_password: e.target.value })}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 transition-all mt-2"
            >
              {isSubmitting ? 'Creating Account...' : 'Sign Up & Become Organizer'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="mt-7 pt-5 border-t border-[#1f1f24] text-center">
          <p className="text-xs text-zinc-400">
            {mode === 'signin' ? "Don't have an organizer account? " : 'Already have an organizer account? '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="font-semibold text-[#facc15] hover:text-[#facc15]"
            >
              {mode === 'signin' ? 'Sign Up' : 'Sign In'}
            </button>
          </p>

          <div className="mt-4 flex justify-center gap-4 text-xs text-zinc-500">
            <Link to="/student/login" className="hover:text-zinc-400">Student Login</Link>
            <span>•</span>
            <Link to="/admin/login" className="hover:text-zinc-400">Admin Portal</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
