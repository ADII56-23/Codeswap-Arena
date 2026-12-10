import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { roundApi, leaderboardApi } from '../../services/api';
import Leaderboard from '../../components/Leaderboard';
import Loading from '../../components/Loading';
import { formatRoundTitle, pickCurrentRound } from '../../utils/roundLabel';
import { Trophy, Layers, Sparkles } from 'lucide-react';

export default function ContestLeaderboard() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [activeTab, setActiveTab] = useState('round'); // 'round' or 'overall'
  const [roundEntries, setRoundEntries] = useState([]);
  const [overallEntries, setOverallEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [topN, setTopN] = useState(4);
  const [advancing, setAdvancing] = useState(false);

  // Load rounds
  useEffect(() => {
    async function loadRounds() {
      try {
        const res = await roundApi.getRounds(eventId);
        if (res.success && res.data?.rounds) {
          const list = res.data.rounds;
          setRounds(list);
          const defaultRound = pickCurrentRound(list);
          if (defaultRound) setSelectedRoundId(defaultRound.id);
        }
      } catch (err) {
        console.error('Failed to load rounds:', err);
      } finally {
        setLoading(false);
      }
    }
    loadRounds();
  }, [eventId]);

  const loadRoundLeaderboard = async () => {
    if (!selectedRoundId) return;
    try {
      const res = await leaderboardApi.getRoundLeaderboard(selectedRoundId);
      if (res.success && res.data) {
        setRoundEntries(res.data.leaderboard || []);
      }
    } catch (err) {
      console.error('Failed to load round leaderboard:', err);
    }
  };

  // Load round leaderboard
  useEffect(() => {
    if (activeTab === 'round') {
      loadRoundLeaderboard();
    }
  }, [selectedRoundId, activeTab]);

  const handleConfirmAdvancement = async () => {
    if (!selectedRoundId || roundEntries.length === 0) return;
    if (!window.confirm(`Advance the top ${topN} team(s) (ranked by fastest complete fix, then fewest unresolved errors) and eliminate the rest?`)) {
      return;
    }
    setAdvancing(true);
    try {
      const res = await roundApi.decideAdvancement(selectedRoundId, {
        top_n: parseInt(topN, 10),
        eliminate_others: true,
      });
      alert(res.message || 'Advancement finalized!');
      loadRoundLeaderboard();
    } catch (err) {
      alert(err.message || 'Failed to confirm advancement.');
    } finally {
      setAdvancing(false);
    }
  };

  // Load overall leaderboard
  useEffect(() => {
    async function loadOverallLeaderboard() {
      try {
        const res = await leaderboardApi.getEventLeaderboard(eventId);
        if (res.success && res.data) {
          setOverallEntries(res.data.leaderboard || []);
        }
      } catch (err) {
        console.error('Failed to load overall leaderboard:', err);
      }
    }
    if (activeTab === 'overall') {
      loadOverallLeaderboard();
    }
  }, [eventId, activeTab]);

  if (loading) return <Loading message="Loading leaderboard..." />;

  const currentRound = rounds.find((r) => r.id === selectedRoundId);

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Competition Leaderboard</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Real-time standings based on automated hidden tests, debugging speed, and manual marks
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1.5 bg-[#18181c] p-1.5 rounded-2xl">
          <button
            onClick={() => setActiveTab('round')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'round'
                ? 'bg-[#121215] text-[#facc15] shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Round Standings
          </button>
          <button
            onClick={() => setActiveTab('overall')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'overall'
                ? 'bg-[#121215] text-[#facc15] shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Overall Contest Standings
          </button>
        </div>
      </div>

      {activeTab === 'round' && rounds.length > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-zinc-400">Select Round:</span>
          <select
            value={selectedRoundId}
            onChange={(e) => setSelectedRoundId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#27272e] text-xs font-bold bg-[#121215] focus:outline-none"
          >
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>
                {formatRoundTitle(r)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Organizer Round Advancement Decision Card */}
      {activeTab === 'round' && roundEntries.length > 0 && (
        <div className="bg-[#facc15]/10/70 border border-[#facc15]/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-zinc-200">Organizer Round Advancement Control</h3>
            <p className="text-xs text-[#fde047] mt-0.5">
              Fastest completely fixed team ranks highest; if no team finishes 100%, teams with the fewest unresolved errors advance.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label className="text-xs font-bold text-zinc-200">Advance Top</label>
            <input
              type="number"
              min={1}
              max={roundEntries.length}
              value={topN}
              onChange={(e) => setTopN(e.target.value)}
              className="w-16 px-2.5 py-1.5 rounded-xl border border-indigo-300 bg-[#121215] text-xs font-mono font-bold text-center"
            />
            <button
              onClick={handleConfirmAdvancement}
              disabled={advancing}
              className="px-4 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs font-semibold shadow-sm transition-all"
            >
              {advancing ? 'Processing...' : 'Confirm & Advance Teams'}
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard Table View */}
      {activeTab === 'round' ? (
        <Leaderboard
          entries={roundEntries}
          title={`Round ${currentRound?.round_number || 1} Leaderboard`}
          isRound={true}
        />
      ) : (
        <Leaderboard
          entries={overallEntries}
          title="Overall Contest Standings"
          isRound={false}
          totalRounds={rounds.length || overallEntries[0]?.total_rounds || 1}
        />
      )}
    </div>
  );
}
