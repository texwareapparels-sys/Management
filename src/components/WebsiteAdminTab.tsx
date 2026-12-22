import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Eye,
  Globe,
  Image as ImageIcon,
  Inbox,
  Mail,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  WebsiteCapabilityItem,
  WebsiteCertificationItem,
  WebsiteClientItem,
  WebsiteContentSettings,
  WebsiteInquiry,
  WebsiteMetricItem,
  WebsiteProductItem,
} from '../types';
import { DEFAULT_WEBSITE_CONTENT, WEBSITE_IMAGE_PRESETS } from '../lib/websiteDefaults';
import {
  deleteWebsiteInquiry,
  saveWebsiteContent,
  subscribeWebsiteContent,
  subscribeWebsiteInquiries,
  updateWebsiteInquiryStatus,
} from '../lib/firebase';
import { compressImageFile } from '../lib/imageUtils';
import { formatDateBn, toBengaliNumber } from '../lib/utils';

type CmsSectionTab =
  | 'hero'
  | 'about'
  | 'products'
  | 'sustainability'
  | 'clients'
  | 'contact'
  | 'inbox';

interface WebsiteAdminTabProps {
  showToast: (msg: string) => void;
  onPreviewSite: () => void;
}

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-[13px] text-slate-900 transition';

const LABEL_CLASS = 'block text-[12px] font-bold text-slate-700 mb-1.5';

interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  maxWidth?: number;
  maxHeight?: number;
  showToast: (msg: string) => void;
}

const ImageField: React.FC<ImageFieldProps> = ({
  label,
  value,
  onChange,
  maxWidth = 1200,
  maxHeight = 800,
  showToast,
}) => {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, maxWidth, maxHeight, 0.78);
      onChange(dataUrl);
      showToast('✓ ছবি সফলভাবে যুক্ত হয়েছে — সেভ করতে "সংরক্ষণ করুন" চাপুন');
    } catch {
      showToast('ছবি প্রসেস করতে সমস্যা হয়েছে। ছোট আকারের ছবি চেষ্টা করুন।');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-slate-800 inline-flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-blue-700" />
          <span>{label}</span>
        </span>

        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08142E] hover:bg-[#132856] text-white text-[11.5px] font-semibold cursor-pointer transition">
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড'}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div className="w-full sm:w-36 h-24 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-[11px] text-slate-400">ছবি নেই</span>
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="ছবির লিংক (URL) বা /images/site/..."
            className={INPUT_CLASS}
          />
          <div className="flex flex-wrap gap-1.5">
            {WEBSITE_IMAGE_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer transition ${
                  value === preset.url
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const WebsiteAdminTab: React.FC<WebsiteAdminTabProps> = ({
  showToast,
  onPreviewSite,
}) => {
  const [section, setSection] = useState<CmsSectionTab>('hero');
  const [draft, setDraft] = useState<WebsiteContentSettings>(DEFAULT_WEBSITE_CONTENT);
  const [inquiries, setInquiries] = useState<WebsiteInquiry[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deleteInqId, setDeleteInqId] = useState<string | null>(null);

  useEffect(() => {
    const unsubContent = subscribeWebsiteContent((loaded) => {
      setDraft((prev) => (dirty ? prev : loaded));
    });
    const unsubInq = subscribeWebsiteInquiries((list) => {
      setInquiries(list);
    });
    return () => {
      unsubContent();
      unsubInq();
    };
  }, [dirty]);

  const updateField = <K extends keyof WebsiteContentSettings>(
    key: K,
    value: WebsiteContentSettings[K]
  ) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const saved = await saveWebsiteContent(draft);
      setDraft(saved);
      setDirty(false);
      showToast('✓ ওয়েবসাইটের সকল তথ্য ক্লাউডে সংরক্ষণ ও লাইভ হয়েছে');
    } catch {
      showToast('তথ্য সংরক্ষণ করতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setConfirmReset(false);
    setIsSaving(true);
    try {
      const saved = await saveWebsiteContent(DEFAULT_WEBSITE_CONTENT);
      setDraft(saved);
      setDirty(false);
      showToast('✓ ডিফল্ট টেমপ্লেট পুনরায় সেট করা হয়েছে');
    } catch {
      showToast('রিসেট করতে সমস্যা হয়েছে');
    } finally {
      setIsSaving(false);
    }
  };

  // Array helpers
  const updateMetric = (idx: number, patch: Partial<WebsiteMetricItem>) => {
    const next = draft.metrics.map((m, i) => (i === idx ? { ...m, ...patch } : m));
    updateField('metrics', next);
  };

  const addProduct = () => {
    const next: WebsiteProductItem[] = [
      ...draft.products,
      {
        id: `p_${Date.now()}`,
        title: 'নতুন পণ্য বা সেবা',
        category: 'নিটওয়্যার',
        description: 'এখানে পণ্যের বিবরণ, ফেব্রিক বা প্যাকেজিং তথ্য লিখুন।',
        imageUrl: '/images/site/product-knitwear.jpg',
        moq: '',
        leadTime: '',
      },
    ];
    updateField('products', next);
  };

  const updateProduct = (id: string, patch: Partial<WebsiteProductItem>) => {
    updateField(
      'products',
      draft.products.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const removeProduct = (id: string) => {
    updateField(
      'products',
      draft.products.filter((p) => p.id !== id)
    );
  };

  const addSustainabilityPoint = () => {
    const count = draft.sustainabilityPoints.length + 1;
    const next: WebsiteCapabilityItem[] = [
      ...draft.sustainabilityPoints,
      {
        id: `s_${Date.now()}`,
        title: `${toBengaliNumber(count < 10 ? `0${count}` : count)}. নতুন বৈশিষ্ট্য`,
        description: 'এখানে আপনার কারখানার মান বা কর্মপরিবেশের বিবরণ লিখুন।',
      },
    ];
    updateField('sustainabilityPoints', next);
  };

  const updateSustainabilityPoint = (id: string, patch: Partial<WebsiteCapabilityItem>) => {
    updateField(
      'sustainabilityPoints',
      draft.sustainabilityPoints.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeSustainabilityPoint = (id: string) => {
    updateField(
      'sustainabilityPoints',
      draft.sustainabilityPoints.filter((s) => s.id !== id)
    );
  };

  const addCertification = () => {
    const next: WebsiteCertificationItem[] = [
      ...draft.certifications,
      {
        id: `c_${Date.now()}`,
        title: 'নতুন সনদ বা সদস্যপদ',
        issuer: 'প্রদানকারী সংস্থা',
        code: '',
        description: '',
      },
    ];
    updateField('certifications', next);
  };

  const updateCertification = (id: string, patch: Partial<WebsiteCertificationItem>) => {
    updateField(
      'certifications',
      draft.certifications.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const removeCertification = (id: string) => {
    updateField(
      'certifications',
      draft.certifications.filter((c) => c.id !== id)
    );
  };

  const addClient = () => {
    const next: WebsiteClientItem[] = [
      ...draft.clients,
      {
        id: `cl_${Date.now()}`,
        name: 'নতুন বায়ার / প্রতিষ্ঠান',
        country: '',
        sector: '',
      },
    ];
    updateField('clients', next);
  };

  const updateClient = (id: string, patch: Partial<WebsiteClientItem>) => {
    updateField(
      'clients',
      draft.clients.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const removeClient = (id: string) => {
    updateField(
      'clients',
      draft.clients.filter((c) => c.id !== id)
    );
  };

  const newInquiryCount = inquiries.filter((q) => q.status === 'new').length;

  const tabs: { id: CmsSectionTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'hero', label: 'হিরো ও পরিসংখ্যান', icon: Globe },
    { id: 'about', label: 'আমাদের সম্পর্কে', icon: Building2 },
    { id: 'products', label: 'পণ্য ও সেবা', icon: Package },
    { id: 'sustainability', label: 'সক্ষমতা ও সনদ', icon: ShieldCheck },
    { id: 'clients', label: 'ক্রেতা ও ক্লায়েন্ট', icon: Users },
    { id: 'contact', label: 'যোগাযোগ ও ফুটার', icon: Phone },
    {
      id: 'inbox',
      label: 'ইনবক্স / মেসেজ',
      icon: Inbox,
      badge: newInquiryCount > 0 ? newInquiryCount : undefined,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-[#08142E]">
            ওয়েবসাইট কন্টেন্ট ও মেসেজ ব্যবস্থাপনা
          </h2>
          <p className="text-xs text-slate-600">
            <span className="font-mono font-semibold text-blue-700">texwareofficial.store</span>-এর পাবলিক হোমপেজের সকল লেখা, ছবি, পণ্য, ঠিকানা ও বায়ার ইনবক্স এখান থেকে নিয়ন্ত্রণ করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPreviewSite}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer transition"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>প্রিভিউ দেখুন</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ডিফল্ট রিসেট</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142E] hover:bg-[#132856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {isSaving ? 'সংরক্ষণ হচ্ছে...' : dirty ? 'পরিবর্তন সংরক্ষণ করুন *' : 'সংরক্ষণ করুন'}
            </span>
          </button>
        </div>
      </div>

      {/* Inline reset confirmation banner */}
      {confirmReset && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <span className="font-semibold">
            আপনি কি নিশ্চিতভাবে সকল ওয়েবসাইট তথ্য ডিফল্ট টেমপ্লেটে ফিরিয়ে নিতে চান?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-slate-700 font-semibold cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer"
            >
              হ্যাঁ, রিসেট করুন
            </button>
          </div>
        </div>
      )}

      {/* Section Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#08142E] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {typeof t.badge === 'number' && (
                <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-400 text-[#08142E] text-[10px] font-mono font-extrabold tabular-nums">
                  {toBengaliNumber(t.badge)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Editor Panels */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-6">
        {section === 'hero' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>প্রতিষ্ঠানের নাম</label>
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => updateField('brandName', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>সংক্ষিপ্ত পরিচিতি / ট্যাগলাইন</label>
                <input
                  type="text"
                  value={draft.brandSubtitle}
                  onChange={(e) => updateField('brandSubtitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>প্রতিষ্ঠার সাল</label>
                <input
                  type="text"
                  value={draft.establishedYear}
                  onChange={(e) => updateField('establishedYear', e.target.value)}
                  placeholder="যেমন: ২০২২"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <ImageField
              label="প্রতিষ্ঠানের লোগো"
              value={draft.logoUrl}
              onChange={(url) => updateField('logoUrl', url)}
              maxWidth={400}
              maxHeight={400}
              showToast={showToast}
            />

            <div className="pt-4 border-t border-slate-200 space-y-4">
              <h3 className="text-sm font-extrabold text-[#08142E]">হিরো ব্যানার সেকশন</h3>
              <div>
                <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম (Eyebrow)</label>
                <input
                  type="text"
                  value={draft.heroEyebrow}
                  onChange={(e) => updateField('heroEyebrow', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>প্রধান শিরোনাম (H1)</label>
                <input
                  type="text"
                  value={draft.heroTitle}
                  onChange={(e) => updateField('heroTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>বিস্তারিত বিবরণ</label>
                <textarea
                  rows={3}
                  value={draft.heroSubtitle}
                  onChange={(e) => updateField('heroSubtitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>প্রধান বাটন লেখা</label>
                  <input
                    type="text"
                    value={draft.heroPrimaryCta}
                    onChange={(e) => updateField('heroPrimaryCta', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>দ্বিতীয় লিংক লেখা</label>
                  <input
                    type="text"
                    value={draft.heroSecondaryCta}
                    onChange={(e) => updateField('heroSecondaryCta', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <ImageField
                label="হিরো ব্যানার ছবি (১৬:৯ হলে সবচেয়ে ভালো)"
                value={draft.heroImageUrl}
                onChange={(url) => updateField('heroImageUrl', url)}
                maxWidth={1400}
                maxHeight={900}
                showToast={showToast}
              />
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-4">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                মূল পরিসংখ্যান (৪টি সংখ্যা)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draft.metrics.slice(0, 4).map((m, idx) => (
                  <div
                    key={m.id || idx}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                  >
                    <div className="text-[11px] font-bold text-slate-500">
                      পরিসংখ্যান #{toBengaliNumber(idx + 1)}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={LABEL_CLASS}>সংখ্যা / মান</label>
                        <input
                          type="text"
                          value={m.value}
                          onChange={(e) => updateMetric(idx, { value: e.target.value })}
                          placeholder="যেমন: ৫০,০০০+"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>শিরোনাম</label>
                        <input
                          type="text"
                          value={m.label}
                          onChange={(e) => updateMetric(idx, { label: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>ছোট সাব-লেবেল</label>
                      <input
                        type="text"
                        value={m.sublabel || ''}
                        onChange={(e) => updateMetric(idx, { sublabel: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'about' && (
          <div className="space-y-5">
            <div>
              <label className={LABEL_CLASS}>আমাদের সম্পর্কে — শিরোনাম</label>
              <input
                type="text"
                value={draft.aboutTitle}
                onChange={(e) => updateField('aboutTitle', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>প্রধান পরিচিতি অনুচ্ছেদ</label>
              <textarea
                rows={4}
                value={draft.aboutDescription}
                onChange={(e) => updateField('aboutDescription', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>দ্বিতীয় অনুচ্ছেদ (ঐচ্ছিক)</label>
              <textarea
                rows={3}
                value={draft.aboutSecondaryDescription || ''}
                onChange={(e) => updateField('aboutSecondaryDescription', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <ImageField
              label="কারখানা / অফিস পরিচিতি ছবি"
              value={draft.aboutImageUrl}
              onChange={(url) => updateField('aboutImageUrl', url)}
              maxWidth={1000}
              maxHeight={750}
              showToast={showToast}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-slate-200">
              <div className="space-y-3">
                <div>
                  <label className={LABEL_CLASS}>লক্ষ্য শিরোনাম (Mission)</label>
                  <input
                    type="text"
                    value={draft.missionTitle}
                    onChange={(e) => updateField('missionTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>লক্ষ্য বিবরণ</label>
                  <textarea
                    rows={3}
                    value={draft.missionText}
                    onChange={(e) => updateField('missionText', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <label className={LABEL_CLASS}>ভবিষ্যৎ পরিকল্পনা শিরোনাম (Vision)</label>
                  <input
                    type="text"
                    value={draft.visionTitle}
                    onChange={(e) => updateField('visionTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>ভবিষ্যৎ পরিকল্পনা বিবরণ</label>
                  <textarea
                    rows={3}
                    value={draft.visionText}
                    onChange={(e) => updateField('visionText', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'products' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>পণ্য সেকশন শিরোনাম</label>
                <input
                  type="text"
                  value={draft.productsSectionTitle}
                  onChange={(e) => updateField('productsSectionTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>সেকশন সাবটাইটেল</label>
                <input
                  type="text"
                  value={draft.productsSectionSubtitle}
                  onChange={(e) => updateField('productsSectionSubtitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                পণ্য ও ক্যাটাগরি তালিকা ({toBengaliNumber(draft.products.length)}টি)
              </h3>
              <button
                type="button"
                onClick={addProduct}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#08142E] hover:bg-[#132856] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন পণ্য যোগ করুন</span>
              </button>
            </div>

            <div className="space-y-4">
              {draft.products.map((p, idx) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600">
                      পণ্য #{toBengaliNumber(idx + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeProduct(p.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>মুছুন</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>পণ্যের নাম</label>
                      <input
                        type="text"
                        value={p.title}
                        onChange={(e) => updateProduct(p.id, { title: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>ক্যাটাগরি (ফিল্টার ট্যাবে দেখাবে)</label>
                      <input
                        type="text"
                        value={p.category}
                        onChange={(e) => updateProduct(p.id, { category: e.target.value })}
                        placeholder="যেমন: নিটওয়্যার, ওভেন, প্যাকেজিং"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>পণ্যের বিবরণ</label>
                    <textarea
                      rows={2}
                      value={p.description}
                      onChange={(e) => updateProduct(p.id, { description: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>সর্বনিম্ন অর্ডার (MOQ)</label>
                      <input
                        type="text"
                        value={p.moq || ''}
                        onChange={(e) => updateProduct(p.id, { moq: e.target.value })}
                        placeholder="যেমন: ৫০০ পিস"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>ডেলিভারি সময় (Lead Time)</label>
                      <input
                        type="text"
                        value={p.leadTime || ''}
                        onChange={(e) => updateProduct(p.id, { leadTime: e.target.value })}
                        placeholder="যেমন: ৩০–৪৫ দিন"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <ImageField
                    label="পণ্যের ছবি"
                    value={p.imageUrl || ''}
                    onChange={(url) => updateProduct(p.id, { imageUrl: url })}
                    maxWidth={800}
                    maxHeight={600}
                    showToast={showToast}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'sustainability' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>কর্মপরিবেশ ও সক্ষমতা শিরোনাম</label>
                <input
                  type="text"
                  value={draft.sustainabilityTitle}
                  onChange={(e) => updateField('sustainabilityTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>সংক্ষিপ্ত বিবরণ</label>
                <input
                  type="text"
                  value={draft.sustainabilitySubtitle}
                  onChange={(e) => updateField('sustainabilitySubtitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <ImageField
              label="কর্মপরিবেশ ও ফ্লোরের ছবি"
              value={draft.sustainabilityImageUrl}
              onChange={(url) => updateField('sustainabilityImageUrl', url)}
              maxWidth={1100}
              maxHeight={750}
              showToast={showToast}
            />

            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#08142E]">বৈশিষ্ট্য ও সক্ষমতা পয়েন্টসমূহ</h3>
                <button
                  type="button"
                  onClick={addSustainabilityPoint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08142E] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন পয়েন্ট</span>
                </button>
              </div>
              {draft.sustainabilityPoints.map((pt) => (
                <div key={pt.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pt.title}
                      onChange={(e) => updateSustainabilityPoint(pt.id, { title: e.target.value })}
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() => removeSustainabilityPoint(pt.id)}
                      className="p-2 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={pt.description}
                    onChange={(e) => updateSustainabilityPoint(pt.id, { description: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#08142E]">কমপ্লায়েন্স ও সনদসমূহ</h3>
                <button
                  type="button"
                  onClick={addCertification}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08142E] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন সনদ যোগ</span>
                </button>
              </div>

              <div>
                <label className={LABEL_CLASS}>সেকশন শিরোনাম</label>
                <input
                  type="text"
                  value={draft.certificationsSectionTitle}
                  onChange={(e) => updateField('certificationsSectionTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-3">
                {draft.certifications.map((cert) => (
                  <div key={cert.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-600">সনদ / সদস্যপদ</span>
                      <button
                        type="button"
                        onClick={() => removeCertification(cert.id)}
                        className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>মুছুন</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={cert.title}
                        onChange={(e) => updateCertification(cert.id, { title: e.target.value })}
                        placeholder="সনদের নাম"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={cert.issuer}
                        onChange={(e) => updateCertification(cert.id, { issuer: e.target.value })}
                        placeholder="প্রদানকারী সংস্থা"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={cert.code || ''}
                        onChange={(e) => updateCertification(cert.id, { code: e.target.value })}
                        placeholder="নিবন্ধন/সনদ নম্বর (ঐচ্ছিক)"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <input
                      type="text"
                      value={cert.description || ''}
                      onChange={(e) => updateCertification(cert.id, { description: e.target.value })}
                      placeholder="সংক্ষিপ্ত বিবরণ"
                      className={INPUT_CLASS}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'clients' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>সেকশন শিরোনাম</label>
                <input
                  type="text"
                  value={draft.clientsSectionTitle}
                  onChange={(e) => updateField('clientsSectionTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>সেকশন সাবটাইটেল</label>
                <input
                  type="text"
                  value={draft.clientsSectionSubtitle}
                  onChange={(e) => updateField('clientsSectionSubtitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                বায়ার ও ক্লায়েন্ট তালিকা ({toBengaliNumber(draft.clients.length)}টি)
              </h3>
              <button
                type="button"
                onClick={addClient}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#08142E] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ক্লায়েন্ট যোগ করুন</span>
              </button>
            </div>

            {draft.clients.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-600">
                এখনো কোনো ক্লায়েন্ট যুক্ত করা হয়নি। উপরে &quot;ক্লায়েন্ট যোগ করুন&quot; বাটনে ক্লিক করে আপনার নিজস্ব বায়ার ও অংশীদারদের নাম যুক্ত করুন।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {draft.clients.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={c.name}
                        onChange={(e) => updateClient(c.id, { name: e.target.value })}
                        placeholder="প্রতিষ্ঠানের নাম"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => removeClient(c.id)}
                        className="p-2 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={c.country || ''}
                        onChange={(e) => updateClient(c.id, { country: e.target.value })}
                        placeholder="দেশ (ঐচ্ছিক)"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={c.sector || ''}
                        onChange={(e) => updateClient(c.id, { sector: e.target.value })}
                        placeholder="খাত/ধরন (ঐচ্ছিক)"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'contact' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>যোগাযোগ সেকশন শিরোনাম</label>
                <input
                  type="text"
                  value={draft.contactSectionTitle}
                  onChange={(e) => updateField('contactSectionTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>ওয়েবসাইট ডোমেইন</label>
                <input
                  type="text"
                  value={draft.websiteDomain}
                  onChange={(e) => updateField('websiteDomain', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>যোগাযোগ সেকশন সাবটাইটেল</label>
              <textarea
                rows={2}
                value={draft.contactSectionSubtitle}
                onChange={(e) => updateField('contactSectionSubtitle', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <div className="space-y-2">
                <label className={LABEL_CLASS}>প্রধান কার্যালয়ের শিরোনাম</label>
                <input
                  type="text"
                  value={draft.headOfficeTitle}
                  onChange={(e) => updateField('headOfficeTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
                <label className={LABEL_CLASS}>প্রধান কার্যালয়ের ঠিকানা</label>
                <textarea
                  rows={2}
                  value={draft.headOfficeAddress}
                  onChange={(e) => updateField('headOfficeAddress', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-2">
                <label className={LABEL_CLASS}>কারখানার শিরোনাম</label>
                <input
                  type="text"
                  value={draft.factoryAddressTitle}
                  onChange={(e) => updateField('factoryAddressTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
                <label className={LABEL_CLASS}>কারখানার পূর্ণাঙ্গ ঠিকানা</label>
                <textarea
                  rows={2}
                  value={draft.factoryAddress}
                  onChange={(e) => updateField('factoryAddress', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>ফোন নম্বর</label>
                <input
                  type="text"
                  value={draft.contactPhone}
                  onChange={(e) => updateField('contactPhone', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>ইমেইল ঠিকানা</label>
                <input
                  type="text"
                  value={draft.contactEmail}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>অফিস সময়সূচি</label>
                <input
                  type="text"
                  value={draft.businessHours}
                  onChange={(e) => updateField('businessHours', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>হোয়াটসঅ্যাপ নম্বর (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={draft.whatsappNumber || ''}
                  onChange={(e) => updateField('whatsappNumber', e.target.value)}
                  placeholder="যেমন: 88017xxxxxxxx"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>ফেসবুক পেজ লিংক (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={draft.facebookUrl || ''}
                  onChange={(e) => updateField('facebookUrl', e.target.value)}
                  placeholder="https://facebook.com/..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>ফুটার কপিরাইট লেখা</label>
              <input
                type="text"
                value={draft.footerNote}
                onChange={(e) => updateField('footerNote', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                পাবলিক সাইটের ফুটারে কোন পোর্টাল লিংকগুলো দেখাবে?
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { key: 'showWorkerLoginLink' as const, label: 'শ্রমিক পোর্টাল লগইন (/worker)' },
                  { key: 'showInvestorPortalLink' as const, label: 'ইনভেস্টর পোর্টাল লগইন (/investor)' },
                  { key: 'showApplyLink' as const, label: 'অনলাইন নিয়োগ ফরম (/apply)' },
                  { key: 'showUserAppLink' as const, label: 'বেতন ক্যালকুলেটর অ্যাপ (/user)' },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer text-xs font-semibold text-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draft[opt.key])}
                      onChange={(e) => updateField(opt.key, e.target.checked)}
                      className="w-4 h-4 accent-[#08142E]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'inbox' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#08142E]">
                  ভিজিটর ও বায়ার ইনবক্স ({toBengaliNumber(inquiries.length)}টি বার্তা)
                </h3>
                <p className="text-xs text-slate-500">
                  পাবলিক ওয়েবসাইটের যোগাযোগ ফর্ম থেকে আসা সকল বার্তা এখানে সংরক্ষিত থাকে।
                </p>
              </div>
            </div>

            {inquiries.length === 0 ? (
              <div className="p-10 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-sm text-slate-500">
                এখনো কোনো ভিজিটর বার্তা জমা হয়নি।
              </div>
            ) : (
              <div className="space-y-3">
                {inquiries.map((item) => {
                  const statusLabel =
                    item.status === 'new'
                      ? 'নতুন'
                      : item.status === 'read'
                      ? 'পঠিত'
                      : 'উত্তর দেওয়া হয়েছে';
                  const statusClass =
                    item.status === 'new'
                      ? 'text-blue-700 bg-blue-50 border-blue-200'
                      : item.status === 'replied'
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      : 'text-slate-600 bg-slate-100 border-slate-200';

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-[#08142E]">
                            {item.name}
                            {item.company ? ` — ${item.company}` : ''}
                          </div>
                          <div className="text-[11.5px] text-slate-500 mt-0.5">
                            {toBengaliNumber(formatDateBn(new Date(item.createdAt).toISOString().slice(0, 10)))} · {item.subject}
                          </div>
                        </div>

                        <span className={`px-2.5 py-0.5 rounded border text-[11px] font-bold ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </div>

                      <p className="text-[13px] text-slate-700 bg-white border border-slate-200 rounded-lg p-3 leading-relaxed whitespace-pre-wrap">
                        {item.message}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <a
                            href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{item.phone}</span>
                          </a>
                          {item.email && (
                            <a
                              href={`mailto:${item.email}`}
                              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline break-all"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>{item.email}</span>
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.status === 'new' && (
                            <button
                              type="button"
                              onClick={() => updateWebsiteInquiryStatus(item.id, 'read')}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              পঠিত
                            </button>
                          )}
                          {item.status !== 'replied' && (
                            <button
                              type="button"
                              onClick={() => updateWebsiteInquiryStatus(item.id, 'replied')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>উত্তর সম্পন্ন</span>
                            </button>
                          )}
                          {deleteInqId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteWebsiteInquiry(item.id);
                                  setDeleteInqId(null);
                                  showToast('বার্তা মুছে ফেলা হয়েছে');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
                              >
                                নিশ্চিত মুছুন
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteInqId(null)}
                                className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs text-slate-600 cursor-pointer"
                              >
                                বাতিল
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteInqId(item.id)}
                              className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer"
                              aria-label="বার্তা মুছুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Save Strip */}
      {section !== 'inbox' && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3.5">
          <span className="text-xs text-slate-600">
            {dirty
              ? 'অসংরক্ষিত পরিবর্তন রয়েছে — লাইভ করতে "সংরক্ষণ করুন" চাপুন।'
              : 'সকল তথ্য ক্লাউডে হালনাগাদ রয়েছে।'}
          </span>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#08142E] hover:bg-[#132856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'সংরক্ষণ হচ্ছে...' : 'সব পরিবর্তন সংরক্ষণ করুন'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
