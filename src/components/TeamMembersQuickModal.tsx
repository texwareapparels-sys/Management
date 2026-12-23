import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit,
  Eye,
  EyeOff,
  Loader2,
  Save,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { WebsiteContentSettings, WebsiteTeamMember } from '../types';
import { DEFAULT_WEBSITE_CONTENT } from '../lib/websiteDefaults';
import { saveWebsiteContent, subscribeWebsiteContent } from '../lib/firebase';
import { compressImageFile } from '../lib/imageUtils';
import { toBengaliNumber } from '../lib/utils';

interface TeamMembersQuickModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string) => void;
}

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-[13px] text-slate-900 transition';

const LABEL_CLASS = 'block text-[12px] font-bold text-slate-700 mb-1';

export const TeamMembersQuickModal: React.FC<TeamMembersQuickModalProps> = ({
  isOpen,
  onClose,
  showToast,
}) => {
  const [content, setContent] = useState<WebsiteContentSettings>(DEFAULT_WEBSITE_CONTENT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeWebsiteContent((loaded) => {
      setContent(loaded);
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const teamMembers = content.teamMembers || [];

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setRole('');
    setDepartment('');
    setPhone('');
    setEmail('');
    setBio('');
    setPhotoUrl('');
    setFormError('');
  };

  const handleClose = () => {
    resetForm();
    setDeleteConfirmId(null);
    onClose();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 560, 600, 0.78, 85 * 1024);
      setPhotoUrl(dataUrl);
      showToast('✓ সদস্যের ছবি প্রস্তুত হয়েছে');
    } catch {
      showToast('ছবি প্রসেস করতে সমস্যা হয়েছে। ছোট আকারের ছবি চেষ্টা করুন।');
    } finally {
      setIsUploading(false);
    }
  };

  const persistMembers = async (nextMembers: WebsiteTeamMember[], successMsg: string) => {
    setIsSaving(true);
    try {
      const nextContent: WebsiteContentSettings = {
        ...content,
        showTeamSection: true,
        teamMembers: nextMembers,
      };
      await saveWebsiteContent(nextContent);
      setContent(nextContent);
      showToast(successMsg);
      return true;
    } catch {
      showToast('সংরক্ষণ করতে সমস্যা হয়েছে, আবার চেষ্টা করুন।');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const cleanName = name.trim();
    const cleanRole = role.trim();
    if (!cleanName || !cleanRole) {
      setFormError('অনুগ্রহ করে সদস্যের নাম এবং পদবী লিখুন।');
      return;
    }

    let nextMembers: WebsiteTeamMember[];
    if (editingId) {
      nextMembers = teamMembers.map((m) =>
        m.id === editingId
          ? {
              ...m,
              name: cleanName,
              role: cleanRole,
              department: department.trim(),
              phone: phone.trim(),
              email: email.trim(),
              bio: bio.trim(),
              photoUrl,
            }
          : m
      );
    } else {
      const newMember: WebsiteTeamMember = {
        id: `tm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        role: cleanRole,
        department: department.trim(),
        phone: phone.trim(),
        email: email.trim(),
        bio: bio.trim(),
        photoUrl,
        hidden: false,
      };
      nextMembers = [...teamMembers, newMember];
    }

    const ok = await persistMembers(
      nextMembers,
      editingId
        ? '✓ সদস্যের তথ্য আপডেট হয়ে ওয়েবসাইটে লাইভ হয়েছে'
        : '✓ নতুন সদস্য যুক্ত হয়ে ওয়েবসাইটে লাইভ হয়েছে'
    );
    if (ok) {
      resetForm();
    }
  };

  const handleStartEdit = (member: WebsiteTeamMember) => {
    setEditingId(member.id);
    setName(member.name || '');
    setRole(member.role || '');
    setDepartment(member.department || '');
    setPhone(member.phone || '');
    setEmail(member.email || '');
    setBio(member.bio || '');
    setPhotoUrl(member.photoUrl || '');
    setFormError('');
    setDeleteConfirmId(null);
  };

  const handleToggleHide = async (member: WebsiteTeamMember) => {
    const nextMembers = teamMembers.map((m) =>
      m.id === member.id ? { ...m, hidden: !m.hidden } : m
    );
    await persistMembers(
      nextMembers,
      member.hidden
        ? '✓ সদস্যকে ওয়েবসাইটে আবার দেখানো হচ্ছে'
        : '✓ সদস্যকে ওয়েবসাইট থেকে হাইড করা হয়েছে'
    );
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= teamMembers.length) return;
    const copy = [...teamMembers];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    await persistMembers(copy, '✓ সদস্যদের ক্রম আপডেট হয়েছে');
  };

  const handleDelete = async (id: string) => {
    const nextMembers = teamMembers.filter((m) => m.id !== id);
    const ok = await persistMembers(nextMembers, '✓ সদস্যকে ওয়েবসাইট থেকে বাদ দেওয়া হয়েছে');
    if (ok) {
      setDeleteConfirmId(null);
      if (editingId === id) resetForm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#08142E] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                সদস্য+ — ওয়েবসাইট সদস্য ব্যবস্থাপনা
              </h2>
              <p className="text-[11.5px] text-slate-300 truncate">
                এখানে সদস্যের পদবী ও ছবিসহ যোগ, সম্পাদনা বা বাদ দিলে সরাসরি ওয়েবসাইটে আপডেট হবে।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Add / Edit Member Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#08142E] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-700" />
                <span>{editingId ? 'সদস্যের তথ্য সম্পাদনা করুন' : 'নতুন সদস্য যোগ করুন'}</span>
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-lg bg-white border border-slate-200 cursor-pointer"
                >
                  বাতিল / নতুন যোগ
                </button>
              )}
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>
                  সদস্যের নাম <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  পদবী <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="যেমন: ফ্যাক্টরি ম্যানেজার / সুপারভাইজার"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLASS}>বিভাগ / শাখা (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="যেমন: উৎপাদন / কোয়ালিটি"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>ফোন নম্বর (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>ইমেইল (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>সংক্ষিপ্ত পরিচিতি (ঐচ্ছিক)</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="দায়িত্ব বা অভিজ্ঞতা সম্পর্কে সংক্ষিপ্ত বিবরণ..."
                className={INPUT_CLASS}
              />
            </div>

            {/* Photo Upload */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-14 h-16 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="সদস্যের ছবি"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <User className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-800">
                    সদস্যের ছবি (ঐচ্ছিক)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    সুপারিশকৃত সাইজ: ৪:৫ পোর্ট্রেট বা বর্গাকার JPG/PNG
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold cursor-pointer transition">
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{isUploading ? 'প্রসেস হচ্ছে...' : 'ছবি আপলোড'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="px-2.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    ছবি বাদ
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving || isUploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition shadow-xs"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : editingId ? (
                  <Save className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {isSaving
                    ? 'সংরক্ষণ হচ্ছে...'
                    : editingId
                    ? 'পরিবর্তন সেভ করুন'
                    : 'সদস্য যোগ ও লাইভ করুন'}
                </span>
              </button>
            </div>
          </form>

          {/* Existing Members List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#08142E] flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-700" />
                <span>বর্তমান সদস্য তালিকা ({toBengaliNumber(teamMembers.length)} জন)</span>
              </h3>
              <span className="text-[11px] text-slate-500">
                মালিকের ছবির নিচে ওয়েবসাইটে প্রদর্শিত হয়
              </span>
            </div>

            {teamMembers.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                এখনো কোনো সদস্য যুক্ত করা হয়নি। উপরের ফর্ম থেকে প্রথম সদস্য যোগ করুন।
              </div>
            ) : (
              <div className="space-y-2.5">
                {teamMembers.map((member, idx) => (
                  <div
                    key={member.id}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                      member.hidden
                        ? 'bg-amber-50/50 border-amber-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-14 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                        {member.photoUrl ? (
                          <img
                            src={member.photoUrl}
                            alt={member.name}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <User className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#08142E] flex flex-wrap items-center gap-1.5">
                          <span className="truncate">{member.name}</span>
                          {member.hidden && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                              হাইড করা
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-blue-700 truncate">
                          {member.role}
                          {member.department ? ` · ${member.department}` : ''}
                        </div>
                        {member.phone && (
                          <div className="text-[11px] text-slate-500 font-mono">
                            {member.phone}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0 || isSaving}
                        title="উপরে নিন"
                        className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 text-slate-700 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === teamMembers.length - 1 || isSaving}
                        title="নিচে নিন"
                        className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 text-slate-700 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(member)}
                        disabled={isSaving}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleHide(member)}
                        disabled={isSaving}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          member.hidden
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                      >
                        {member.hidden ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        <span>{member.hidden ? 'দেখান' : 'হাইড'}</span>
                      </button>

                      {deleteConfirmId === member.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(member.id)}
                            disabled={isSaving}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                          >
                            নিশ্চিত বাদ দিন
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-600 cursor-pointer"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(member.id)}
                          disabled={isSaving}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>বাদ দিন</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
