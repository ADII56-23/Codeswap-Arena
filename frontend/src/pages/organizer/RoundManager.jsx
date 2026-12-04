import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { roundApi } from '../../services/api';
import Timer from '../../components/Timer';
import Loading from '../../components/Loading';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import { formatRoundTitle, pickCurrentRound } from '../../utils/roundLabel';
import {
  Layers,
  Play,
  Pause,
  Lock,
  CheckCircle2,
  Clock,
  ArrowRight,
  Repeat2,
  Award,
  Plus,
  AlertCircle,
  RotateCcw
} from 'lucide-react';

const ROUND_STEPS = [
  'preparation',
  'bug_introduction',
  'submission_locked',
  'swap_configuration',
  'debugging',
  'evaluation',
  'results',
  'completed',
];

export default function RoundManager() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRound, setSelectedRound] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [editBugMins, setEditBugMins] = useState(15);
  const [editDebugMins, setEditDebugMins] = useState(25);
  const [editMaxErrors, setEditMaxErrors] = useState(6);
  const manualSelectionRef = useRef(false);

  const fetchRounds = async () => {
    try {
      const res = await roundApi.getRounds(eventId);
      if (res.success && res.data) {
        const fetched = res.data.rounds || [];
        setRounds(fetched);
        if (fetched.length > 0 && !selectedRound) {
          setSelectedRound(pickCurrentRound(fetched));
        } else if (selectedRound) {
          const updated = fetched.find((r) => r.id === selectedRound.id);
          if (updated) {
            const nextActive = pickCurrentRound(fetched);
            if (
              updated.status === 'completed' &&
              !manualSelectionRef.current &&
              nextActive &&
              nextActive.id !== updated.id
            ) {
              setSelectedRound(nextActive);
            } else {
              setSelectedRound(updated);
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch rounds:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRounds();
  }, [eventId]);

  useContestTimerSync(eventId, (_evName, payload) => {
    if (payload && selectedRound && payload.roundId === selectedRound.id && payload.remainingSeconds !== undefined) {
      setSelectedRound((prev) =>
        prev
          ? {
              ...prev,
              server_remaining_seconds: payload.remainingSeconds,
              timer_paused_at: payload.pausedAt !== undefined ? payload.pausedAt : prev.timer_paused_at,
            }
          : prev
      );
    }
    fetchRounds();
  }, Boolean(eventId));

  useEffect(() => {
    if (selectedRound) {
      setEditBugMins(selectedRound.bug_intro_duration_minutes || 15);
      setEditDebugMins(selectedRound.debug_duration_minutes || 25);
      setEditMaxErrors(selectedRound.max_errors || 6);
    }
  }, [selectedRound?.id]);

  const handleSaveRoundTimers = async () => {
    if (!selectedRound) return;
    setActionLoading(true);
    try {
      await roundApi.updateRound(selectedRound.id, {
        bug_intro_duration_minutes: parseInt(editBugMins, 10),
        debug_duration_minutes: parseInt(editDebugMins, 10),
        max_errors: parseInt(editMaxErrors, 10),
      });
      await fetchRounds();
      alert('Round timer & error limit updated!');
    } catch (err) {
      alert(err.message || 'Failed to update round settings.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartRound = async () => {
    if (!selectedRound) return;
    setActionLoading(true);
    try {
      await roundApi.startRound(selectedRound.id);
      fetchRounds();
    } catch (err) {
      alert(err.message || 'Failed to start round.');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePauseResume = async () => {
    if (!selectedRound) return;
    setActionLoading(true);
    try {
      const res = selectedRound.timer_paused_at
        ? await roundApi.resumeRound(selectedRound.id)
        : await roundApi.pauseRound(selectedRound.id);
      if (res?.success && res.data) {
        setSelectedRound((prev) =>
          prev
            ? {
                ...prev,
                timer_paused_at: res.data.timer_paused_at,
                server_remaining_seconds: res.data.server_remaining_seconds ?? prev.server_remaining_seconds,
              }
            : prev
        );
      }
      await fetchRounds();
    } catch (err) {
      alert(err.message || 'Failed to toggle timer.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLockSubmissions = async () => {
    if (!selectedRound) return;
    if (!window.confirm('Lock all bug introduction submissions? This will advance the round to Swap Configuration.')) return;
    setActionLoading(true);
    try {
      await roundApi.lockSubmissions(selectedRound.id);
      fetchRounds();
    } catch (err) {
      alert(err.message || 'Failed to lock submissions.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEndRound = async (nextStatus) => {
    if (!selectedRound) return;
    setActionLoading(true);
    try {
      if (nextStatus === 'completed') {
        manualSelectionRef.current = false;
      }
      await roundApi.endRound(selectedRound.id, { next_status: nextStatus });
      fetchRounds();
    } catch (err) {
      alert(err.message || 'Failed to advance round.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestartRound = async () => {
    if (!selectedRound) return;
    const confirmed = window.confirm(
      `Restart Round ${selectedRound.round_number}? This will reset the round back to Preparation, restore the timer, and clear any submissions, swaps, or evaluations in this round.`
    );
    if (!confirmed) return;
    setActionLoading(true);
    try {
      manualSelectionRef.current = true;
      await roundApi.restartRound(selectedRound.id);
      await fetchRounds();
    } catch (err) {
      alert(err.message || 'Failed to restart round.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <Loading message="Loading competition rounds..." />;

  const currentStepIndex = selectedRound ? ROUND_STEPS.indexOf(selectedRound.status) : 0;
  const nextActiveRound = pickCurrentRound(rounds);

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Round Management</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Control competition progression, authoritative timers, submission locks, and phase transitions
          </p>
        </div>

        {/* Round Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#18181c] p-1.5 rounded-2xl">
          {rounds.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                manualSelectionRef.current = true;
                setSelectedRound(r);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                selectedRound?.id === r.id
                  ? 'bg-[#121215] text-[#facc15] shadow-sm'
                  : r.status === 'completed'
                  ? 'text-emerald-400/80 hover:text-emerald-300'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>Round {r.round_number}</span>
              {r.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
            </button>
          ))}
        </div>
      </div>

      {selectedRound && (
        <div className="space-y-6">
          {/* Active Round Control Card */}
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1f1f24] pb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
                  Active Contest Phase
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                  {formatRoundTitle(selectedRound)}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">{selectedRound.description}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25 font-semibold">
                    Bug Intro: {selectedRound.bug_intro_duration_minutes}m
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                    Repair: {selectedRound.debug_duration_minutes}m
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] font-semibold">
                    Max Errors: {selectedRound.max_errors || 6}
                  </span>
                </div>
              </div>

              {/* Timer & Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <Timer
                  initialSeconds={selectedRound.server_remaining_seconds ?? selectedRound.time_remaining_seconds ?? 0}
                  isPaused={Boolean(selectedRound.timer_paused_at)}
                  status={selectedRound.status}
                />

                {(selectedRound.status === 'bug_introduction' || selectedRound.status === 'debugging') && (
                  <button
                    onClick={handlePauseResume}
                    disabled={actionLoading}
                    className="p-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold flex items-center gap-1"
                    title={selectedRound.timer_paused_at ? 'Resume Timer' : 'Pause Timer'}
                  >
                    {selectedRound.timer_paused_at ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRestartRound}
                  disabled={actionLoading}
                  className="p-2 rounded-xl bg-[#18181c] hover:bg-[#facc15] hover:text-black disabled:opacity-50 text-[#facc15] border border-[#27272e] hover:border-[#facc15] transition-all flex items-center justify-center"
                  title="Restart Round"
                  aria-label="Restart Round"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Stepper Progress Bar */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 block mb-3">
                Contest Lifecycle Stepper
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                {ROUND_STEPS.map((st, idx) => {
                  const isCurrent = selectedRound.status === st;
                  const isDone = currentStepIndex > idx;
                  return (
                    <div
                      key={st}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        isCurrent
                          ? 'bg-[#facc15] text-black font-bold border-indigo-600 font-bold shadow-md shadow-[#facc15]/15'
                          : isDone
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-200 font-semibold'
                          : 'bg-[#0e0e11] text-zinc-500 border-[#1f1f24]'
                      }`}
                    >
                      <span className="text-[10px] block font-mono">0{idx + 1}</span>
                      <span className="text-xs capitalize block mt-0.5 leading-tight">
                        {st.replace('_', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Contextual Action Buttons */}
            <div className="p-4 rounded-2xl bg-[#0e0e11] border border-[#1f1f24] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-zinc-100 block">Current Action Available:</span>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {selectedRound.status === 'preparation' && 'Assign code challenges to participants, then start the Bug Introduction stage.'}
                  {selectedRound.status === 'bug_introduction' && 'Participants are currently introducing bugs into their assigned code.'}
                  {selectedRound.status === 'submission_locked' && 'Submissions are locked. Proceed to Swap Manager to map submissions to recipients.'}
                  {selectedRound.status === 'swap_configuration' && 'Map submissions in Swap Manager and publish them atomically.'}
                  {selectedRound.status === 'debugging' && 'Participants are debugging their anonymously received code.'}
                  {selectedRound.status === 'evaluation' && 'Automated tests complete. Review submissions and manual marks.'}
                  {selectedRound.status === 'results' && 'All evaluations ready. Publish results to the public leaderboard.'}
                  {selectedRound.status === 'completed' &&
                    `Round ${selectedRound.round_number} is completed.${
                      nextActiveRound && nextActiveRound.id !== selectedRound.id
                        ? ` Proceed to Round ${nextActiveRound.round_number} to continue the tournament.`
                        : ' All scheduled rounds are complete.'
                    }`}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedRound.status === 'preparation' && (
                  <div className="flex flex-wrap items-center gap-2 mr-2 bg-[#121215] px-3 py-1.5 rounded-xl border border-[#27272e] text-xs">
                    <label className="text-zinc-400">Bug (m):</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={editBugMins}
                      onChange={(e) => setEditBugMins(e.target.value)}
                      className="w-12 px-1.5 py-0.5 border border-[#27272e] rounded font-mono font-bold text-center"
                    />
                    <label className="text-zinc-400">Repair (m):</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={editDebugMins}
                      onChange={(e) => setEditDebugMins(e.target.value)}
                      className="w-12 px-1.5 py-0.5 border border-[#27272e] rounded font-mono font-bold text-center"
                    />
                    <label className="text-zinc-400">Max Err:</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={editMaxErrors}
                      onChange={(e) => setEditMaxErrors(e.target.value)}
                      className="w-12 px-1.5 py-0.5 border border-[#27272e] rounded font-mono font-bold text-center"
                    />
                    <button
                      type="button"
                      onClick={handleSaveRoundTimers}
                      disabled={actionLoading}
                      className="px-2.5 py-1 rounded-lg bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] font-bold"
                    >
                      Save
                    </button>
                  </div>
                )}

                {selectedRound.status === 'preparation' && (
                  <button
                    onClick={handleStartRound}
                    disabled={actionLoading}
                    className="px-5 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Start Bug Introduction
                  </button>
                )}

                {selectedRound.status === 'bug_introduction' && (
                  <button
                    onClick={handleLockSubmissions}
                    disabled={actionLoading}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500/150 text-white font-semibold text-xs shadow-md shadow-rose-600/30 flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" /> Lock Bug Submissions & Enter Swap
                  </button>
                )}

                {(selectedRound.status === 'submission_locked' || selectedRound.status === 'swap_configuration') && (
                  <Link
                    to={`/organizer/contests/${eventId}/swaps`}
                    className="px-5 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-1.5"
                  >
                    <Repeat2 className="w-3.5 h-3.5" /> Open Swap Manager
                  </Link>
                )}

                {selectedRound.status === 'debugging' && (
                  <button
                    onClick={() => handleEndRound('evaluation')}
                    disabled={actionLoading}
                    className="px-5 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36] font-semibold text-xs shadow-md flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Conclude Debugging & Evaluate
                  </button>
                )}

                {(selectedRound.status === 'evaluation' || selectedRound.status === 'results') && (
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/organizer/contests/${eventId}/evaluations`}
                      className="px-4 py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36] font-semibold text-xs shadow-sm flex items-center gap-1.5"
                    >
                      <Award className="w-3.5 h-3.5" /> Verify Submissions
                    </Link>
                    <Link
                      to={`/organizer/contests/${eventId}/leaderboard`}
                      className="px-4 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-1.5"
                    >
                      Decide Advancement <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}

                {selectedRound.status === 'completed' && nextActiveRound && nextActiveRound.id !== selectedRound.id && (
                  <button
                    type="button"
                    onClick={() => {
                      manualSelectionRef.current = false;
                      setSelectedRound(nextActiveRound);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-1.5"
                  >
                    Proceed to Round {nextActiveRound.round_number} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
