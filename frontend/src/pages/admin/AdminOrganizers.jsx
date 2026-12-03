import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';
import Loading from '../../components/Loading';
import { UserCheck, Shield, CheckCircle2, XCircle, Search } from 'lucide-react';

export default function AdminOrganizers() {
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchOrganizers = async () => {
    try {
      const res = await adminApi.getOrganizers();
      if (res.success && res.data) {
        setOrganizers(res.data.organizers || []);
      }
    } catch (err) {
      console.error('Failed to load organizers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrganizers();
  }, []);

  const handleToggleStatus = async (org) => {
    const nextStatus = !org.is_active;
    const action = nextStatus ? 'activate' : 'suspend';
    const reason = prompt(`Enter reason to ${action} account for ${org.full_name}:`);
    if (reason === null) return;

    try {
      await adminApi.setOrganizerStatus(org.id, { is_active: nextStatus, reason });
      fetchOrganizers();
    } catch (err) {
      alert(err.message || 'Failed to update organizer status.');
    }
  };

  const filtered = organizers.filter(
    (o) =>
      o.full_name.toLowerCase().includes(search.toLowerCase()) ||
      o.email.toLowerCase().includes(search.toLowerCase()) ||
      (o.organization && o.organization.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return <Loading message="Loading organizer accounts..." />;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Organizer Accounts</h1>
          <p className="text-xs text-zinc-400 mt-1">Review, activate, and suspend registered contest organizers</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search organizers..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#27272e] text-xs focus:outline-none focus:border-[#facc15]"
          />
        </div>
      </div>

      <div className="bg-[#121215] rounded-2xl border border-[#27272e] shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-[#27272e]">
              <th className="py-3 px-4">Organizer</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Organization</th>
              <th className="py-3 px-4 text-center">Contests Created</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right pr-6">Administrative Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f1f24] text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-zinc-500 text-xs">
                  No organizer accounts found.
                </td>
              </tr>
            ) : (
              filtered.map((org) => (
                <tr key={org.id} className="hover:bg-[#0e0e11] transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-white">{org.full_name}</td>
                  <td className="py-3.5 px-4 text-xs text-zinc-400 font-mono">{org.email}</td>
                  <td className="py-3.5 px-4 text-xs text-zinc-400">{org.organization || '—'}</td>
                  <td className="py-3.5 px-4 text-center font-mono font-bold text-[#facc15]">{org.contest_count || 0}</td>
                  <td className="py-3.5 px-4 text-center">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        org.is_active
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-200'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-200'
                      }`}
                    >
                      {org.is_active ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right pr-6">
                    <button
                      onClick={() => handleToggleStatus(org)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        org.is_active
                          ? 'bg-rose-500/15 hover:bg-rose-500/150/25 text-rose-300 border border-rose-500/30'
                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {org.is_active ? 'Suspend Account' : 'Activate Account'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
