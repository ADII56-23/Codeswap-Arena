import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserAvatar, AvatarPickerModal } from '../../components/AvatarLibrary';
import { User, Building, Code2, Save, CheckCircle2, AlertCircle, Mail, Camera } from 'lucide-react';

const LANGUAGES = ['python', 'javascript', 'cpp', 'java', 'c'];

export default function StudentProfile() {
  const { user, isStudent, updateStudentProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || user?.name || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferred_language || 'python');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelectAvatar = async (nextAvatar) => {
    setAvatar(nextAvatar);
    setAvatarModalOpen(false);
    if (!isStudent) return;
    setSavedMsg('');
    setErrorMsg('');
    try {
      await updateStudentProfile({ avatar: nextAvatar });
      setSavedMsg(nextAvatar ? 'Profile avatar updated!' : 'Profile avatar reset to initial.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save avatar.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isStudent) return;
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      await updateStudentProfile({
        full_name: fullName.trim(),
        institution: institution.trim(),
        preferred_language: preferredLanguage,
        bio: bio.trim(),
        avatar,
      });
      setSavedMsg('Student profile updated successfully.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
          Student Portal
        </span>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Student Profile</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Manage your student identity, default programming language, and contest bio.
        </p>
      </div>

      {!isStudent ? (
        <div className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#facc15]/15 border border-[#facc15]/30 flex items-center justify-center text-[#facc15]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Guest Contest Session</h2>
              <p className="text-xs text-zinc-400">
                You joined directly via Contest Code / PIN as <strong className="text-white">{user?.name}</strong> ({user?.participantCode || 'Team'}).
              </p>
            </div>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Want to save your profile, manage multiple contests, and keep your cross-contest history under a permanent account? Create a Student Account in seconds.
          </p>
          <Link
            to="/student/register"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs"
          >
            Create Permanent Student Account
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSave} className="bg-[#121215] rounded-3xl border border-[#27272e] p-6 sm:p-8 space-y-5">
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
                name={fullName || user?.name}
                size="lg"
                className="ring-2 ring-[#facc15]/40 group-hover:ring-[#facc15] transition-all"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#facc15] text-black flex items-center justify-center shadow-md border-2 border-[#121215] group-hover:scale-105 transition-transform">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
            <div>
              <h2 className="text-sm font-bold text-white">{fullName || user?.name || 'Student'}</h2>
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

          {savedMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
              Account Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0e0e11] border border-[#1f1f24] text-zinc-400 text-sm cursor-not-allowed"
              />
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
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-sm focus:outline-none focus:border-[#facc15]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
              College / Institution
            </label>
            <div className="relative">
              <Building className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Your college or organization"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-sm focus:outline-none focus:border-[#facc15]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
              Default Programming Language
            </label>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((lang) => (
                <button
                  type="button"
                  key={lang}
                  onClick={() => setPreferredLanguage(lang)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono uppercase font-bold border transition-all flex items-center gap-1.5 ${
                    preferredLanguage === lang
                      ? 'bg-[#facc15] border-[#facc15] text-black'
                      : 'bg-[#0a0a0b] border-[#27272e] text-zinc-400 hover:border-[#facc15]/50'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" /> {lang}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
              Bio / Skills
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Competitive programmer, bug hunter, Python/C++ enthusiast..."
              className="w-full p-3 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-xs focus:outline-none focus:border-[#facc15] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs flex items-center gap-2 shadow-md shadow-[#facc15]/15"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      <AvatarPickerModal
        open={avatarModalOpen}
        currentAvatar={avatar}
        onSelect={handleSelectAvatar}
        onClose={() => setAvatarModalOpen(false)}
        title="Choose Student Avatar"
      />
    </div>
  );
}
