import React from 'react';
import { Link } from 'react-router-dom';
import { Users, Lock, Globe, ArrowRight, Code2 } from 'lucide-react';

export default function ContestCard({ contest, isOrganizer = false }) {
  const {
    id,
    name,
    description,
    banner_url,
    visibility,
    status,
    allowed_languages = [],
    max_participants,
    registered_count = 0,
    participant_count,
    organizer_name,
  } = contest;

  const count = registered_count || participant_count || 0;
  const capacityPercent = max_participants > 0 ? Math.min(100, Math.round((count / max_participants) * 100)) : 0;

  const isLive = status === 'live';
  const isUpcoming = status === 'upcoming';
  const isCompleted = status === 'completed';

  return (
    <div className="bg-[#121215] rounded-2xl border border-[#222229] hover:border-[#facc15]/40 shadow-lg transition-all overflow-hidden flex flex-col group">
      {/* Banner */}
      <div className="h-36 relative overflow-hidden bg-[#0a0a0b]">
        {banner_url ? (
          <img
            src={banner_url}
            alt={name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-80"
          />
        ) : (
          <div className="w-full h-full bg-dot-matrix bg-[#0f0f12] flex items-center justify-center">
            <Code2 className="w-12 h-12 text-[#facc15]/30" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#121215] via-transparent to-transparent"></div>

        {/* Status & Visibility Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {visibility === 'private' ? (
            <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/80 backdrop-blur-sm text-[#facc15] border border-[#facc15]/30">
              <Lock className="w-3 h-3" /> Private
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/80 backdrop-blur-sm text-emerald-300 border border-emerald-500/30">
              <Globe className="w-3 h-3" /> Public
            </span>
          )}

          {isLive && (
            <span className="flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#facc15] text-black shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping"></span> LIVE
            </span>
          )}
          {isUpcoming && (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#1f1f24] text-zinc-200 border border-[#2d2d35]">
              Upcoming
            </span>
          )}
          {isCompleted && (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#18181c] text-zinc-500 border border-[#27272e]">
              Completed
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-base font-bold text-white group-hover:text-[#facc15] transition-colors line-clamp-1 mb-1">
            {name}
          </h3>
          <p className="text-xs text-zinc-400 line-clamp-2 mb-4 leading-relaxed">
            {description}
          </p>

          {/* Languages */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {allowed_languages.map((lang) => (
              <span
                key={lang}
                className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-[#18181c] border border-[#27272e] text-zinc-300 font-semibold"
              >
                {lang}
              </span>
            ))}
          </div>
        </div>

        {/* Footer Stats & Button */}
        <div className="pt-4 border-t border-[#1f1f24] flex flex-col gap-3">
          {/* Capacity Progress Bar */}
          <div>
            <div className="flex justify-between items-center text-[11px] text-zinc-500 mb-1">
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3 text-zinc-500" /> {count} / {max_participants} joined
              </span>
              <span className="font-semibold text-zinc-300">{capacityPercent}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#1f1f24] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  capacityPercent >= 90 ? 'bg-rose-500' : 'bg-[#facc15]'
                }`}
                style={{ width: `${capacityPercent}%` }}
              ></div>
            </div>
          </div>

          <div className="flex items-center justify-between mt-1">
            <span className="text-xs text-zinc-500 truncate max-w-[150px]">
              By <span className="font-medium text-zinc-300">{organizer_name || 'Organizer'}</span>
            </span>

            {isOrganizer ? (
              <Link
                to={`/organizer/contests/${id}`}
                className="inline-flex items-center gap-1 text-xs font-bold px-3.5 py-1.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black shadow-sm transition-all"
              >
                Manage <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                to={`/contests/${id}`}
                className="inline-flex items-center gap-1 text-xs font-bold px-3.5 py-1.5 rounded-full bg-[#facc15] hover:bg-[#fde047] text-black shadow-sm transition-all"
              >
                View Contest <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
