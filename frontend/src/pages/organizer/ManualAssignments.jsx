import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { roundApi, assignmentApi, codeBlockApi } from '../../services/api';
import { formatRoundTitle, pickCurrentRound } from '../../utils/roundLabel';
import Loading from '../../components/Loading';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import { GitBranch, Sparkles, CheckCircle2, Lock, AlertCircle, Code2, X, Search, Send } from 'lucide-react';

export default function ManualAssignments() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [availableChallenges, setAvailableChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Fetch from Organizer Code Library modal state
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryBlocks, setLibraryBlocks] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [fetchingBlockId, setFetchingBlockId] = useState('');
  const [statusBanner, setStatusBanner] = useState('');

  // Fetch rounds for contest
  useEffect(() => {
    async function loadRounds() {
      try {
        const res = await roundApi.getRounds(eventId);
        if (res.success && res.data?.rounds) {
          const list = res.data.rounds;
          setRounds(list);
          const defaultRound = pickCurrentRound(list);
          if (defaultRound) {
            setSelectedRoundId(defaultRound.id);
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

  const fetchAssignments = useCallback(async () => {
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
  }, [selectedRoundId]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  useContestTimerSync(eventId, fetchAssignments, Boolean(eventId));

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

  const openLibraryModal = async () => {
    setLibraryOpen(true);
    setLibraryLoading(true);
    try {
      const res = await codeBlockApi.getCodeBlocks();
      if (res.success && res.data) {
        setLibraryBlocks(res.data.codeBlocks || []);
      }
    } catch (err) {
      alert(err.message || 'Failed to load organizer code library.');
    } finally {
      setLibraryLoading(false);
    }
  };

  const handleFetchFromLibrary = async (block, assignToStudents) => {
    setFetchingBlockId(block.id);
    try {
      const res = await codeBlockApi.assignFromLibrary(block.id, {
        event_id: eventId,
        round_id: assignToStudents ? selectedRoundId : null,
        assign_to_students: assignToStudents,
      });
      setStatusBanner(res.message || 'Challenge fetched from library.');
      setLibraryOpen(false);
      await fetchAssignments();
    } catch (err) {
      alert(err.message || 'Failed to fetch challenge from library.');
    } finally {
      setFetchingBlockId('');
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
                  {formatRoundTitle(r)}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={openLibraryModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-[#facc15] border border-[#facc15]/30 font-semibold text-xs shadow-sm transition-all"
          >
            <Code2 className="w-3.5 h-3.5" /> Fetch from Code Library
          </button>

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

      {statusBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button type="button" onClick={() => setStatusBanner('')} className="text-emerald-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {availableChallenges.length === 0 && (
        <div className="p-4 rounded-2xl bg-[#facc15]/10 border border-[#facc15]/30 text-[#facc15]/90 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#facc15] shrink-0" />
            <span>No challenges in this contest&apos;s code library yet. Fetch one from your Organizer Code Library or create a new one.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openLibraryModal}
              className="px-3 py-1.5 rounded-lg bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs"
            >
              Fetch from Code Library
            </button>
            <Link
              to={`/organizer/contests/${eventId}/code-blocks`}
              className="px-3 py-1.5 rounded-lg bg-[#18181c] border border-[#27272e] text-zinc-200 font-semibold text-xs"
            >
              Contest Code Blocks
            </Link>
          </div>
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

      {/* Fetch from Organizer Code Library Modal */}
      {libraryOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-3xl w-full p-6 sm:p-7 relative max-h-[85vh] flex flex-col">
            <button
              type="button"
              onClick={() => setLibraryOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">Fetch Challenge from Organizer Code Library</h3>
            <p className="text-xs text-zinc-400 mb-4">
              Pull reusable challenges into this contest or assign them immediately to active students in the selected round.
            </p>

            <div className="relative mb-4">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search library challenges by title, language, or contest..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15]"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {libraryLoading ? (
                <div className="py-10 text-center text-xs text-zinc-400">Loading your Code Library...</div>
              ) : (
                (() => {
                  const filtered = libraryBlocks.filter((b) => {
                    if (!librarySearch.trim()) return true;
                    const q = librarySearch.toLowerCase();
                    return (
                      (b.title || '').toLowerCase().includes(q) ||
                      (b.language || '').toLowerCase().includes(q) ||
                      (b.event_name || '').toLowerCase().includes(q)
                    );
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="py-10 text-center text-xs text-zinc-500 space-y-2">
                        <p>No matching challenges found in your Organizer Code Library.</p>
                        <Link
                          to="/organizer/code-library"
                          className="inline-block px-3 py-1.5 rounded-lg bg-[#facc15] text-black font-bold text-xs"
                        >
                          Open Global Code Library
                        </Link>
                      </div>
                    );
                  }

                  return filtered.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-2xl bg-[#0e0e11] border border-[#27272e] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                            {b.language}
                          </span>
                          <span className="text-[10px] uppercase font-bold text-zinc-400">
                            {b.difficulty}
                          </span>
                          <span className="text-[11px] text-zinc-500 truncate">
                            • {b.event_name || 'Standalone Library'}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-white truncate">{b.title}</p>
                        <p className="text-xs text-zinc-400 line-clamp-1">{b.description}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={fetchingBlockId === b.id}
                          onClick={() => handleFetchFromLibrary(b, false)}
                          className="px-3 py-1.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold"
                        >
                          {fetchingBlockId === b.id ? 'Fetching...' : 'Add to Contest'}
                        </button>
                        <button
                          type="button"
                          disabled={fetchingBlockId === b.id || !selectedRoundId}
                          onClick={() => handleFetchFromLibrary(b, true)}
                          className="px-3 py-1.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black text-xs font-bold flex items-center gap-1"
                        >
                          <Send className="w-3 h-3" /> Fetch &amp; Assign All
                        </button>
                      </div>
                    </div>
                  ));
                })()
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
