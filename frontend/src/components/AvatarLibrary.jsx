import React, { useState } from 'react';
import { X, Sparkles, Gamepad2, Check, RotateCcw } from 'lucide-react';

export const AVATAR_OPTIONS = [
  // --- Gaming & Developer Flat-Vector Avatars (matching image 2 style) ---
  {
    id: 'sun-spark',
    label: 'Sunny Spark',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#FACC15" />
        <polygon points="32,10 39,21 25,21" fill="#1E293B" />
        <circle cx="24" cy="34" r="3" fill="#1E293B" />
        <circle cx="40" cy="34" r="3" fill="#1E293B" />
        <circle cx="20" cy="39" r="3.5" fill="#F97316" opacity="0.65" />
        <circle cx="44" cy="39" r="3.5" fill="#F97316" opacity="0.65" />
        <path d="M27 40 Q32 45 37 40" stroke="#1E293B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'bearded-dev',
    label: 'Senior Dev',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#1E293B" />
        <circle cx="19" cy="33" r="4" fill="#FDBA74" />
        <circle cx="45" cy="33" r="4" fill="#FDBA74" />
        <rect x="20" y="18" width="24" height="28" rx="12" fill="#FED7AA" />
        <path d="M19 25 Q22 10 35 10 L38 15 Q45 16 45 25 L43 22 Q32 18 21 23 Z" fill="#0F172A" />
        <path d="M20 35 Q20 49 32 51 Q44 49 44 35 L40 37 Q32 34 24 37 Z" fill="#0F172A" />
        <circle cx="27" cy="30" r="2.2" fill="#0F172A" />
        <circle cx="37" cy="30" r="2.2" fill="#0F172A" />
        <rect x="29" y="40" width="6" height="2.2" rx="1.1" fill="#FED7AA" />
      </svg>
    ),
  },
  {
    id: 'crimson-visor',
    label: 'Visor Knight',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#10B981" />
        <path d="M18 26 Q32 10 46 26 L40 50 Q32 54 24 50 Z" fill="#B91C1C" />
        <path d="M22 25 L42 25 L40 34 Q32 38 24 34 Z" fill="#FCA5A5" />
        <path d="M25 27 L39 27 L37 31 L27 31 Z" fill="#1E293B" />
        <rect x="26" y="16" width="12" height="5" rx="2.5" fill="#F8FAFC" />
      </svg>
    ),
  },
  {
    id: 'pixel-bot',
    label: 'Cyber Bot',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#6366F1" />
        <circle cx="32" cy="34" r="20" fill="#4338CA" />
        <rect x="29" y="12" width="6" height="10" rx="2" fill="#E0E7FF" />
        <rect x="27" y="15" width="10" height="4" rx="2" fill="#E0E7FF" />
        <circle cx="25" cy="32" r="5.5" fill="#EEF2FF" />
        <circle cx="39" cy="32" r="5.5" fill="#EEF2FF" />
        <circle cx="26" cy="32" r="2" fill="#1E1B4B" />
        <circle cx="38" cy="32" r="2" fill="#1E1B4B" />
        <rect x="24" y="42" width="16" height="3.5" rx="1.7" fill="#A5B4FC" />
      </svg>
    ),
  },
  {
    id: 'headset-pro',
    label: 'Streamer Pro',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#0EA5E9" />
        <path d="M15 34 A17 17 0 0 1 49 34" stroke="#0F172A" strokeWidth="5" fill="none" />
        <rect x="19" y="21" width="26" height="26" rx="12" fill="#FED7AA" />
        <path d="M19 25 Q32 16 45 25 L43 21 Q32 13 21 21 Z" fill="#F59E0B" />
        <rect x="13" y="29" width="7" height="13" rx="3.5" fill="#38BDF8" />
        <rect x="44" y="29" width="7" height="13" rx="3.5" fill="#38BDF8" />
        <circle cx="27" cy="33" r="2.2" fill="#0F172A" />
        <circle cx="37" cy="33" r="2.2" fill="#0F172A" />
        <path d="M47 41 L47 49 L35 49" stroke="#1E293B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cap-gamer',
    label: 'Esports Ace',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#0F766E" />
        <path d="M18 52 Q32 42 46 52 L46 64 L18 64 Z" fill="#14B8A6" />
        <rect x="21" y="22" width="22" height="24" rx="10" fill="#FED7AA" />
        <path d="M19 24 A13 13 0 0 1 45 24 Z" fill="#DC2626" />
        <circle cx="32" cy="18" r="3" fill="#FFFFFF" />
        <rect x="15" y="25" width="6" height="13" rx="3" fill="#1E293B" />
        <rect x="43" y="25" width="6" height="13" rx="3" fill="#1E293B" />
        <circle cx="27" cy="32" r="2" fill="#0F172A" />
        <circle cx="37" cy="32" r="2" fill="#0F172A" />
        <path d="M29 38 Q32 41 35 38" stroke="#EA580C" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'arcade-pad',
    label: 'Controller X',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#1E1B4B" />
        <line x1="32" y1="12" x2="32" y2="23" stroke="#94A3B8" strokeWidth="2.5" />
        <circle cx="32" cy="11" r="2.5" fill="#FACC15" />
        <rect x="13" y="23" width="38" height="22" rx="11" fill="#3B82F6" />
        <circle cx="23" cy="34" r="6" fill="#FACC15" />
        <rect x="22" y="30" width="2" height="8" rx="1" fill="#1E293B" />
        <rect x="19" y="33" width="8" height="2" rx="1" fill="#1E293B" />
        <circle cx="40" cy="30" r="2" fill="#F97316" />
        <circle cx="44" cy="34" r="2" fill="#FACC15" />
        <circle cx="36" cy="34" r="2" fill="#22C55E" />
        <circle cx="40" cy="38" r="2" fill="#EF4444" />
      </svg>
    ),
  },
  {
    id: 'retro-handheld',
    label: 'Retro Pocket',
    category: 'gaming',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#312E81" />
        <rect x="18" y="13" width="28" height="38" rx="5" fill="#64748B" />
        <rect x="21" y="17" width="22" height="16" rx="2.5" fill="#5EEAD4" />
        <rect x="18" y="38" width="28" height="10" fill="#FACC15" />
        <circle cx="25" cy="43" r="2.2" fill="#1E293B" />
        <circle cx="39" cy="43" r="2.2" fill="#EF4444" />
      </svg>
    ),
  },

  // --- Pokémon Flat-Vector Avatars ---
  {
    id: 'pikachu',
    label: 'Pikachu',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#FEF08A" />
        <polygon points="15,8 25,22 14,26" fill="#FACC15" />
        <polygon points="15,8 20,15 15,17" fill="#1E293B" />
        <polygon points="49,8 50,26 39,22" fill="#FACC15" />
        <polygon points="49,8 49,17 44,15" fill="#1E293B" />
        <circle cx="32" cy="36" r="18" fill="#FACC15" />
        <circle cx="24" cy="33" r="3" fill="#1E293B" />
        <circle cx="40" cy="33" r="3" fill="#1E293B" />
        <circle cx="23" cy="32" r="1" fill="#FFFFFF" />
        <circle cx="39" cy="32" r="1" fill="#FFFFFF" />
        <circle cx="19" cy="40" r="3.8" fill="#EF4444" />
        <circle cx="45" cy="40" r="3.8" fill="#EF4444" />
        <polygon points="31,37 33,37 32,38.5" fill="#1E293B" />
        <path d="M27 41 Q30 44 32 41 Q34 44 37 41" stroke="#1E293B" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'bulbasaur',
    label: 'Bulbasaur',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#134E4A" />
        <path d="M20 26 Q32 10 44 26 Z" fill="#15803D" />
        <polygon points="17,22 24,25 18,32" fill="#2DD4BF" />
        <polygon points="47,22 46,32 40,25" fill="#2DD4BF" />
        <ellipse cx="32" cy="38" rx="18" ry="15" fill="#2DD4BF" />
        <circle cx="24" cy="31" r="2.2" fill="#0F766E" />
        <circle cx="41" cy="29" r="1.8" fill="#0F766E" />
        <ellipse cx="24" cy="38" rx="3.2" ry="3.8" fill="#DC2626" />
        <ellipse cx="40" cy="38" rx="3.2" ry="3.8" fill="#DC2626" />
        <circle cx="24" cy="38" r="1.4" fill="#FFFFFF" />
        <circle cx="40" cy="38" r="1.4" fill="#FFFFFF" />
        <path d="M25 45 Q32 49 39 45" stroke="#0F172A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'charmander',
    label: 'Charmander',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#7C2D12" />
        <path d="M48 15 Q54 21 48 27 Q44 22 48 15 Z" fill="#FACC15" />
        <circle cx="32" cy="35" r="17" fill="#F97316" />
        <ellipse cx="24" cy="34" rx="3.2" ry="4" fill="#0F172A" />
        <ellipse cx="40" cy="34" rx="3.2" ry="4" fill="#0F172A" />
        <circle cx="24" cy="32.5" r="1.3" fill="#38BDF8" />
        <circle cx="40" cy="32.5" r="1.3" fill="#38BDF8" />
        <circle cx="29" cy="39" r="1" fill="#7C2D12" />
        <circle cx="35" cy="39" r="1" fill="#7C2D12" />
        <path d="M24 43 Q32 48 40 43" stroke="#7C2D12" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'squirtle',
    label: 'Squirtle',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#0C4A6E" />
        <circle cx="32" cy="35" r="17" fill="#38BDF8" />
        <polygon points="16,29 29,29 26,37 19,37" fill="#0F172A" />
        <polygon points="35,29 48,29 45,37 38,37" fill="#0F172A" />
        <rect x="28" y="30" width="8" height="2.5" fill="#0F172A" />
        <line x1="19" y1="31" x2="23" y2="35" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="38" y1="31" x2="42" y2="35" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M25 43 Q32 48 39 43" stroke="#0C4A6E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'gengar',
    label: 'Gengar',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#2E1065" />
        <polygon points="15,15 26,23 17,31" fill="#7C3AED" />
        <polygon points="49,15 47,31 38,23" fill="#7C3AED" />
        <polygon points="32,12 36,22 28,22" fill="#7C3AED" />
        <circle cx="32" cy="37" r="18" fill="#7C3AED" />
        <polygon points="20,30 29,34 21,36" fill="#EF4444" />
        <polygon points="44,30 43,36 35,34" fill="#EF4444" />
        <path d="M21 41 Q32 49 43 41 Q32 44 21 41 Z" fill="#FFFFFF" />
        <line x1="27" y1="42" x2="27" y2="46" stroke="#2E1065" strokeWidth="1.3" />
        <line x1="32" y1="43" x2="32" y2="46.5" stroke="#2E1065" strokeWidth="1.3" />
        <line x1="37" y1="42" x2="37" y2="46" stroke="#2E1065" strokeWidth="1.3" />
      </svg>
    ),
  },
  {
    id: 'eevee',
    label: 'Eevee',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#78350F" />
        <ellipse cx="20" cy="18" rx="5" ry="12" transform="rotate(-22 20 18)" fill="#D97706" />
        <ellipse cx="44" cy="18" rx="5" ry="12" transform="rotate(22 44 18)" fill="#D97706" />
        <ellipse cx="32" cy="49" rx="16" ry="7" fill="#FEF3C7" />
        <circle cx="32" cy="36" r="15" fill="#D97706" />
        <ellipse cx="25" cy="35" rx="2.6" ry="3.4" fill="#1E293B" />
        <ellipse cx="39" cy="35" rx="2.6" ry="3.4" fill="#1E293B" />
        <circle cx="25" cy="33.8" r="1" fill="#FFFFFF" />
        <circle cx="39" cy="33.8" r="1" fill="#FFFFFF" />
        <polygon points="31,39 33,39 32,40.5" fill="#1E293B" />
        <path d="M28 42 Q32 45 36 42" stroke="#78350F" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'snorlax',
    label: 'Snorlax',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#0F172A" />
        <polygon points="16,14 25,22 15,28" fill="#115E59" />
        <polygon points="48,14 49,28 39,22" fill="#115E59" />
        <circle cx="32" cy="36" r="18" fill="#115E59" />
        <ellipse cx="32" cy="39" rx="14" ry="12" fill="#FEF3C7" />
        <line x1="21" y1="36" x2="28" y2="36" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="36" y1="36" x2="43" y2="36" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M27 43 L37 43" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        <polygon points="28,43 30,43 29,40.5" fill="#FFFFFF" />
        <polygon points="34,43 36,43 35,40.5" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'pokeball',
    label: 'Poké Ball',
    category: 'pokemon',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" rx="32" fill="#18181B" />
        <path d="M12 32 A20 20 0 0 1 52 32 Z" fill="#EF4444" />
        <path d="M12 32 A20 20 0 0 0 52 32 Z" fill="#F8FAFC" />
        <rect x="11" y="29.5" width="42" height="5" fill="#18181B" />
        <circle cx="32" cy="32" r="7.5" fill="#18181B" />
        <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
      </svg>
    ),
  },
];

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-20 h-20 text-2xl',
};

export function UserAvatar({ avatarId, name = 'User', size = 'md', className = '' }) {
  const matched = AVATAR_OPTIONS.find((a) => a.id === avatarId);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (matched) {
    return (
      <div className={`${sizeClass} rounded-full overflow-hidden shrink-0 select-none ${className}`}>
        {matched.renderSvg()}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-[#18181c] text-[#facc15] border border-[#facc15]/40 flex items-center justify-center font-extrabold uppercase shrink-0 select-none ${className}`}
    >
      {String(name || 'U').charAt(0)}
    </div>
  );
}

export function AvatarPickerModal({
  open,
  currentAvatar,
  onSelect,
  onClose,
  title = 'Choose Profile Avatar',
}) {
  const [filter, setFilter] = useState('all');

  if (!open) return null;

  const visibleAvatars =
    filter === 'all' ? AVATAR_OPTIONS : AVATAR_OPTIONS.filter((a) => a.category === filter);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#121215] rounded-2xl sm:rounded-3xl border border-[#27272e] shadow-2xl max-w-xl w-full p-5 sm:p-6 relative my-6 space-y-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-[#18181c]"
          aria-label="Close avatar picker"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="pr-8">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#facc15] flex items-center gap-1.5 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> Profile Identity
          </span>
          <h3 className="text-lg font-extrabold text-white">{title}</h3>
          <p className="text-xs text-zinc-400 mt-1">
            Pick a gaming or Pokémon avatar for your profile and top navbar badge.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All Avatars (${AVATAR_OPTIONS.length})` },
            { id: 'gaming', label: 'Gaming & Dev' },
            { id: 'pokemon', label: 'Pokémon' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all inline-flex items-center gap-1.5 ${
                filter === tab.id
                  ? 'bg-[#facc15] border-[#facc15] text-black'
                  : 'bg-[#18181c] border-[#27272e] text-zinc-300 hover:border-[#facc15]/40'
              }`}
            >
              {tab.id === 'gaming' && <Gamepad2 className="w-3.5 h-3.5" />}
              {tab.id === 'pokemon' && <Sparkles className="w-3.5 h-3.5" />}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Avatar Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-[55vh] overflow-y-auto pr-1">
          {visibleAvatars.map((item) => {
            const isSelected = currentAvatar === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`group relative flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-[#facc15]/15 border-[#facc15] shadow-md shadow-[#facc15]/10'
                    : 'bg-[#0e0e11] border-[#27272e] hover:border-[#facc15]/50 hover:bg-[#18181c]'
                }`}
              >
                {isSelected && (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#facc15] text-black flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                )}
                <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-black/40 group-hover:scale-105 transition-transform">
                  {item.renderSvg()}
                </div>
                <span className="text-[11px] font-semibold text-zinc-200 truncate w-full text-center">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#1f1f24]">
          <button
            type="button"
            onClick={() => onSelect('')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-300 border border-[#27272e] text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset to Initial
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
