import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { eventApi } from '../../services/api';
import ContestCard from '../../components/ContestCard';
import Loading from '../../components/Loading';
import { useOrganizerLiveSync } from '../../hooks/useContestTimerSync';
import { Plus, Search, Filter, Trophy, ArrowRight, Lock, Globe } from 'lucide-react';

export default function MyContests() {
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadContests = useCallback(async () => {
    try {
      const res = await eventApi.getMyEvents();
      if (res.success && res.data) {
        setContests(res.data.contests || []);
      }
    } catch (err) {
      console.error('Failed to load contests:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContests();
  }, [loadContests]);

  useOrganizerLiveSync(loadContests, true);

  const filtered = contests.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter ? c.status === statusFilter : true;
    return matchesSearch && matchesStatus;
  });

  if (loading) return <Loading message="Loading your contests..." />;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">My Contests</h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            All code competitions owned or co-organized by you
          </p>
        </div>

        <Link
          to="/organizer/create-contest"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-sm shadow-md shadow-[#facc15]/15 transition-all shrink-0"
        >
          <Plus className="w-4 h-4" /> Create Contest
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#121215] p-4 rounded-2xl border border-[#27272e] shadow-sm flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contests by title..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#27272e] text-xs focus:outline-none focus:border-[#facc15]"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-zinc-500" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#27272e] text-xs font-medium bg-[#121215] focus:outline-none focus:border-[#facc15]"
          >
            <option value="">All Statuses</option>
            <option value="live">Live Contests</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Contests Grid */}
      {filtered.length === 0 ? (
        <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-12 text-center max-w-md mx-auto my-8">
          <Trophy className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-zinc-100">No Contests Match Your Search</h3>
          <p className="text-xs text-zinc-400 mt-1 mb-4">Try clearing filters or search query.</p>
          <button
            onClick={() => {
              setSearch('');
              setStatusFilter('');
            }}
            className="px-4 py-1.5 rounded-xl bg-[#18181c] text-zinc-300 border border-[#27272e] text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((c) => (
            <ContestCard key={c.id} contest={c} isOrganizer={true} />
          ))}
        </div>
      )}
    </div>
  );
}
