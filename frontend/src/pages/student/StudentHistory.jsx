import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ParticipantHistoryPanel from '../../components/ParticipantHistoryPanel';
import { ArrowLeft } from 'lucide-react';

export default function StudentHistory() {
  const { user } = useAuth();

  return (
    <div className="p-6 sm:p-10 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/student/dashboard"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#121215] hover:bg-[#18181c] border border-[#27272e] text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Student Dashboard
        </Link>
      </div>

      <ParticipantHistoryPanel
        teamIdFallback={user?.participantCode || user?.participant_code || ''}
        displayNameFallback={user?.name || user?.display_name || ''}
      />
    </div>
  );
}
