import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { eventApi } from '../../services/api';
import {
  Trophy,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Globe,
  Calendar,
  Layers,
  Settings,
  Sparkles,
  KeyRound,
  AlertCircle
} from 'lucide-react';

const ALL_LANGUAGES = ['python', 'javascript', 'cpp', 'java', 'c'];

export default function CreateContest() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    banner_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80',
    visibility: 'public',
    allowed_languages: ['python', 'javascript'],
    max_participants: 50,
    start_time: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    end_time: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    total_rounds: 4,
    max_errors_per_submission: 6,
    rules: '1. Participants must keep core function signatures intact.\n2. Introduce non-trivial bugs.\n3. Automated tests will evaluate fixes after swap.',
    scoring_hidden_tests: 60,
    scoring_shown_tests: 40,
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdContest, setCreatedContest] = useState(null);

  const navigate = useNavigate();

  const handleLangToggle = (lang) => {
    const current = formData.allowed_languages;
    if (current.includes(lang)) {
      if (current.length === 1) return; // at least 1 language
      setFormData({ ...formData, allowed_languages: current.filter((l) => l !== lang) });
    } else {
      setFormData({ ...formData, allowed_languages: [...current, lang] });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        banner_url: formData.banner_url || null,
        visibility: formData.visibility,
        allowed_languages: formData.allowed_languages,
        max_participants: parseInt(formData.max_participants, 10),
        max_errors_per_submission: parseInt(formData.max_errors_per_submission, 10) || 6,
        start_time: new Date(formData.start_time).toISOString(),
        end_time: new Date(formData.end_time).toISOString(),
        total_rounds: parseInt(formData.total_rounds, 10),
        rules: formData.rules,
        scoring_config: {
          hidden_tests: parseInt(formData.scoring_hidden_tests, 10) || 60,
          shown_tests: parseInt(formData.scoring_shown_tests, 10) || 40,
        },
      };

      const res = await eventApi.createEvent(payload);
      if (res.success && res.data) {
        setCreatedContest(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create contest.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Create New Competition</h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Set up a multi-round peer-to-peer code swapping tournament in 4 simple steps
        </p>
      </div>

      {/* Stepper Progress */}
      {!createdContest && (
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {[
            { num: 1, title: 'Basics & Info' },
            { num: 2, title: 'Access & Languages' },
            { num: 3, title: 'Dates & Capacity' },
            { num: 4, title: 'Rules & Scoring' },
          ].map((s) => (
            <div
              key={s.num}
              onClick={() => s.num < step && setStep(s.num)}
              className={`p-3 rounded-2xl border transition-all text-center cursor-pointer ${
                step === s.num
                  ? 'bg-[#facc15]/10/80 border-indigo-300 text-[#facc15] shadow-sm'
                  : step > s.num
                  ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-400'
                  : 'bg-[#121215] border-[#27272e] text-zinc-500'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider block">Step {s.num}</span>
              <span className="text-xs font-semibold truncate block mt-0.5">{s.title}</span>
            </div>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success View */}
      {createdContest ? (
        <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-6 animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-white">Contest Successfully Created!</h2>
            <p className="text-xs text-zinc-400 mt-1">{createdContest.name} is ready for participant onboarding.</p>
          </div>

          {(createdContest.pin || createdContest.contest_code) && (
            <div className="p-5 rounded-2xl bg-[#121215] text-white border border-[#27272e] font-mono text-center space-y-2 border border-[#222229]">
              <span className="text-xs text-zinc-500 block uppercase tracking-wider">
                {createdContest.pin ? 'Private Contest PIN / Entry Code:' : 'Shareable Contest Entry Code:'}
              </span>
              <span className="text-3xl font-extrabold text-amber-400 tracking-[0.2em]">
                {createdContest.pin || createdContest.contest_code}
              </span>
              <p className="text-[11px] text-zinc-500 mt-1 font-sans">
                Share this code with students — they simply enter it along with their name and chosen language to join!
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              onClick={() => navigate(`/organizer/contests/${createdContest.id}`)}
              className="py-3 px-6 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2"
            >
              Open Contest Overview & Controls <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              to="/organizer/dashboard"
              className="py-3 px-6 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] font-semibold text-xs"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        /* Multi-Step Form */
        <form onSubmit={handleSubmit} className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-sm p-6 sm:p-8 space-y-6">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <h2 className="text-base font-bold text-white border-b border-[#1f1f24] pb-3">
                Step 1: General Contest Information
              </h2>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Contest Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Inter-College Bug Swap Showdown 2026"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Description *
                </label>
                <textarea
                  rows={4}
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Explain the format, target audience, and exciting details about this debugging battle..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Banner Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={formData.banner_url}
                  onChange={(e) => setFormData({ ...formData, banner_url: e.target.value })}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <div className="flex justify-end pt-4 border-t border-[#1f1f24]">
                <button
                  type="button"
                  disabled={!formData.name || !formData.description}
                  onClick={() => setStep(2)}
                  className="px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-2"
                >
                  Next: Access & Languages <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <h2 className="text-base font-bold text-white border-b border-[#1f1f24] pb-3">
                Step 2: Visibility & Allowed Languages
              </h2>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Contest Visibility *
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <div
                    onClick={() => setFormData({ ...formData, visibility: 'public' })}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      formData.visibility === 'public'
                        ? 'border-indigo-600 bg-[#facc15]/10/50'
                        : 'border-[#27272e] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-1">
                      <Globe className="w-4 h-4 text-[#facc15]" /> Public Contest
                    </div>
                    <p className="text-xs text-zinc-400">
                      Discoverable on the public contest page. Any student can join up to capacity.
                    </p>
                  </div>

                  <div
                    onClick={() => setFormData({ ...formData, visibility: 'private' })}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      formData.visibility === 'private'
                        ? 'border-indigo-600 bg-[#facc15]/10/50'
                        : 'border-[#27272e] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-1">
                      <Lock className="w-4 h-4 text-amber-500" /> Private Contest (PIN Required)
                    </div>
                    <p className="text-xs text-zinc-400">
                      Hidden from public listings. Requires a unique 6-digit access PIN generated upon creation.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Allowed Programming Languages *
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_LANGUAGES.map((lang) => {
                    const selected = formData.allowed_languages.includes(lang);
                    return (
                      <button
                        type="button"
                        key={lang}
                        onClick={() => handleLangToggle(lang)}
                        className={`px-4 py-2 rounded-xl text-xs font-mono uppercase font-bold border transition-all ${
                          selected
                            ? 'bg-[#facc15] border-[#facc15] text-black font-bold shadow-sm'
                            : 'bg-[#121215] border-[#27272e] text-zinc-400 hover:bg-[#0e0e11]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">Select all languages available for challenges in this contest.</p>
              </div>

              <div className="flex justify-between pt-4 border-t border-[#1f1f24]">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] font-semibold text-xs flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-2"
                >
                  Next: Schedule & Capacity <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <h2 className="text-base font-bold text-white border-b border-[#1f1f24] pb-3">
                Step 3: Schedule, Rounds & Capacity
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Start Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    End Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Max Teams / Students *
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={500}
                    required
                    value={formData.max_participants}
                    onChange={(e) => setFormData({ ...formData, max_participants: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Number of Rounds *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    required
                    value={formData.total_rounds}
                    onChange={(e) => setFormData({ ...formData, total_rounds: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Max Errors / Submission *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={formData.max_errors_per_submission}
                    onChange={(e) => setFormData({ ...formData, max_errors_per_submission: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#1c1a0e]/80 border border-[#facc15]/25 text-xs text-zinc-200">
                <span className="font-bold block mb-1">Automatic Decreasing Round Timers:</span>
                <span>Rounds are automatically created with decreasing durations (e.g., R1: 15m/25m → R2: 12m/20m → R3: 10m/15m → R4: 8m/10m), adjustable anytime before start.</span>
              </div>

              <div className="flex justify-between pt-4 border-t border-[#1f1f24]">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] font-semibold text-xs flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-2"
                >
                  Next: Rules & Scoring <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <h2 className="text-base font-bold text-white border-b border-[#1f1f24] pb-3">
                Step 4: Rules & Scoring Configuration
              </h2>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Default Contest Rules
                </label>
                <textarea
                  rows={4}
                  value={formData.rules}
                  onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
                  placeholder="Contest rules displayed to participants..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15] font-sans"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
                  Automated Scoring Allocation (Total = 100 Marks)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#0e0e11] border border-[#27272e]">
                    <span className="text-[11px] text-zinc-300 font-semibold block mb-1">
                      Hidden Test Cases (pts)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formData.scoring_hidden_tests}
                      onChange={(e) => setFormData({ ...formData, scoring_hidden_tests: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0a0a0b] border border-[#27272e] text-white text-sm font-bold font-mono focus:outline-none focus:border-[#facc15]"
                    />
                    <span className="text-[10px] text-zinc-500 block mt-1.5">
                      Points divided automatically by number of hidden test cases.
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0e0e11] border border-[#27272e]">
                    <span className="text-[11px] text-zinc-300 font-semibold block mb-1">
                      Shown Outputs / Public Tests (pts)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formData.scoring_shown_tests}
                      onChange={(e) => setFormData({ ...formData, scoring_shown_tests: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0a0a0b] border border-[#27272e] text-white text-sm font-bold font-mono focus:outline-none focus:border-[#facc15]"
                    />
                    <span className="text-[10px] text-zinc-500 block mt-1.5">
                      Awarded automatically for solving shown outputs cleanly.
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#facc15]/90 mt-2">
                  Rounds are automatically evaluated &amp; ranked after swap by number of errors fixed, hidden test cases ({formData.scoring_hidden_tests || 0} pts), and shown outputs ({formData.scoring_shown_tests || 0} pts).
                </p>
              </div>

              <div className="flex justify-between pt-4 border-t border-[#1f1f24]">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] font-semibold text-xs flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-8 py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-sm shadow-lg shadow-[#facc15]/20 flex items-center gap-2 transition-all"
                >
                  {isSubmitting ? 'Creating Competition...' : 'Create Competition'}
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
