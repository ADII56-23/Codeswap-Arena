import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../services/api';
import Timer from '../../components/Timer';
import Loading from '../../components/Loading';
import TestCaseOutcomeBanner from '../../components/TestCaseOutcomeBanner';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import { formatRoundTitle } from '../../utils/roundLabel';
import {
  Repeat2,
  Bug,
  Award,
  Clock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Trophy,
  KeyRound,
  Terminal
} from 'lucide-react';

export default function StudentDashboard() {
  const { user, updatePreferredLanguage, joinContestAsStudent, isStudent } = useAuth();
  const [taskData, setTaskData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [switchingLang, setSwitchingLang] = useState(false);
  const [langError, setLangError] = useState('');
  const [quickCode, setQuickCode] = useState('');
  const [quickJoining, setQuickJoining] = useState(false);
  const [quickJoinError, setQuickJoinError] = useState('');

  const loadTask = async () => {
    try {
      const res = await studentApi.getMyTask();
      if (res.success && res.data) {
        setTaskData(res.data);
      }
    } catch (err) {
      console.error('Failed to load student task:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
  }, []);

  const contestEventId = user?.eventId || user?.event_id || taskData?.round?.event_id;
  useContestTimerSync(contestEventId, (evName, payload) => {
    if ((evName === 'timer_paused' || evName === 'timer_resumed') && payload) {
      setTaskData((prev) =>
        prev?.round && prev.round.id === payload.roundId
          ? {
              ...prev,
              round: {
                ...prev.round,
                server_remaining_seconds: payload.remainingSeconds ?? prev.round.server_remaining_seconds,
                timer_paused_at: evName === 'timer_paused' ? (payload.pausedAt || new Date().toISOString()) : null,
              },
            }
          : prev
      );
    }
    loadTask();
  }, Boolean(contestEventId));

  const handleLanguageChange = async (newLang) => {
    const target = String(newLang || '').toLowerCase();
    const current = String(taskData?.task?.language || user?.preferred_language || '').toLowerCase();
    if (!target || target === current || switchingLang) return;
    setSwitchingLang(true);
    setLangError('');
    try {
      const res = await studentApi.changeLanguage(target);
      if (res.success && res.data) {
        setTaskData(res.data);
        updatePreferredLanguage(target);
      }
    } catch (err) {
      setLangError(err.message || `No challenge available for ${target.toUpperCase()}.`);
    } finally {
      setSwitchingLang(false);
    }
  };

  const handleQuickJoin = async (e) => {
    e.preventDefault();
    if (!quickCode.trim() || !isStudent) return;
    setQuickJoining(true);
    setQuickJoinError('');
    try {
      await joinContestAsStudent({
        code: quickCode.trim(),
        preferred_language: user?.preferred_language || 'python',
      });
      setQuickCode('');
      setLoading(true);
      await loadTask();
    } catch (err) {
      setQuickJoinError(err.message || 'Could not join contest with that code/PIN.');
    } finally {
      setQuickJoining(false);
    }
  };

  if (loading) return <Loading message="Entering student arena..." />;

  const phase = taskData?.phase || 'idle';
  const round = taskData?.round;
  const existingSubmission = taskData?.existingSubmission;

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-5xl mx-auto space-y-6 sm:space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#121215] via-[#1a180d] to-[#0e0e11] text-white rounded-3xl p-6 sm:p-8 border border-[#222229] shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
            Participant Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.name || user?.display_name}!
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {user?.event_name ? (
              <>
                Contest: <span className="font-semibold text-white">{user.event_name}</span>
              </>
            ) : (
              <span>Student Account{user?.institution ? ` • ${user.institution}` : ''}</span>
            )}
            {(user?.preferred_language || taskData?.participantMeta?.preferred_language) && (
              <>
                {' '}• Language:{' '}
                <span className="font-mono uppercase font-bold text-[#fde047]">
                  {user?.preferred_language || taskData?.participantMeta?.preferred_language}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#0a0a0b] border border-[#27272e] text-center font-mono shrink-0">
          <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">
            {user?.participantCode || user?.participant_code ? 'Your Participant ID' : 'Contest Status'}
          </span>
          <span className="text-xl font-extrabold text-[#fde047] block">
            {user?.participantCode || user?.participant_code || 'No Contest'}
          </span>
        </div>
      </div>

      {/* Active Phase Card */}
      <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1f1f24] pb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 block mb-1">
              Active Competition Stage
            </span>
            <h2 className="text-xl font-bold text-white">
              {round ? formatRoundTitle(round) : 'Contest Preparation'}
            </h2>
          </div>

          {round && (
            <Timer
              initialSeconds={round.server_remaining_seconds || 0}
              isPaused={Boolean(round.timer_paused_at)}
              status={round.status}
            />
          )}
        </div>

        {/* Phase Conditions */}
        {phase === 'no_contest' && (
          <div className="p-6 rounded-2xl bg-[#141418] border border-[#27272e] space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[#facc15] font-bold text-base">
                <KeyRound className="w-5 h-5 text-[#facc15]" /> Ready to Compete
              </div>
              <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
                {taskData?.message || 'Enter a Contest Code or PIN from your organizer to enter a live coding arena, browse open contests, or practice in the Code Playground.'}
              </p>
            </div>

            {isStudent && (
              <form onSubmit={handleQuickJoin} className="flex flex-col sm:flex-row gap-2.5 max-w-lg">
                <input
                  type="text"
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                  placeholder="Enter Contest Code / PIN (e.g. BUG2026)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white font-mono uppercase text-xs focus:outline-none focus:border-[#facc15]"
                />
                <button
                  type="submit"
                  disabled={quickJoining || !quickCode.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs flex items-center justify-center gap-1.5 shrink-0"
                >
                  {quickJoining ? 'Joining...' : 'Join Contest'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
            {quickJoinError && <p className="text-xs text-rose-400 font-semibold">{quickJoinError}</p>}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/student/contests"
                className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trophy className="w-3.5 h-3.5 text-[#facc15]" /> Browse Contests
              </Link>
              <Link
                to="/student/playground"
                className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Terminal className="w-3.5 h-3.5 text-[#facc15]" /> Open Code Playground
              </Link>
            </div>
          </div>
        )}

        {(phase === 'preparation' || phase === 'unassigned') && (
          <div className="p-6 rounded-2xl bg-[#141418] border border-[#27272e] flex flex-col gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#facc15] font-bold text-base">
                <Clock className="w-5 h-5 text-[#facc15]" />{' '}
                {phase === 'preparation'
                  ? 'Stage 0: Contest Preparation'
                  : 'Awaiting Organizer Challenge Assignment'}
              </div>
              <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
                {taskData?.message ||
                  'Your organizer is preparing the round. This dashboard updates automatically as soon as your challenge is assigned and the stage begins.'}
              </p>
              {phase === 'preparation' && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold mt-2 px-2.5 py-1 rounded-lg border bg-[#121215] border-[#27272e] text-zinc-300">
                  {taskData?.hasAssignment ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Challenge Assigned (will unlock when round starts)
                    </>
                  ) : (
                    <span>No challenge assigned to your team yet</span>
                  )}
                </div>
              )}
              {phase === 'preparation' && !taskData?.isLocked && (taskData?.allowed_languages?.length > 0 || taskData?.available_languages?.length > 0) && (
                <div className="pt-2 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mr-1">
                      Preferred Language:
                    </span>
                    {(taskData.allowed_languages || taskData.available_languages).map((lang) => {
                      const norm = String(lang).toLowerCase();
                      const isSelected = String(user?.preferred_language || taskData?.participantMeta?.preferred_language || '').toLowerCase() === norm;
                      return (
                        <button
                          key={norm}
                          type="button"
                          disabled={switchingLang}
                          onClick={() => handleLanguageChange(norm)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase font-bold border transition-all ${
                            isSelected
                              ? 'bg-[#facc15] border-[#facc15] text-black font-bold shadow-sm'
                              : 'bg-[#121215] border-[#27272e] text-zinc-300 hover:border-[#facc15]/50'
                          }`}
                        >
                          {norm}
                        </button>
                      );
                    })}
                  </div>
                  {langError && <p className="text-[11px] text-rose-400 font-semibold">{langError}</p>}
                </div>
              )}
            </div>
          </div>
        )}

        {phase === 'bug_introduction' && (
          <div className="p-6 rounded-2xl bg-[#1c1a0e]/80 border border-[#facc15]/25 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#facc15] font-bold text-base">
                <Bug className="w-5 h-5 text-[#facc15]" /> Stage 1: Intentional Bug Introduction
              </div>
              <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
                You have been assigned a working code challenge. Inspect the algorithm, test it, introduce clever non-trivial bugs, and submit your modified program before the countdown expires.
              </p>
              {existingSubmission && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mt-2 bg-emerald-500/15 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> You have already submitted modified code for this round.
                </div>
              )}
              {!existingSubmission && !taskData?.task?.is_locked && (taskData?.allowed_languages?.length > 0 || taskData?.available_languages?.length > 0) && (
                <div className="pt-2 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mr-1">
                      Language:
                    </span>
                    {(taskData.allowed_languages || taskData.available_languages).map((lang) => {
                      const norm = String(lang).toLowerCase();
                      const isSelected = String(taskData?.task?.language || user?.preferred_language || '').toLowerCase() === norm;
                      const hasQuestion = !taskData.available_languages || taskData.available_languages.includes(norm);
                      return (
                        <button
                          key={norm}
                          type="button"
                          disabled={!hasQuestion || switchingLang}
                          onClick={() => handleLanguageChange(norm)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase font-bold border transition-all ${
                            isSelected
                              ? 'bg-[#facc15] border-[#facc15] text-black font-bold shadow-sm'
                              : hasQuestion
                              ? 'bg-[#121215] border-[#27272e] text-zinc-300 hover:border-[#facc15]/50'
                              : 'bg-[#18181c] border-[#27272e] text-zinc-500 cursor-not-allowed'
                          }`}
                          title={hasQuestion ? `Load question in ${norm.toUpperCase()}` : `No question set for ${norm.toUpperCase()}`}
                        >
                          {norm}
                        </button>
                      );
                    })}
                  </div>
                  {taskData?.task?.title && (
                    <p className="text-[11px] text-[#fde047] font-medium">
                      Assigned Question: <strong>{taskData.task.title}</strong> ({String(taskData.task.language || '').toUpperCase()})
                    </p>
                  )}
                  {langError && <p className="text-[11px] text-rose-400 font-semibold">{langError}</p>}
                </div>
              )}
            </div>

            <Link
              to="/student/bug-intro"
              className="px-6 py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 shrink-0 transition-all"
            >
              {existingSubmission ? 'Inspect Submitted Code' : 'Enter Bug Workspace'} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {phase === 'waiting_for_swaps' && (
          <div className="p-6 rounded-2xl bg-[#1c1a0e] border border-[#facc15]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#fde047] font-bold text-base">
                <Repeat2 className="w-5 h-5 text-amber-600 animate-spin" /> Stage 2: Anonymous Code Swap in Progress
              </div>
              <p className="text-xs text-[#facc15]/90 mt-1 max-w-xl">
                The Bug Introduction stage has closed. Your contest organizer is currently generating and publishing anonymous code swaps. The page will notify you as soon as the Debugging stage begins!
              </p>
            </div>
          </div>
        )}

        {phase === 'unassigned_swap' && (
          <div className="p-6 rounded-2xl bg-[#141418] border border-[#27272e] flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[#facc15] font-bold text-base">
              <Repeat2 className="w-5 h-5 text-[#facc15]" /> Stage 3: Awaiting Swap Assignment
            </div>
            <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
              {taskData?.message || 'No code swap has been assigned to your team yet for this round. Please wait for the organizer or check back shortly.'}
            </p>
          </div>
        )}

        {phase === 'debugging' && (
          <div className="space-y-4">
            <div className="p-6 rounded-2xl bg-emerald-950/30 border border-emerald-500/25 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-emerald-200 font-bold text-base">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" /> Stage 3: Peer Code Debugging
                </div>
                <p className="text-xs text-emerald-300 max-w-xl leading-relaxed">
                  You have received an anonymous buggy code submission from a fellow competitor. Open the Debugging IDE to inspect, fix, and submit your solution!
                </p>
                {taskData?.task && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-mono text-[11px] font-bold uppercase">
                      {taskData.task.language}
                    </span>
                    <span className="text-xs font-bold text-white">{taskData.task.title}</span>
                    {taskData.task.inserted_errors_count > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30 text-[11px] font-bold">
                        {taskData.task.inserted_errors_count} Inserted Change(s)
                      </span>
                    )}
                  </div>
                )}
                {existingSubmission && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mt-1 bg-[#121215] px-2.5 py-1 rounded-lg border border-emerald-500/30">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Debugging solution submitted!
                  </div>
                )}
              </div>

              <Link
                to="/student/debug"
                className="px-6 py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 shrink-0 transition-all"
              >
                {existingSubmission ? 'Inspect Debug Solution' : 'Open Swapped Code in Debugging IDE'} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {existingSubmission && existingSubmission.total_test_cases !== undefined && existingSubmission.total_test_cases !== null && (
              <TestCaseOutcomeBanner
                testCasesPassed={existingSubmission.test_cases_passed}
                totalTestCases={existingSubmission.total_test_cases}
                timeTakenSeconds={existingSubmission.time_taken_seconds}
              />
            )}
          </div>
        )}

        {(phase === 'evaluation' || phase === 'results' || phase === 'completed' || phase === 'eliminated' || phase === 'idle') && (
          <div className="space-y-4">
            {existingSubmission && existingSubmission.total_test_cases !== undefined && existingSubmission.total_test_cases !== null && (
              <TestCaseOutcomeBanner
                testCasesPassed={existingSubmission.test_cases_passed}
                totalTestCases={existingSubmission.total_test_cases}
                timeTakenSeconds={existingSubmission.time_taken_seconds}
              />
            )}

            <div className="p-6 rounded-2xl bg-[#141418] border border-[#27272e] flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-white font-bold text-base">
                  <Trophy className="w-5 h-5 text-[#facc15]" />{' '}
                  {phase === 'eliminated' ? 'Tournament Round Concluded' : 'Stage 4: Debugging Completed'}
                </div>
                <p className="text-xs text-zinc-300 mt-1 max-w-xl">
                  {phase === 'eliminated'
                    ? taskData?.message
                    : 'Your test case pass results are shown above. Check the leaderboard standings for organizer announcements.'}
                </p>
              </div>

              <Link
                to="/student/results"
                className="px-6 py-3 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center justify-center gap-2 shrink-0 transition-all"
              >
                View Standings <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
