import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { codeBlockApi, eventApi, roundApi } from '../../services/api';
import { formatRoundTitle } from '../../utils/roundLabel';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Loading from '../../components/Loading';
import { useCodeExecution } from '../../hooks/useCodeExecution';
import { Code2, Plus, Edit3, Trash2, Check, X, Shield, Send, Search, CheckCircle2 } from 'lucide-react';

const LANGUAGES = [
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'c', label: 'C' },
];

const STARTER_TEMPLATES = {
  python: `def solution():\n    pass\n\nif __name__ == '__main__':\n    pass\n`,
  javascript: `const fs = require('fs');\n\nfunction solution(input) {\n    return '';\n}\n\nconst raw = fs.readFileSync(0, 'utf-8').trim();\nconsole.log(solution(raw));\n`,
  cpp: `#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string s;\n    getline(cin, s);\n    cout << s << endl;\n    return 0;\n}\n`,
  java: `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (sc.hasNextLine()) {\n            String s = sc.nextLine();\n            System.out.println(s);\n        }\n        sc.close();\n    }\n}\n`,
  c: `#include <stdio.h>\n\nint main() {\n    char buf[1024];\n    if (fgets(buf, sizeof(buf), stdin) != NULL) {\n        printf("%s", buf);\n    }\n    return 0;\n}\n`,
};

export default function CodeLibrary() {
  const { id: eventId } = useParams();
  const navigate = useNavigate();
  const isGlobalLibrary = !eventId;

  const [challenges, setChallenges] = useState([]);
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [contestFilter, setContestFilter] = useState('all');
  const [bannerMsg, setBannerMsg] = useState('');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState(null);
  const [codeByLanguage, setCodeByLanguage] = useState({ ...STARTER_TEMPLATES });
  const [customEditedLangs, setCustomEditedLangs] = useState([]);
  const [formData, setFormData] = useState({
    event_id: eventId || '',
    title: '',
    description: '',
    language: 'python',
    difficulty: 'easy',
    original_code: STARTER_TEMPLATES.python,
    input_format: '',
    expected_output: '',
    time_limit_ms: 2000,
    marks: 100,
    test_cases: [
      { input_data: '', expected_output: '', is_hidden: false, marks: 10 },
      { input_data: '', expected_output: '', is_hidden: true, marks: 25 },
    ],
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    customInput,
    setCustomInput,
    execResult,
    isRunning,
    runCode,
    resetExecution,
  } = useCodeExecution();

  const handleRunLibraryCode = async () => {
    await runCode({
      language: formData.language,
      sourceCode: formData.original_code,
      stdin: customInput,
      codeBlockId: editingBlock?.id || null,
      eventId: eventId || formData.event_id || null,
    });
  };

  // Assign / Fetch to Contest & Students Modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assigningBlock, setAssigningBlock] = useState(null);
  const [targetEventId, setTargetEventId] = useState(eventId || '');
  const [targetRounds, setTargetRounds] = useState([]);
  const [targetRoundId, setTargetRoundId] = useState('');
  const [assignMode, setAssignMode] = useState('all_students'); // 'all_students' | 'unassigned_only' | 'library_only'
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignError, setAssignError] = useState('');

  const fetchChallenges = async () => {
    try {
      const [blocksRes, eventsRes] = await Promise.all([
        codeBlockApi.getCodeBlocks(eventId ? { event_id: eventId } : {}),
        eventApi.getMyEvents().catch(() => ({ success: false })),
      ]);
      if (blocksRes.success && blocksRes.data) {
        setChallenges(blocksRes.data.codeBlocks || []);
      }
      if (eventsRes?.success && eventsRes.data?.events) {
        setContests(eventsRes.data.events);
      }
    } catch (err) {
      console.error('Failed to fetch code library:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchChallenges();
  }, [eventId]);

  useEffect(() => {
    if (!assignModalOpen || !targetEventId) {
      setTargetRounds([]);
      setTargetRoundId('');
      return;
    }
    let cancelled = false;
    roundApi.getRounds(targetEventId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data?.rounds) {
        const list = res.data.rounds;
        setTargetRounds(list);
        const preferred = list.find((r) => r.status === 'preparation' || r.status === 'bug_introduction') || list[0];
        setTargetRoundId(preferred ? preferred.id : '');
      } else {
        setTargetRounds([]);
        setTargetRoundId('');
      }
    }).catch(() => {
      if (!cancelled) {
        setTargetRounds([]);
        setTargetRoundId('');
      }
    });
    return () => { cancelled = true; };
  }, [assignModalOpen, targetEventId]);

  const filteredChallenges = useMemo(() => {
    return challenges.filter((c) => {
      if (contestFilter === 'global' && c.event_id) return false;
      if (contestFilter !== 'all' && contestFilter !== 'global' && c.event_id !== contestFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matches =
          (c.title || '').toLowerCase().includes(q) ||
          (c.language || '').toLowerCase().includes(q) ||
          (c.event_name || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [challenges, contestFilter, searchTerm]);

  const openAssignModal = (block) => {
    setAssigningBlock(block);
    const defaultEventId = eventId || block.event_id || contests[0]?.id || '';
    setTargetEventId(defaultEventId);
    setAssignMode('all_students');
    setAssignError('');
    setAssignModalOpen(true);
  };

  const handleConfirmAssign = async (e) => {
    e.preventDefault();
    if (!targetEventId) {
      setAssignError('Please select a target contest.');
      return;
    }
    const assignStudents = assignMode !== 'library_only';
    if (assignStudents && !targetRoundId) {
      setAssignError('Please select a target round to assign students, or choose "Copy to Contest Library Only".');
      return;
    }

    setAssignSubmitting(true);
    setAssignError('');
    try {
      const res = await codeBlockApi.assignFromLibrary(assigningBlock.id, {
        event_id: targetEventId,
        round_id: assignStudents ? targetRoundId : null,
        assign_to_students: assignStudents,
        only_unassigned: assignMode === 'unassigned_only',
      });
      setAssignModalOpen(false);
      setBannerMsg(res.message || 'Challenge assigned successfully.');
      fetchChallenges();
    } catch (err) {
      setAssignError(err.message || 'Failed to assign challenge from library.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setEditingBlock(null);
    setCodeByLanguage({ ...STARTER_TEMPLATES });
    setCustomEditedLangs([]);
    setFormData({
      event_id: eventId || '',
      title: '',
      description: '',
      language: 'python',
      difficulty: 'easy',
      original_code: STARTER_TEMPLATES.python,
      input_format: '',
      expected_output: '',
      time_limit_ms: 2000,
      marks: 100,
      test_cases: [
        { input_data: '', expected_output: '', is_hidden: false, marks: 10 },
        { input_data: '', expected_output: '', is_hidden: true, marks: 25 },
      ],
    });
    setErrorMsg('');
    resetExecution('');
    setModalOpen(true);
  };

  const openEditModal = async (block) => {
    try {
      const res = await codeBlockApi.getCodeBlock(block.id);
      if (res.success && res.data) {
        setEditingBlock(block);
        const { codeBlock, testCases = [] } = res.data;
        const lang = (codeBlock.language || 'python').toLowerCase();
        setCodeByLanguage({
          ...STARTER_TEMPLATES,
          [lang]: codeBlock.original_code,
        });
        setCustomEditedLangs([lang]);
        setFormData({
          title: codeBlock.title,
          description: codeBlock.description,
          language: lang,
          difficulty: codeBlock.difficulty,
          original_code: codeBlock.original_code,
          input_format: codeBlock.input_format || '',
          expected_output: codeBlock.expected_output || '',
          time_limit_ms: codeBlock.time_limit_ms || 2000,
          marks: codeBlock.marks || 100,
          test_cases: testCases.length > 0 ? testCases : [{ input_data: '', expected_output: '', is_hidden: false, marks: 10 }],
        });
        setErrorMsg('');
        resetExecution(testCases?.[0]?.input_data || '');
        setModalOpen(true);
      }
    } catch (err) {
      alert(err.message || 'Failed to load challenge details.');
    }
  };

  const handleLanguageSwitch = (newLang) => {
    const prevLang = formData.language;
    if (newLang === prevLang) return;

    const updatedMap = {
      ...codeByLanguage,
      [prevLang]: formData.original_code,
    };
    setCodeByLanguage(updatedMap);

    const nextCode = updatedMap[newLang] !== undefined ? updatedMap[newLang] : (STARTER_TEMPLATES[newLang] || '');
    setFormData((prev) => ({
      ...prev,
      language: newLang,
      original_code: nextCode,
    }));
  };

  const handleCodeChange = (code) => {
    const lang = formData.language;
    setCodeByLanguage((prev) => ({ ...prev, [lang]: code }));
    setFormData((prev) => ({ ...prev, original_code: code }));

    const isDefaultTemplate = (code || '').trim() === (STARTER_TEMPLATES[lang] || '').trim();
    if (!isDefaultTemplate && (code || '').trim().length > 0) {
      setCustomEditedLangs((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
    }
  };

  const handleAddTestCase = () => {
    setFormData({
      ...formData,
      test_cases: [...formData.test_cases, { input_data: '', expected_output: '', is_hidden: true, marks: 10 }],
    });
  };

  const handleRemoveTestCase = (index) => {
    setFormData({
      ...formData,
      test_cases: formData.test_cases.filter((_, i) => i !== index),
    });
  };

  const handleTestCaseChange = (index, field, value) => {
    const updated = [...formData.test_cases];
    updated[index] = { ...updated[index], [field]: value };
    setFormData({ ...formData, test_cases: updated });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const targetEvent = eventId || formData.event_id || null;
      if (editingBlock) {
        await codeBlockApi.updateCodeBlock(editingBlock.id, { ...formData, event_id: editingBlock.event_id || targetEvent });
      } else {
        const latestMap = { ...codeByLanguage, [formData.language]: formData.original_code };
        const langsToSave = customEditedLangs.length > 0 ? customEditedLangs : [formData.language];
        const variants = langsToSave
          .map((lang) => ({ language: lang, original_code: latestMap[lang] }))
          .filter((v) => v.original_code && v.original_code.trim());

        await codeBlockApi.createCodeBlock({
          ...formData,
          language: variants[0]?.language || formData.language,
          original_code: variants[0]?.original_code || formData.original_code,
          variants: variants.length > 1 ? variants : undefined,
          event_id: targetEvent,
        });
      }
      setModalOpen(false);
      fetchChallenges();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save challenge.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (blockId) => {
    if (!window.confirm('Remove this code challenge from the library? Pending assignments using it will also be cleared.')) return;
    try {
      const res = await codeBlockApi.deleteCodeBlock(blockId);
      if (res?.message) setBannerMsg(res.message);
      fetchChallenges();
    } catch (err) {
      alert(err.message || 'Failed to delete challenge.');
    }
  };

  if (loading) return <Loading message="Loading challenge library..." />;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Code Challenge Library</h1>
          <p className="text-xs text-zinc-400 mt-1">
            {isGlobalLibrary
              ? 'Manage all reusable code blocks and assign challenges directly to students in any contest'
              : 'Original code blocks and hidden test cases for participant bug introduction and debugging'}
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs shadow-md shadow-[#facc15]/15 transition-all shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> New Code Challenge
        </button>
      </div>

      {bannerMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{bannerMsg}</span>
          </div>
          <div className="flex items-center gap-2">
            {targetEventId && (
              <button
                type="button"
                onClick={() => navigate(`/organizer/contests/${targetEventId}/assignments`)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-semibold"
              >
                View Assignments
              </button>
            )}
            <button type="button" onClick={() => setBannerMsg('')} className="text-emerald-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {isGlobalLibrary && (
        <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search challenges by title or language..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15]"
            />
          </div>
          <select
            value={contestFilter}
            onChange={(e) => setContestFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs font-medium text-zinc-200 focus:outline-none focus:border-[#facc15]"
          >
            <option value="all">All Challenges ({challenges.length})</option>
            <option value="global">Global / Unlinked Library</option>
            {contests.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Challenges Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredChallenges.length === 0 ? (
          <div className="col-span-full bg-[#121215] rounded-3xl border border-[#27272e] p-12 text-center">
            <Code2 className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-zinc-100">No Challenges Found</h3>
            <p className="text-xs text-zinc-400 mt-1 mb-4">
              Add your first programming challenge with original code and test cases.
            </p>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-[#facc15] text-black font-bold text-xs"
            >
              Add Challenge
            </button>
          </div>
        ) : (
          filteredChallenges.map((c) => (
            <div
              key={c.id}
              className="bg-[#121215] rounded-2xl border border-[#27272e] p-5 shadow-sm hover:border-[#facc15]/35 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                      {c.language}
                    </span>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e]">
                      {(c.original_code || '').split('\n').length} lines
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      c.difficulty === 'easy'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : c.difficulty === 'medium'
                        ? 'bg-[#facc15]/15 text-[#facc15]'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {c.difficulty}
                  </span>
                </div>

                <h3 className="text-base font-bold text-white line-clamp-1 mb-1">{c.title}</h3>
                {isGlobalLibrary && (
                  <p className="text-[11px] font-medium text-[#facc15]/80 mb-1.5 truncate">
                    {c.event_name ? `Contest: ${c.event_name}` : 'Standalone Library'}
                  </p>
                )}
                <p className="text-xs text-zinc-400 line-clamp-3 mb-4 leading-relaxed">{c.description}</p>
              </div>

              <div className="pt-3 border-t border-[#1f1f24] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-zinc-400">
                    <strong className="text-zinc-100">{c.total_test_cases || 0}</strong> Test Cases ({c.hidden_test_cases || 0} hidden)
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(c)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-[#facc15] hover:bg-[#facc15]/10 transition-colors"
                      title="Edit Challenge"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                      title="Delete Challenge"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openAssignModal(c)}
                  disabled={contests.length === 0}
                  className="w-full py-2 px-3 rounded-xl bg-[#18181c] hover:bg-[#facc15] hover:text-black disabled:opacity-40 text-[#facc15] border border-[#27272e] hover:border-[#facc15] text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Send className="w-3.5 h-3.5" /> Assign to Students
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Assign / Fetch Challenge to Contest & Students Modal */}
      {assignModalOpen && assigningBlock && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-lg w-full p-6 sm:p-7 relative">
            <button
              onClick={() => setAssignModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">Assign Challenge from Library</h3>
            <p className="text-xs text-zinc-400 mb-4">
              Send <span className="text-[#facc15] font-semibold">{assigningBlock.title}</span> ({assigningBlock.language.toUpperCase()}) into a contest and assign it to participating students.
            </p>

            {assignError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 text-rose-300 text-xs border border-rose-500/30">
                {assignError}
              </div>
            )}

            <form onSubmit={handleConfirmAssign} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Target Contest *
                </label>
                <select
                  value={targetEventId}
                  onChange={(e) => setTargetEventId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white focus:outline-none focus:border-[#facc15]"
                >
                  <option value="">-- Select Contest --</option>
                  {contests.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name} ({ev.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Assignment Action
                </label>
                <select
                  value={assignMode}
                  onChange={(e) => setAssignMode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white focus:outline-none focus:border-[#facc15]"
                >
                  <option value="all_students">Fetch & Assign to All Active Students in Round</option>
                  <option value="unassigned_only">Fetch & Assign to Unassigned Students Only</option>
                  <option value="library_only">Copy to Contest Code Library Only</option>
                </select>
              </div>

              {assignMode !== 'library_only' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Target Round *
                  </label>
                  {targetRounds.length === 0 ? (
                    <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-xl p-2.5">
                      No rounds found for this contest. You can still copy it to the contest library first.
                    </p>
                  ) : (
                    <select
                      value={targetRoundId}
                      onChange={(e) => setTargetRoundId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white focus:outline-none focus:border-[#facc15]"
                    >
                      {targetRounds.map((r) => (
                        <option key={r.id} value={r.id}>
                          {formatRoundTitle(r)} ({r.status})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#1f1f24]">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {assignSubmitting ? 'Assigning...' : assignMode === 'library_only' ? 'Fetch to Contest' : 'Fetch & Assign to Students'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Challenge Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-4xl w-full p-6 sm:p-8 relative max-h-[90vh] flex flex-col">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">
              {editingBlock ? 'Edit Code Challenge' : 'New Code Challenge'}
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Enter original source code and configure public & hidden test cases for automated scoring.
            </p>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 text-rose-300 text-xs border border-rose-500/30">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4 pr-1">
              {isGlobalLibrary && !editingBlock && (
                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                    Assign to Contest (Optional)
                  </label>
                  <select
                    value={formData.event_id || ''}
                    onChange={(e) => setFormData({ ...formData, event_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white focus:outline-none focus:border-[#facc15]"
                  >
                    <option value="">Standalone Reusable Library (All Contests)</option>
                    {contests.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                    Challenge Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Reverse Linked List in Pairs"
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                    Language *
                  </label>
                  <select
                    value={formData.language}
                    onChange={(e) => handleLanguageSwitch(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white font-mono uppercase focus:outline-none focus:border-[#facc15]"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>{l.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
                  Problem Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detail the algorithm, constraints, and instructions..."
                  className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#facc15] resize-none font-sans"
                />
              </div>

              {/* Monaco Editor for Original Code */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Original Source Code (~40 Lines Recommended) *
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!editingBlock && (
                      <div className="flex flex-wrap items-center gap-1">
                        {LANGUAGES.map((l) => {
                          const isCurrent = formData.language === l.id;
                          const hasCustom = customEditedLangs.includes(l.id);
                          return (
                            <button
                              type="button"
                              key={l.id}
                              onClick={() => handleLanguageSwitch(l.id)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-mono uppercase font-bold border transition-all ${
                                isCurrent
                                  ? 'bg-[#facc15] text-black font-bold border-[#facc15]'
                                  : hasCustom
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-300'
                                  : 'bg-[#0e0e11] text-zinc-400 border-[#27272e] hover:bg-[#18181c]'
                              }`}
                              title={hasCustom ? `${l.label} code added` : `Switch editor to ${l.label}`}
                            >
                              {l.label}{hasCustom ? ' ✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e]">
                      {(formData.original_code || '').split('\n').length} lines
                    </span>
                  </div>
                </div>
                <CodeEditor
                  value={formData.original_code}
                  onChange={handleCodeChange}
                  language={formData.language}
                  onLanguageChange={!editingBlock ? handleLanguageSwitch : undefined}
                  height="260px"
                  title="Original Solution"
                  onRun={handleRunLibraryCode}
                  isRunning={isRunning}
                />

                <div className="mt-3">
                  <OutputPanel
                    stdout={execResult?.stdout}
                    stderr={execResult?.stderr}
                    compileOutput={execResult?.compile_output}
                    status={execResult?.status}
                    executionTimeMs={execResult?.execution_time_ms}
                    engine={execResult?.engine}
                    runId={execResult?.run_id}
                    customInput={customInput}
                    onCustomInputChange={setCustomInput}
                    isRunning={isRunning}
                    onRun={handleRunLibraryCode}
                  />
                </div>
              </div>

              {/* Test Cases Manager */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Automated Test Cases
                  </label>
                  <button
                    type="button"
                    onClick={handleAddTestCase}
                    className="text-xs font-semibold text-[#facc15] hover:text-[#facc15] flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Test Case
                  </button>
                </div>

                <div className="space-y-3">
                  {formData.test_cases.map((tc, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl border border-[#27272e] bg-[#0e0e11] space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-zinc-300">Test Case #{idx + 1}</span>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 cursor-pointer text-zinc-400">
                            <input
                              type="checkbox"
                              checked={tc.is_hidden}
                              onChange={(e) => handleTestCaseChange(idx, 'is_hidden', e.target.checked)}
                              className="rounded text-[#facc15]"
                            />
                            <Shield className="w-3 h-3 text-amber-500" /> Hidden Test
                          </label>
                          {formData.test_cases.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTestCase(idx)}
                              className="text-zinc-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                        <div>
                          <span className="text-[10px] text-zinc-500 font-sans block mb-0.5">Standard Input:</span>
                          <textarea
                            rows={2}
                            value={tc.input_data}
                            onChange={(e) => handleTestCaseChange(idx, 'input_data', e.target.value)}
                            placeholder="Input stdin..."
                            className="w-full p-2 rounded-lg border border-[#27272e] bg-[#121215] resize-none text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-zinc-500 font-sans block mb-0.5">Expected Output:</span>
                          <textarea
                            rows={2}
                            value={tc.expected_output}
                            onChange={(e) => handleTestCaseChange(idx, 'expected_output', e.target.value)}
                            placeholder="Expected stdout..."
                            className="w-full p-2 rounded-lg border border-[#27272e] bg-[#121215] resize-none text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-[#1f1f24]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs font-semibold shadow-md shadow-[#facc15]/15"
                >
                  {isSubmitting ? 'Saving...' : 'Save Challenge to Library'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
