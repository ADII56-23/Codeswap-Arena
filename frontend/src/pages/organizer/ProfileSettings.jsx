import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserAvatar, AvatarPickerModal } from '../../components/AvatarLibrary';
import { User, Mail, Building, CheckCircle2, AlertCircle, Camera, Save } from 'lucide-react';

export default function ProfileSettings() {
  const { user, updateOrganizerProfile } = useAuth();
  const [name, setName] = useState(user?.full_name || user?.name || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelectAvatar = async (nextAvatar) => {
    setAvatar(nextAvatar);
    setAvatarModalOpen(false);
    setSavedMsg('');
    setErrorMsg('');
    try {
      await updateOrganizerProfile({ avatar: nextAvatar });
      setSavedMsg(nextAvatar ? 'Organizer avatar updated!' : 'Organizer avatar reset to initial.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save avatar.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      await updateOrganizerProfile({
        full_name: name.trim(),
        organization: organization.trim(),
        bio: bio.trim(),
        avatar,
      });
      setSavedMsg('Profile updated successfully!');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update organizer profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
          Organizer Portal
        </span>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Organizer Profile</h1>
        <p className="text-xs text-zinc-400 mt-1">Manage your public organizer profile, avatar, and organization details</p>
      </div>

      {savedMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/35 border border-emerald-500/25 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 shadow-sm space-y-5">
        {/* Clickable Profile Logo / Avatar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#1f1f24]">
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            className="relative group self-start rounded-full focus:outline-none"
            title="Click to choose avatar"
          >
            <UserAvatar
              avatarId={avatar}
              name={name || user?.full_name}
              size="lg"
              className="ring-2 ring-[#facc15]/40 group-hover:ring-[#facc15] transition-all"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#facc15] text-black flex items-center justify-center shadow-md border-2 border-[#121215] group-hover:scale-105 transition-transform">
              <Camera className="w-3.5 h-3.5" />
            </span>
          </button>
          <div>
            <h2 className="text-sm font-bold text-white">{name || user?.full_name || 'Organizer'}</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Click your profile logo to pick a gaming or Pokémon avatar.
            </p>
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#18181c] hover:bg-[#222229] border border-[#27272e] text-[11px] font-semibold text-[#facc15] transition-colors"
            >
              <Camera className="w-3 h-3" /> Choose Avatar
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
            Full Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-sm focus:outline-none focus:border-[#facc15]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#27272e] text-sm bg-[#0e0e11] text-zinc-400 cursor-not-allowed"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
            Organization / University
          </label>
          <div className="relative">
            <Building className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="e.g. Metro State University ACM"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-sm focus:outline-none focus:border-[#facc15]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
            Biography / Credentials
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell participants about your coding background and competition hosting..."
            className="w-full p-3 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-sm focus:outline-none focus:border-[#facc15] resize-none font-sans"
          />
        </div>

        <div className="flex justify-end pt-4 border-t border-[#1f1f24]">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs shadow-md shadow-[#facc15]/15 inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      <AvatarPickerModal
        open={avatarModalOpen}
        currentAvatar={avatar}
        onSelect={handleSelectAvatar}
        onClose={() => setAvatarModalOpen(false)}
        title="Choose Organizer Avatar"
      />
    </div>
  );
}
