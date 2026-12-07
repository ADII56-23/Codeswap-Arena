import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { participantApi } from '../../services/api';
import Loading from '../../components/Loading';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import {
  Users,
  Plus,
  Upload,
  UserCheck,
  ShieldCheck,
  CheckCircle2,
  X,
  FileSpreadsheet,
  Download,
  AlertCircle,
  Search,
  Trash2
} from 'lucide-react';

export default function ParticipantManagement() {
  const { id } = useParams();
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [credentialsModalOpen, setCredentialsModalOpen] = useState(false);
  const [generatedCredentials, setGeneratedCredentials] = useState([]);

  // Form states
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [csvText, setCsvText] = useState('');
  const [actionError, setActionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchParticipants = useCallback(async () => {
    try {
      const res = await participantApi.getParticipants(id);
      if (res.success && res.data) {
        setParticipants(res.data.participants || []);
      }
    } catch (err) {
      console.error('Failed to fetch participants:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  useContestTimerSync(id, fetchParticipants, Boolean(id));

  // Single Add
  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setActionError('');
    setIsSubmitting(true);

    try {
      const res = await participantApi.addParticipant(id, { display_name: displayName, email });
      if (res.success && res.data) {
        setAddModalOpen(false);
        setDisplayName('');
        setEmail('');
        setGeneratedCredentials([res.data]);
        setCredentialsModalOpen(true);
        fetchParticipants();
      }
    } catch (err) {
      setActionError(err.message || 'Failed to add participant.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // CSV Import
  const handleImportSubmit = async (e) => {
    e.preventDefault();
    setActionError('');
    setIsSubmitting(true);

    try {
      const lines = csvText.trim().split('\n');
      const parsed = [];

      for (const line of lines) {
        const parts = line.split(',').map((p) => p.trim());
        if (parts[0]) {
          parsed.push({
            display_name: parts[0],
            email: parts[1] || null,
          });
        }
      }

      if (parsed.length === 0) {
        throw new Error('No valid participant records found in CSV text.');
      }

      const res = await participantApi.importParticipants(id, parsed);
      if (res.success && res.data?.credentials) {
        setImportModalOpen(false);
        setCsvText('');
        setGeneratedCredentials(res.data.credentials);
        setCredentialsModalOpen(true);
        fetchParticipants();
      }
    } catch (err) {
      setActionError(err.message || 'CSV Import failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Status toggle
  const handleStatusChange = async (pId, newStatus) => {
    try {
      await participantApi.updateParticipant(pId, { status: newStatus });
      fetchParticipants();
    } catch (err) {
      alert(err.message || 'Failed to update participant status.');
    }
  };

  const filtered = participants.filter(
    (p) =>
      p.display_name.toLowerCase().includes(search.toLowerCase()) ||
      p.participant_code.toLowerCase().includes(search.toLowerCase()) ||
      (p.email && p.email.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return <Loading message="Loading contest participants..." />;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Participant Management</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Enroll students individually or via CSV import, issue secure credentials, and manage enrollment
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActionError('');
              setImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36] font-semibold text-xs shadow-sm transition-all"
          >
            <Upload className="w-3.5 h-3.5" /> Import CSV
          </button>
          <button
            onClick={() => {
              setActionError('');
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-sm shadow-[#facc15]/15 transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> Add Participant
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-[#121215] p-4 rounded-2xl border border-[#27272e] shadow-sm flex items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#27272e] text-xs focus:outline-none focus:border-[#facc15]"
          />
        </div>
        <span className="text-xs text-zinc-400 font-medium">
          Total Enrolled: <strong className="text-zinc-100">{participants.length}</strong>
        </span>
      </div>

      {/* Participants Table */}
      <div className="bg-[#121215] rounded-2xl border border-[#27272e] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-[#27272e]">
                <th className="py-3 px-4">Team / ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4 text-center">Language</th>
                <th className="py-3 px-4 text-center">Bug Subs</th>
                <th className="py-3 px-4 text-center">Repair Subs</th>
                <th className="py-3 px-4 text-center">Score</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right pr-6">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1f24] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-500 text-xs">
                    No participants found. Add participants individually or import via CSV.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#0e0e11] transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e]">
                        {p.participant_code}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-white">{p.display_name}</span>
                      {p.is_eliminated && (
                        <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-200">
                          Eliminated R{p.eliminated_round}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="font-mono text-xs uppercase font-bold px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                        {p.preferred_language || 'any'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="text-xs font-mono font-medium text-zinc-300">{p.bug_submissions_count || 0}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="text-xs font-mono font-medium text-zinc-300">{p.debug_submissions_count || 0}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="text-xs font-mono font-bold text-[#facc15]">{parseFloat(p.total_score || 0).toFixed(1)}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <select
                        value={p.status}
                        onChange={(e) => handleStatusChange(p.id, e.target.value)}
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full border focus:outline-none ${
                          p.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-200'
                            : p.status === 'inactive'
                            ? 'bg-[#18181c] text-zinc-300 border border-[#27272e] border-[#27272e]'
                            : 'bg-rose-500/15 text-rose-300 border-rose-200'
                        }`}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="disqualified">Disqualified</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right pr-6">
                      <button
                        onClick={async () => {
                          if (window.confirm(`Delete ${p.display_name}?`)) {
                            try {
                              await participantApi.deleteParticipant(p.id);
                              fetchParticipants();
                            } catch (err) {
                              alert(err.message || 'Cannot delete participant.');
                            }
                          }
                        }}
                        className="p-1 rounded text-zinc-500 hover:text-rose-400 transition-colors"
                        title="Delete Participant"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Single Participant Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-md w-full p-6 sm:p-8 relative">
            <button
              onClick={() => setAddModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white mb-1">Add Participant</h3>
            <p className="text-xs text-zinc-400 mb-6">Generates a unique Participant ID and secure Access Code.</p>

            {actionError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 text-rose-300 text-xs border border-rose-200">
                {actionError}
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                  Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Alex Morgan"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@college.edu"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#27272e] text-sm focus:outline-none focus:border-[#facc15]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !displayName.trim()}
                className="w-full py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold font-semibold text-xs shadow-md transition-all mt-2"
              >
                {isSubmitting ? 'Creating...' : 'Create Participant & Issue Code'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-lg w-full p-6 sm:p-8 relative">
            <button
              onClick={() => setImportModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white mb-1">Import Participants from CSV</h3>
            <p className="text-xs text-zinc-400 mb-4">
              Paste rows formatted as <code>Name, Email</code> (one per line). Access codes will be automatically generated.
            </p>

            {actionError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 text-rose-300 text-xs border border-rose-200">
                {actionError}
              </div>
            )}

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                  CSV Data (Name, Email)
                </label>
                <textarea
                  rows={6}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={`Alice Smith, alice@college.edu\nBob Jones, bob@college.edu\nCharlie Brown`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#27272e] text-xs font-mono focus:outline-none focus:border-[#facc15] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !csvText.trim()}
                className="w-full py-2.5 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36] font-semibold text-xs shadow-md transition-all"
              >
                {isSubmitting ? 'Importing...' : 'Batch Import & Generate Credentials'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Credentials Export Modal */}
      {credentialsModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-2xl w-full p-6 sm:p-8 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setCredentialsModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-emerald-400 font-bold text-base mb-1">
              <CheckCircle2 className="w-5 h-5" /> Credentials Issued Successfully!
            </div>
            <p className="text-xs text-zinc-400 mb-4">
              Copy or export these credentials now to distribute to your participants. Plain access codes are hashed and cannot be displayed again.
            </p>

            <div className="flex-1 overflow-y-auto border border-[#27272e] rounded-2xl mb-4">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#0e0e11] text-[11px] text-zinc-400 uppercase border-b border-[#27272e] sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">Participant ID</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Access Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f1f24]">
                  {generatedCredentials.map((c) => (
                    <tr key={c.participant_code}>
                      <td className="py-2 px-3 font-bold text-[#facc15]">{c.participant_code}</td>
                      <td className="py-2 px-3 font-sans text-zinc-100">{c.display_name}</td>
                      <td className="py-2 px-3 font-bold text-emerald-400">{c.access_code}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  const text = generatedCredentials
                    .map((c) => `${c.participant_code}, ${c.display_name}, ${c.access_code}`)
                    .join('\n');
                  navigator.clipboard.writeText(text);
                  alert('Copied credentials to clipboard!');
                }}
                className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold"
              >
                Copy to Clipboard
              </button>
              <button
                onClick={() => setCredentialsModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
