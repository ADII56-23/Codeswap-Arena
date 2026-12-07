import React, { useState, useEffect } from 'react';
import { studentApi } from '../services/api';
import { formatRoundTitle } from '../utils/roundLabel';
import { History, Trophy, Clock, CheckCircle2, Search } from 'lucide-react';

export default function ParticipantHistoryPanel({ teamIdFallback = '', displayNameFallback = '' }) {
  const [history, setHistory] = useState([]);
  const [teamId, setTeamId] = useState(teamIdFallback);
  const [displayName, setDisplayName] = useState(displayNameFallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadHistory() {
      try {
        const res = await studentApi.getMyHistory();
        if (!cancelled && res.success && res.data) {
          setHistory(res.data.history || []);
          if (res.data.teamId) setTeamId(res.data.teamId);
          if (res.data.displayName) setDisplayName(res.data.displayName);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load played history.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadHistory();
    return () => { cancelled = true; };
  }, []);

  const filteredHistory = history.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (item.event_name || '').toLowerCase().includes(q) ||
      (item.challenge_title || '').toLowerCase().includes(q) ||
      (item.round_name || '').toLowerCase().includes(q) ||
      (item.language || '').toLowerCase().includes(q) ||
      (item.team_id || '').toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-10 text-center text-xs text-zinc-400">
        Loading round score history for Team ID <span className="font-mono text-[#facc15] font-bold">{teamId || '...'}</span>...
      </div>
    );
  }

  return (
    <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1f1f24] pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] flex items-center gap-1.5 mb-1">
            <History className="w-3.5 h-3.5" /> Played Games History
          </span>
          <h2 className="text-xl font-bold text-white">
            Saved Round Scores for Team{' '}
            <span className="font-mono text-[#fde047]">{teamId || 'N/A'}</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Scores for every round played under your assigned Team ID{displayName ? ` (${displayName})` : ''}.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter contest, round, challenge..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15]"
            />
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-center font-mono shrink-0">
            <span className="text-[10px] text-zinc-500 uppercase block">Rounds</span>
            <span className="text-sm font-extrabold text-[#facc15]">{history.length}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs">
          {error}
        </div>
      )}

      {filteredHistory.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#0e0e11] border border-[#1f1f24] text-center space-y-2">
          <Trophy className="w-8 h-8 text-zinc-500 mx-auto" />
          <h3 className="text-sm font-bold text-zinc-200">No Played Rounds Recorded Yet</h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Once you compete in a round, your round scores are saved here under Team ID{' '}
            <span className="font-mono text-[#facc15] font-semibold">{teamId || '—'}</span>.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredHistory.map((item) => {
            const stageLabel =
              item.stage_status === 'evaluated'
                ? 'Evaluated'
                : item.stage_status === 'debug_submitted'
                ? 'Debug Submitted'
                : 'Bug Introduced';

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#0e0e11] border border-[#222229] hover:border-[#facc15]/30 transition-all p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                      Team: {item.team_id}
                    </span>
                    {item.language && (
                      <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#18181c] text-zinc-200 border border-[#27272e]">
                        {item.language}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                        item.stage_status === 'evaluated'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : item.stage_status === 'debug_submitted'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {stageLabel}
                    </span>
                    {item.is_fully_fixed && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Fully Fixed
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-white truncate">
                    {formatRoundTitle(item) || 'CodeSwap Round'}
                    {item.challenge_title ? ` — ${item.challenge_title}` : ''}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Contest: <span className="text-zinc-200 font-medium">{item.event_name || 'CodeSwap Contest'}</span>
                    {item.played_at && (
                      <>
                        {' • '}
                        <span>{new Date(item.played_at).toLocaleString()}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {item.total_test_cases > 0 ? (
                    <>
                      <div className="px-3.5 py-2 rounded-xl bg-[#121215] border border-[#27272e] text-right min-w-[100px]">
                        <span className="text-[10px] text-zinc-500 uppercase block">Outcome</span>
                        <span
                          className={`font-sans text-xs font-extrabold ${
                            item.test_cases_passed >= item.total_test_cases
                              ? 'text-emerald-400'
                              : item.test_cases_passed > 0
                              ? 'text-[#facc15]'
                              : 'text-rose-400'
                          }`}
                        >
                          {item.test_cases_passed >= item.total_test_cases
                            ? 'Congrats!!'
                            : item.test_cases_passed > 0
                            ? 'Partial Passed'
                            : 'Oh no!!'}
                        </span>
                      </div>

                      <div className="px-3.5 py-2 rounded-xl bg-[#121215] border border-[#27272e] text-right">
                        <span className="text-[10px] text-zinc-500 uppercase block">Tests Passed</span>
                        <span className="font-mono text-xs font-bold text-white">
                          {item.test_cases_passed}/{item.total_test_cases}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="px-3.5 py-2 rounded-xl bg-[#121215] border border-[#27272e] text-right min-w-[82px]">
                      <span className="text-[10px] text-zinc-500 uppercase block">Status</span>
                      <span className="font-mono text-xs font-bold text-zinc-300">
                        {stageLabel}
                      </span>
                    </div>
                  )}

                  {item.time_taken_seconds > 0 && (
                    <div className="px-3.5 py-2 rounded-xl bg-[#121215] border border-[#27272e] text-right">
                      <span className="text-[10px] text-zinc-500 uppercase block">Time</span>
                      <span className="font-mono text-xs font-bold text-zinc-200 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        {Math.floor(item.time_taken_seconds / 60)}m {item.time_taken_seconds % 60}s
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
