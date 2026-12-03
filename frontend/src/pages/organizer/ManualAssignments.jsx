import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { roundApi, assignmentApi } from '../../services/api';
import Loading from '../../components/Loading';
import { GitBranch, Sparkles, CheckCircle2, Lock, AlertCircle, RefreshCw } from 'lucide-react';

export default function ManualAssignments() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [availableChallenges, setAvailableChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Fetch rounds for contest
  useEffect(() => {
    async function loadRounds() {
      try {
        const res = await roundApi.getRounds(eventId);
        if (res.success && res.data?.rounds) {
          const list = res.data.rounds;
          setRounds(list);
          if (list.length > 0) {
            setSelectedRoundId(list[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load rounds:', err);
      } finally {
        setLoading(false);
      }
    }
    loadRounds();
  }, [eventId]);

  const fetchAssignments = async () => {
    if (!selectedRoundId) return;
    try {
      const res = await assignmentApi.getAssignments(selectedRoundId);
      if (res.success && res.data) {
        setAssignments(res.data.assignments || []);
        setAvailableChallenges(res.data.availableChallenges || []);
      }
    } catch (err) {
      console.error('Failed to fetch assignments:', err);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, [selectedRoundId]);

  const handleChallengeChange = async (participantId, codeBlockId) => {
    try {
      await assignmentApi.assignChallenge(selectedRoundId, {
        participant_id: participantId,
        code_block_id: codeBlockId,
      });
      fetchAssignments();
    } catch (err) {
      alert(err.message || 'Failed to assign challenge.');
    }
  };

  const handleAutoDistribute = async () => {
    if (!window.confirm('Automatically distribute code challenges evenly among all participants?')) return;
    setSaving(true);
    try {
      await assignmentApi.autoDistribute(selectedRoundId);
      fetchAssignments();
    } catch (err) {
      alert(err.message || 'Auto-distribution failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleLockAssignments = async () => {
    if (!window.confirm('Lock assignments for this round?')) return;
    try {
      await assignmentApi.lockAssignments(selectedRoundId);
      fetchAssignments();
      alert('Assignments locked successfully!');
    } catch (err) {
      alert(err.message || 'Failed to lock assignments.');
    }
  };

  if (loading) return <Loading message="Loading assignment matrix..." />;

  const allAssigned = assignments.length > 0 && assignments.every((a) => a.code_block_id);

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Manual Code Assignments</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Assign original code challenges to each participant before the Bug Introduction stage starts
          </p>
        </div>

        {/* Round Selector & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {rounds.length > 1 && (
            <select
              value={selectedRoundId}
              onChange={(e) => setSelectedRoundId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#27272e] text-xs font-bold bg-[#121215] focus:outline-none"
            >
              {rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  Round {r.round_number}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleAutoDistribute}
            disabled={saving || availableChallenges.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] disabled:opacity-50 text-white border border-[#2d2d36] font-semibold text-xs shadow-sm transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#facc15]" /> Auto-Distribute Evenly
          </button>

          <button
            onClick={handleLockAssignments}
            disabled={!allAssigned}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold font-semibold text-xs shadow-md shadow-[#facc15]/15 transition-all"
          >
            <Lock className="w-3.5 h-3.5" /> Lock Assignments
          </button>
        </div>
      </div>

      {availableChallenges.length === 0 && (
        <div className="p-4 rounded-2xl bg-[#facc15]/10 border border-[#facc15]/30 text-[#facc15]/90 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>No challenges in this contest's code library yet. You must add challenges before assigning them.</span>
          </div>
          <a
            href={`/organizer/contests/${eventId}/code-blocks`}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold text-xs"
          >
            Add Challenges
          </a>
        </div>
      )}

      {/* Assignment Matrix Table */}
      <div className="bg-[#121215] rounded-2xl border border-[#27272e] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-[#27272e]">
                <th className="py-3 px-4">Participant Code</th>
                <th className="py-3 px-4">Participant Name</th>
                <th className="py-3 px-4">Assigned Code Challenge</th>
                <th className="py-3 px-4 text-center">Language</th>
                <th className="py-3 px-4 text-center">Difficulty</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1f24] text-sm">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500 text-xs">
                    No participants enrolled in this contest yet. Enroll participants first.
                  </td>
                </tr>
              ) : (
                assignments.map((a) => (
                  <tr key={a.participant_id} className="hover:bg-[#0e0e11] transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e]">
                        {a.participant_code}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-white">{a.display_name}</td>
                    <td className="py-3 px-4">
                      <select
                        value={a.code_block_id || ''}
                        onChange={(e) => handleChallengeChange(a.participant_id, e.target.value)}
                        className="w-full max-w-xs px-3 py-1.5 rounded-xl border border-[#27272e] text-xs font-medium focus:outline-none focus:border-[#facc15] bg-[#121215]"
                      >
                        <option value="">-- Select Code Challenge --</option>
                        {availableChallenges.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.title} ({ch.language.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {a.challenge_language ? (
                        <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                          {a.challenge_language}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {a.challenge_difficulty ? (
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            a.challenge_difficulty === 'easy'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : a.challenge_difficulty === 'medium'
                              ? 'bg-[#facc15]/15 text-[#facc15]'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {a.challenge_difficulty}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {a.code_block_id ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Assigned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-500">
                          Unassigned
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
