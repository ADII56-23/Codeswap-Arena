import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { studentApi, leaderboardApi } from '../../services/api';
import Leaderboard from '../../components/Leaderboard';
import Loading from '../../components/Loading';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import { formatRoundTitle } from '../../utils/roundLabel';
import { Trophy, Award, CheckCircle2, Star, MessageSquare } from 'lucide-react';

export default function StudentResults() {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  const eventId = user?.eventId || user?.event_id;

  const loadResults = async () => {
    try {
      const [resResults, resLb] = await Promise.all([
        studentApi.getMyResults(),
        eventId ? leaderboardApi.getEventLeaderboard(eventId) : Promise.resolve({ success: false }),
      ]);

      if (resResults.success && resResults.data) {
        setResults(resResults.data.results || []);
      }
      if (resLb.success && resLb.data) {
        setLeaderboard(resLb.data.leaderboard || []);
      }
    } catch (err) {
      console.error('Failed to load student results:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResults();
  }, [eventId]);

  useContestTimerSync(eventId, loadResults, Boolean(eventId));

  if (loading) return <Loading message="Calculating competition results..." />;

  const totalPassedTests = results.reduce((sum, r) => sum + parseInt(r.test_cases_passed || 0, 10), 0);
  const totalAllTests = results.reduce((sum, r) => sum + parseInt(r.total_test_cases || 0, 10), 0);

  return (
    <div className="p-6 sm:p-10 max-w-5xl mx-auto space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#121215] via-[#1a180d] to-[#0e0e11] text-white rounded-3xl p-6 sm:p-8 border border-[#222229] shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400 block mb-1">
            Competition Results
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Test Case Summary &amp; Standings
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Participant: <span className="font-semibold text-white">{user?.display_name || user?.name}{user?.participant_code || user?.participantCode ? ` (${user?.participant_code || user?.participantCode})` : ''}</span>
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#facc15]/15 border border-[#facc15]/30 text-center font-mono shrink-0">
          <span className="text-[10px] text-[#fde047] uppercase tracking-wider block">Test Cases Passed</span>
          <span className="text-3xl font-extrabold text-white block">
            {totalPassedTests} / {totalAllTests}
          </span>
        </div>
      </div>

      {/* Round-by-Round Result Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-[#facc15]" /> Your Round Test Results
        </h2>

        {results.length === 0 ? (
          <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-8 text-center text-zinc-500 text-xs">
            No round results recorded yet. Test case results will appear once your debugging submission is evaluated.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.map((r) => {
              const passed = parseInt(r.test_cases_passed || 0, 10);
              const total = parseInt(r.total_test_cases || 0, 10);
              const statusText =
                total > 0 && passed >= total
                  ? 'Congrats!!'
                  : passed > 0
                  ? 'Partial Passed'
                  : 'Oh no!!';
              const statusColor =
                total > 0 && passed >= total
                  ? 'text-emerald-400'
                  : passed > 0
                  ? 'text-[#facc15]'
                  : 'text-rose-400';

              return (
              <div key={r.id} className="bg-[#121215] rounded-2xl border border-[#27272e] p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-[#1f1f24] pb-3">
                  <h3 className="font-bold text-white text-sm">
                    {formatRoundTitle(r)}
                  </h3>
                  <span className={`font-extrabold text-sm ${statusColor}`}>
                    {statusText} ({passed} / {total})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-xl bg-[#0e0e11] border border-[#1f1f24]">
                    <span className="text-[10px] text-zinc-500 block mb-0.5">Repair Time</span>
                    <span className="font-mono font-bold text-zinc-100">
                      {Math.floor((r.time_taken_seconds || 0) / 60)}m {(r.time_taken_seconds || 0) % 60}s
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0e0e11] border border-[#1f1f24]">
                    <span className="text-[10px] text-zinc-500 block mb-0.5">Correct Fixes</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {r.correct_fixes_count || 0} / {r.total_inserted_errors || 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0e0e11] border border-[#1f1f24]">
                    <span className="text-[10px] text-zinc-500 block mb-0.5">Unresolved</span>
                    <span className={`font-mono font-bold ${(r.unresolved_errors_count || 0) === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {r.unresolved_errors_count || 0}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-zinc-400 flex items-center justify-between pt-1">
                  <span className="flex items-center gap-1 font-semibold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {r.test_cases_passed} / {r.total_test_cases} Tests Passed
                  </span>
                  {r.is_qualified && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Qualified for Next Round
                    </span>
                  )}
                </div>

                {r.organizer_comments && (
                  <div className="p-3 rounded-xl bg-[#1c1a0e]/70 border border-[#facc15]/25 text-xs text-zinc-200 flex items-start gap-2">
                    <MessageSquare className="w-4 h-4 text-[#facc15] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Organizer Feedback:</span>
                      <p className="mt-0.5 text-zinc-300">{r.organizer_comments}</p>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Contest Leaderboard */}
      <div className="space-y-4">
        <Leaderboard entries={leaderboard} title="Contest Leaderboard Standings" hideScore={true} />
      </div>
    </div>
  );
}
