import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Shield, ArrowRight, Lock, User, AlertCircle } from 'lucide-react';

export default function AdminLogin() {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { loginAdmin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      await loginAdmin({ username_or_email: usernameOrEmail, password });
      navigate('/admin/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid administrator credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-14 overflow-hidden bg-[#0a0a0b]">
      <div className="absolute inset-0 bg-dot-matrix opacity-55 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[#facc15]/[0.07] blur-[120px] pointer-events-none" />
      <div className="relative z-10 w-full max-w-md bg-[#111114]/95 backdrop-blur-xl rounded-3xl border border-[#27272e] shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-8 sm:p-10 text-white">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-[#facc15] text-black mx-auto flex items-center justify-center shadow-lg shadow-[#facc15]/25 mb-4">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Platform Administration</h1>
          <p className="text-xs text-zinc-400 mt-1">Superuser security portal for platform governance</p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
              Admin Username or Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                placeholder="admin or admin@codeswaparena.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">
              Master Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15] focus:ring-1 focus:ring-[#facc15]/30 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-sm shadow-lg shadow-[#facc15]/20 flex items-center justify-center gap-2 transition-all mt-2"
          >
            {isSubmitting ? 'Authenticating...' : 'Authorize Admin Session'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
