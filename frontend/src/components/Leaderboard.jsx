import React, { useState } from 'react';
import { Trophy, Search, CheckCircle2 } from 'lucide-react';

export default function Leaderboard({
  entries = [],
  title = 'Contest Leaderboard',
  hideScore = false,
  isRound = true,
  totalRounds = null,
}) {
  const [search, setSearch] = useState('');
  const resolvedTotalRounds = totalRounds || entries[0]?.total_rounds || 1;

  const filtered = entries.filter(
    (e) =>
      e.display_name?.toLowerCase().includes(search.toLowerCase()) ||
      e.participant_code?.toLowerCase().includes(search.toLowerCase())
  );

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return (
        <span className="w-7 h-7 rounded-full bg-[#facc15]/20 text-[#facc15] font-extrabold flex items-center justify-center border border-[#facc15]/40 text-sm">
          🥇
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-7 h-7 rounded-full bg-zinc-700/40 text-zinc-200 font-extrabold flex items-center justify-center border border-zinc-600 text-sm">
          🥈
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-7 h-7 rounded-full bg-amber-700/20 text-amber-300 font-extrabold flex items-center justify-center border border-amber-700/40 text-sm">
          🥉
        </span>
      );
    }
    return (
      <span className="w-7 h-7 rounded-full bg-[#18181c] text-zinc-400 border border-[#27272e] font-bold flex items-center justify-center text-xs">
        {rank}
      </span>
    );
  };

  return (
    <div className="bg-[#121215] rounded-2xl border border-[#222229] shadow-lg overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-[#1f1f24] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#facc15]" /> {title}
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {isRound
              ? 'Fastest completely fixed team advances first; otherwise fewest unresolved errors wins'
              : `Overall score out of 100 across ${resolvedTotalRounds} round${resolvedTotalRounds === 1 ? '' : 's'} (100 pts/round based on test cases passed)`}
          </p>
        </div>

        {/* Search filter */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search participant..."
            className="pl-9 pr-4 py-1.5 text-xs rounded-xl bg-[#0a0a0b] border border-[#27272e] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#facc15] w-full sm:w-60"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-500 uppercase tracking-wider border-b border-[#1f1f24]">
              <th className="py-3 px-4 w-16 text-center">Rank</th>
              <th className="py-3 px-4">Team / Participant</th>
              <th className="py-3 px-4 text-center">Lang</th>
              <th className="py-3 px-4 text-center">Time Taken</th>
              <th className="py-3 px-4 text-center">Fixes / Unresolved</th>
              <th className="py-3 px-4 text-center">Tests Passed</th>
              <th className="py-3 px-4 text-center">Status</th>
              {!hideScore && <th className="py-3 px-4 text-right pr-6">Score</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f1f24] text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={hideScore ? 7 : 8} className="py-12 text-center text-zinc-500 text-xs">
                  No scores recorded yet. Results will appear once evaluations are processed.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr
                  key={row.participant_id}
                  className={`hover:bg-[#18181c]/70 transition-colors ${
                    row.rank <= 3 ? 'bg-[#facc15]/[0.04]' : ''
                  }`}
                >
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex justify-center">{getRankBadge(row.rank)}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-semibold text-white block">{row.display_name}</span>
                    <span className="font-mono text-[10px] text-zinc-500">{row.participant_code}</span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="font-mono text-xs uppercase px-2 py-0.5 rounded bg-[#18181c] border border-[#27272e] text-[#facc15] font-bold">
                      {row.preferred_language || 'any'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-zinc-300">
                    {row.time_taken_seconds ? `${Math.floor(row.time_taken_seconds / 60)}m ${row.time_taken_seconds % 60}s` : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-xs">
                    <span className="font-bold text-emerald-400">{row.correct_fixes_count ?? 0}</span>
                    <span className="text-zinc-600 mx-1">/</span>
                    <span className={`font-bold ${(row.unresolved_errors_count ?? 0) === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {row.unresolved_errors_count ?? 0} unres
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 className="w-3 h-3" />
                      {row.test_cases_passed !== undefined
                        ? `${row.test_cases_passed} / ${row.total_test_cases}`
                        : `${row.total_tests_passed || 0}${row.total_test_cases ? ` / ${row.total_test_cases}` : ''}`}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {row.is_qualified ? (
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Qualified
                      </span>
                    ) : row.is_eliminated ? (
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
                        Eliminated
                      </span>
                    ) : row.is_fully_fixed ? (
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30">
                        Solved
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#18181c] text-zinc-400 border border-[#27272e]">
                        Active
                      </span>
                    )}
                  </td>
                  {!hideScore && (
                    <td className="py-3.5 px-4 text-right pr-6">
                      <span className="font-mono font-extrabold text-base text-[#facc15]">
                        {parseFloat(row.total_score || 0).toFixed(1)}
                      </span>
                      {!isRound && (
                        <span className="block font-mono text-[10px] text-zinc-500 whitespace-nowrap">
                          {parseFloat(row.round_points_sum || 0).toFixed(0)}/{row.max_possible_points || (resolvedTotalRounds * 100)} pts • {row.completed_rounds_count || 0}/{row.total_rounds || resolvedTotalRounds} rnds
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
