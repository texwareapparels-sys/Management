import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutGrid,
  Mail,
  Megaphone,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  WebsiteCapabilityItem,
  WebsiteCertificationItem,
  WebsiteClientItem,
  WebsiteContentSettings,
  WebsiteGalleryItem,
  WebsiteInquiry,
  WebsiteMetricItem,
  WebsiteProductItem,
  WebsiteTeamMember,
  WebsiteThemePreset,
} from '../types';
import {
  DEFAULT_WEBSITE_CONTENT,
  WEBSITE_IMAGE_PRESETS,
  WEBSITE_THEME_PRESETS,
} from '../lib/websiteDefaults';
import {
  deleteWebsiteInquiry,
  saveWebsiteContent,
  subscribeWebsiteContent,
  subscribeWebsiteInquiries,
  updateWebsiteInquiryStatus,
} from '../lib/firebase';
import { compressImageFile, normalizeImageUrl } from '../lib/imageUtils';
import { formatDateBn, toBengaliNumber } from '../lib/utils';

type CmsSectionTab =
  | 'controls'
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

function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const temp = copy[index];
  copy[index] = copy[target];
  copy[target] = temp;
  return copy;
}

interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  maxWidth?: number;
  maxHeight?: number;
  maxBytes?: number;
  showToast: (msg: string) => void;
  visible?: boolean;
  onToggleVisible?: (nextVisible: boolean) => void;
}

const ImageField: React.FC<ImageFieldProps> = ({
  label,
  value,
  onChange,
  maxWidth = 1000,
  maxHeight = 750,
  maxBytes = 120 * 1024,
  showToast,
  visible,
  onToggleVisible,
}) => {
  const [uploading, setUploading] = useState(false);
  const [previewErrorUrl, setPreviewErrorUrl] = useState<string>('');

  const normalizedValue = normalizeImageUrl(value);
  const hasPreviewError = Boolean(normalizedValue && previewErrorUrl === normalizedValue);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, maxWidth, maxHeight, 0.78, maxBytes);
      setPreviewErrorUrl('');
      onChange(dataUrl);
      if (onToggleVisible && visible === false) onToggleVisible(true);
      showToast('✓ ছবি সফলভাবে যুক্ত হয়েছে — ওয়েবসাইটে দেখাতে "সংরক্ষণ করুন" চাপুন');
    } catch {
      showToast('ছবি প্রসেস করতে সমস্যা হয়েছে। ছোট আকারের ছবি চেষ্টা করুন।');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const isHidden = visible === false;

  return (
    <div
      className={`space-y-2.5 p-3.5 rounded-xl border transition ${
        isHidden ? 'bg-amber-50/50 border-amber-200' : 'bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-slate-800 inline-flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-blue-700" />
          <span>{label}</span>
          {isHidden && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
              হাইড করা
            </span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleVisible && (
            <button
              type="button"
              onClick={() => onToggleVisible(isHidden)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold cursor-pointer transition ${
                isHidden
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
              }`}
            >
              {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isHidden ? 'দেখান' : 'হাইড করুন'}</span>
            </button>
          )}

          {value && (
            <button
              type="button"
              onClick={() => {
                setPreviewErrorUrl('');
                onChange('');
                showToast('ছবি সরানো হয়েছে — লাইভ করতে "সংরক্ষণ করুন" চাপুন');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11.5px] font-semibold cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>বাদ দিন</span>
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08142E] hover:bg-[#132856] text-white text-[11.5px] font-semibold cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড'}</span>
            <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
          </label>
        </div>
      </div>

      <div className={`flex flex-col sm:flex-row gap-3 items-start ${isHidden ? 'opacity-60' : ''}`}>
        <div className="w-full sm:w-36 h-24 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
          {normalizedValue && !hasPreviewError ? (
            <img
              src={normalizedValue}
              alt={label}
              referrerPolicy="no-referrer"
              onError={() => setPreviewErrorUrl(normalizedValue)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-[11px] text-slate-400 text-center px-2">
              {hasPreviewError ? 'ছবি লোড হয়নি' : 'ছবি নেই'}
            </span>
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <input
            type="text"
            value={value}
            onChange={(e) => {
              setPreviewErrorUrl('');
              onChange(normalizeImageUrl(e.target.value));
            }}
            placeholder="ছবির লিংক (URL) বা /images/site/..."
            className={INPUT_CLASS}
          />
          {hasPreviewError && (
            <p className="text-[11px] font-semibold text-rose-700">
              এই ছবির লিংকটি ব্রাউজারে লোড হচ্ছে না। সরাসরি "ছবি আপলোড" করুন বা সঠিক ইমেজ লিংক দিন।
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {WEBSITE_IMAGE_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  setPreviewErrorUrl('');
                  onChange(preset.url);
                }}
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

interface ReorderControlsProps {
  index: number;
  length: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  hidden?: boolean;
  onToggleHide?: () => void;
}

const ReorderControls: React.FC<ReorderControlsProps> = ({
  index,
  length,
  onMoveUp,
  onMoveDown,
  onRemove,
  hidden = false,
  onToggleHide,
}) => (
  <div className="inline-flex items-center gap-1 shrink-0">
    {onToggleHide && (
      <button
        type="button"
        onClick={onToggleHide}
        title={hidden ? 'ওয়েবসাইটে দেখান' : 'সাময়িকভাবে হাইড করুন'}
        className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
          hidden
            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
        }`}
      >
        {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{hidden ? 'দেখান' : 'হাইড'}</span>
      </button>
    )}
    <button
      type="button"
      disabled={index === 0}
      onClick={onMoveUp}
      title="উপরে নিন"
      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-35 text-slate-700 cursor-pointer"
    >
      <ArrowUp className="w-3.5 h-3.5" />
    </button>
    <button
      type="button"
      disabled={index === length - 1}
      onClick={onMoveDown}
      title="নিচে নিন"
      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-35 text-slate-700 cursor-pointer"
    >
      <ArrowDown className="w-3.5 h-3.5" />
    </button>
    <button
      type="button"
      onClick={onRemove}
      title="মুছুন"
      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
    >
      <Trash2 className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">মুছুন</span>
    </button>
  </div>
);

export const WebsiteAdminTab: React.FC<WebsiteAdminTabProps> = ({
  showToast,
  onPreviewSite,
}) => {
  const [section, setSection] = useState<CmsSectionTab>('controls');
  const [draft, setDraft] = useState<WebsiteContentSettings>(DEFAULT_WEBSITE_CONTENT);
  const [inquiries, setInquiries] = useState<WebsiteInquiry[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deleteInqId, setDeleteInqId] = useState<string | null>(null);
  const [previewNoticeOpen, setPreviewNoticeOpen] = useState(false);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const unsubContent = subscribeWebsiteContent((loaded) => {
      setDraft((prev) => (dirtyRef.current ? prev : loaded));
    });
    const unsubInq = subscribeWebsiteInquiries((list) => {
      setInquiries(list);
    });
    return () => {
      unsubContent();
      unsubInq();
    };
  }, []);

  const updateField = <K extends keyof WebsiteContentSettings>(
    key: K,
    value: WebsiteContentSettings[K]
  ) => {
    dirtyRef.current = true;
    setDirty(true);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const saved = await saveWebsiteContent(draft);
      setDraft(saved);
      dirtyRef.current = false;
      setDirty(false);
      showToast('✓ ওয়েবসাইটের সকল ছবি ও তথ্য ক্লাউডে সংরক্ষণ ও লাইভ হয়েছে');
    } catch (err: any) {
      const reason = err?.message ? ` (${err.message})` : '';
      showToast(`ক্লাউডে সংরক্ষণ করা যায়নি${reason}। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।`);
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
      dirtyRef.current = false;
      setDirty(false);
      showToast('✓ ডিফল্ট টেমপ্লেট পুনরায় সেট করা হয়েছে');
    } catch {
      showToast('রিসেট করতে সমস্যা হয়েছে');
    } finally {
      setIsSaving(false);
    }
  };

  // Metrics helpers
  const addMetric = () => {
    const next: WebsiteMetricItem[] = [
      ...draft.metrics,
      { id: `m_${Date.now()}`, value: '—', label: 'নতুন পরিসংখ্যান', sublabel: '' },
    ];
    updateField('metrics', next);
  };
  const updateMetric = (idx: number, patch: Partial<WebsiteMetricItem>) => {
    updateField(
      'metrics',
      draft.metrics.map((m, i) => (i === idx ? { ...m, ...patch } : m))
    );
  };
  const removeMetric = (idx: number) => {
    updateField(
      'metrics',
      draft.metrics.filter((_, i) => i !== idx)
    );
  };

  // Products helpers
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

  // Gallery helpers
  const galleryItems = draft.galleryItems || [];
  const addGalleryItem = () => {
    const next: WebsiteGalleryItem[] = [
      ...galleryItems,
      {
        id: `g_${Date.now()}`,
        title: 'নতুন গ্যালারি ছবি',
        caption: '',
        imageUrl: '/images/site/hero-factory.jpg',
        hidden: false,
      },
    ];
    dirtyRef.current = true;
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      showGallerySection: true,
      galleryItems: next,
    }));
  };
  const updateGalleryItem = (id: string, patch: Partial<WebsiteGalleryItem>) => {
    dirtyRef.current = true;
    setDirty(true);
    setDraft((prev) => {
      const currentGallery = prev.galleryItems || [];
      const nextGallery = currentGallery.map((g) => {
        if (g.id !== id) return g;
        const mergedItem = { ...g, ...patch };
        if (patch.imageUrl) {
          mergedItem.hidden = false;
        }
        return mergedItem;
      });
      return {
        ...prev,
        showGallerySection: patch.imageUrl ? true : prev.showGallerySection,
        galleryItems: nextGallery,
      };
    });
  };
  const removeGalleryItem = (id: string) => {
    updateField(
      'galleryItems',
      galleryItems.filter((g) => g.id !== id)
    );
  };

  // Sustainability helpers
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

  // Certifications helpers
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

  // Clients helpers
  const addClient = () => {
    const next: WebsiteClientItem[] = [
      ...draft.clients,
      { id: `cl_${Date.now()}`, name: 'নতুন বায়ার / প্রতিষ্ঠান', country: '', sector: '' },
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

  // Team members helpers
  const teamMembers = draft.teamMembers || [];
  const addTeamMember = () => {
    const next: WebsiteTeamMember[] = [
      ...teamMembers,
      {
        id: `tm_${Date.now()}`,
        name: 'নতুন সদস্যের নাম',
        role: 'ম্যানেজার / কর্মকর্তা',
        department: '',
        phone: '',
        email: '',
        bio: '',
        photoUrl: '',
      },
    ];
    updateField('teamMembers', next);
  };
  const updateTeamMember = (id: string, patch: Partial<WebsiteTeamMember>) => {
    updateField(
      'teamMembers',
      teamMembers.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };
  const removeTeamMember = (id: string) => {
    updateField(
      'teamMembers',
      teamMembers.filter((m) => m.id !== id)
    );
  };

  const newInquiryCount = inquiries.filter((q) => q.status === 'new').length;

  const tabs: {
    id: CmsSectionTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'controls', label: 'সেকশন ও থিম', icon: LayoutGrid },
    { id: 'hero', label: 'হিরো ও পরিসংখ্যান', icon: Globe },
    { id: 'about', label: 'মালিক, টিম ও পরিচিতি', icon: Building2 },
    { id: 'products', label: 'পণ্য ও গ্যালারি', icon: Package },
    { id: 'sustainability', label: 'সক্ষমতা ও সনদ', icon: ShieldCheck },
    { id: 'clients', label: 'ক্রেতা ও ক্লায়েন্ট', icon: Users },
    { id: 'contact', label: 'যোগাযোগ ও ফুটার', icon: Phone },
    {
      id: 'inbox',
      label: 'কোটেশন মেসেজ',
      icon: Inbox,
      badge: newInquiryCount > 0 ? newInquiryCount : undefined,
    },
  ];

  const sectionToggleOptions: {
    key: keyof WebsiteContentSettings;
    label: string;
    desc: string;
  }[] = [
    { key: 'showHeroSection', label: 'হিরো ব্যানার', desc: 'শীর্ষের বড় ব্যানার ও শিরোনাম' },
    { key: 'showMetricsSection', label: 'মূল পরিসংখ্যান', desc: 'মোট কর্মী/সক্ষমতা সংখ্যা বার' },
    { key: 'showAboutSection', label: 'আমাদের সম্পর্কে', desc: 'পরিচিতি, লক্ষ্য ও পরিকল্পনা' },
    { key: 'showManagementSection', label: 'মালিক / পরিচালকের বাণী', desc: 'মালিক বা ব্যবস্থাপনা পরিচালকের ছবি ও বার্তা' },
    { key: 'showTeamSection', label: 'ম্যানেজমেন্ট ও টিম', desc: 'মালিকের নিচে ম্যানেজার/কর্মকর্তাদের ছবিসহ তালিকা' },
    { key: 'showProductsSection', label: 'পণ্য ও সেবা', desc: 'ক্যাটাগরি ফিল্টারসহ পণ্যের তালিকা' },
    { key: 'showSustainabilitySection', label: 'সক্ষমতা ও কর্মপরিবেশ', desc: 'নিরাপত্তা ও গুণগত মানের পয়েন্ট' },
    { key: 'showGallerySection', label: 'ফটো গ্যালারি', desc: 'কারখানার ছবি ও ক্যাপশন' },
    { key: 'showCertificationsSection', label: 'সনদ ও কমপ্লায়েন্স', desc: 'লাইসেন্স, ISO ও সদস্যপদ' },
    { key: 'showClientsSection', label: 'ক্রেতা ও ক্লায়েন্ট', desc: 'বায়ার ও সহযোগী প্রতিষ্ঠান' },
    { key: 'showContactSection', label: 'যোগাযোগ সেকশন', desc: 'ঠিকানা, ফোন, ইমেইল ও ম্যাপ' },
    { key: 'showInquiryForm', label: 'কোটেশন / বার্তা ফর্ম', desc: 'ভিজিটরদের সরাসরি মেসেজ পাঠানোর ফর্ম' },
    { key: 'showHeaderCta', label: 'হেডার বাটন (যোগাযোগ)', desc: 'উপরের ডান পাশের প্রধান বাটন' },
  ];

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-[#08142E]">
            সম্পূর্ণ ওয়েবসাইট ও ড্যাশবোর্ড কন্ট্রোল প্যানেল
          </h2>
          <p className="text-xs text-slate-600">
            <span className="font-mono font-semibold text-blue-700">texwareofficial.store</span>-এর প্রতিটি লেখা, শিরোনাম, বাটন, ছবি, রং, মালিক ও টিম সদস্যদের তালিকা, সেকশন চালু/বন্ধ এবং ইনবক্স এখান থেকে সরাসরি নিয়ন্ত্রণ করুন।
          </p>
          <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 mt-1">
            <span>গোপন অ্যাডমিন লগইন লিংক:</span>
            <span className="font-mono font-bold">texwareofficial.store/admin</span>
            <span className="text-emerald-700 font-normal">(পাবলিক ড্যাশবোর্ডে কোনো অ্যাডমিন বাটন নেই)</span>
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
        {section === 'controls' && (
          <div className="space-y-6">
            {/* Theme Color Picker */}
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                ওয়েবসাইটের কালার থিম নির্বাচন করুন
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(Object.keys(WEBSITE_THEME_PRESETS) as WebsiteThemePreset[]).map((key) => {
                  const preset = WEBSITE_THEME_PRESETS[key];
                  const active = (draft.themePreset || 'navy') === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updateField('themePreset', key)}
                      className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-lg shrink-0 border border-black/10"
                        style={{ backgroundColor: preset.swatch }}
                      />
                      <span className="text-xs font-bold text-slate-900">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section Visibility Controls */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                কোন কোন সেকশন ওয়েবসাইটে দেখাবে তা চালু / বন্ধ করুন
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {sectionToggleOptions.map((opt) => {
                  const isChecked =
                    opt.key === 'showGallerySection'
                      ? Boolean(draft[opt.key])
                      : draft[opt.key] !== false;
                  return (
                    <label
                      key={String(opt.key)}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                        isChecked
                          ? 'border-blue-200 bg-blue-50/50'
                          : 'border-slate-200 bg-slate-50 opacity-80'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) =>
                          updateField(opt.key, e.target.checked as never)
                        }
                        className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-900">
                          {opt.label}
                        </span>
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {opt.desc}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Security & Anti-Download Protection */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-extrabold text-[#08142E] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>ছবি ও তথ্য ডাউনলোড প্রতিরোধ (Content Protection)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  ভিজিটররা যেন মালিকের ছবি, টিম বা পণ্যের ছবি এবং লেখা ডাউনলোড বা কপি করতে না পারে তার নিরাপত্তা নিয়ন্ত্রণ।
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.protectContent !== false}
                    onChange={(e) => updateField('protectContent', e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      ছবি ও কন্টেন্ট ডাউনলোড প্রতিরোধ চালু রাখুন
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      রাইট-ক্লিক, মোবাইলে লং-প্রেস সেভ, ড্র্যাগ, টেক্সট কপি ও সেভ/সোর্স শর্টকাট বন্ধ থাকবে।
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.blockScreenshots !== false}
                    onChange={(e) => updateField('blockScreenshots', e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      স্ক্রিনশট প্রতিরোধ ও প্রাইভেসি শিল্ড চালু রাখুন
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      PrintScreen/ক্যাপচার শর্টকাট ব্লক, ক্লিপবোর্ড ক্লিয়ার, ৩-আঙুলের সোয়াইপ ও ট্যাব/অ্যাপ সুইচে স্ক্রিন ঢেকে রাখবে।
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.blockPrint !== false}
                    onChange={(e) => updateField('blockPrint', e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      পাবলিক সাইট প্রিন্ট / PDF সেভ বন্ধ রাখুন
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      অ্যাডমিন রিপোর্ট ও পে-স্লিপ প্রিন্ট আগের মতোই চালু থাকবে।
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.showImageWatermark)}
                    onChange={(e) => updateField('showImageWatermark', e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      সকল ছবির ওপর হালকা ওয়াটারমার্ক দেখান
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      মালিক, টিম, পণ্য ও গ্যালারির ছবির ওপর প্রতিষ্ঠানের নাম হালকাভাবে থাকবে।
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showProtectionNotice !== false}
                    onChange={(e) => updateField('showProtectionNotice', e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      ডাউনলোড/স্ক্রিনশট চেষ্টায় সতর্কবার্তা দেখান
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      কেউ রাইট-ক্লিক, কপি বা স্ক্রিনশট নিতে চাইলে সতর্কবার্তা দেখাবে।
                    </span>
                  </span>
                </label>
              </div>

              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                দ্রষ্টব্য: সাধারণ ওয়েব ব্রাউজার থেকে ফোনের হার্ডওয়্যার বাটন (Power + Volume) চেপে নেওয়া স্ক্রিনশট ১০০% ব্লক করা প্রযুক্তিগতভাবে সম্ভব নয়। তবে এই সেটিং চালু থাকলে সর্বোচ্চ ব্রাউজার-স্তরের প্রতিরোধ (ক্যাপচার শর্টকাট ব্লক, ক্লিপবোর্ড ক্লিয়ার, প্রাইভেসি পর্দা ও ছবি ডাউনলোড লক) সক্রিয় থাকবে—অতিরিক্ত নিরাপত্তার জন্য ওয়াটারমার্কও চালু রাখতে পারেন।
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>ওয়াটারমার্কের লেখা</label>
                  <input
                    type="text"
                    value={draft.imageWatermarkText || ''}
                    onChange={(e) => updateField('imageWatermarkText', e.target.value)}
                    placeholder="© texwareofficial.store"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>সতর্কবার্তার লেখা</label>
                  <input
                    type="text"
                    value={draft.protectionNoticeText || ''}
                    onChange={(e) => updateField('protectionNoticeText', e.target.value)}
                    placeholder="এই ওয়েবসাইটের ছবি ও তথ্য সংরক্ষিত — স্ক্রিনশট, ডাউনলোড বা কপি করা নিষিদ্ধ।"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Entry / Refresh Announcement Popup Notice */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-extrabold text-[#08142E] inline-flex items-center gap-1.5">
                    <Megaphone className="w-4 h-4 text-blue-700" />
                    <span>ওয়েবসাইটে প্রবেশ ও রিফ্রেশে নোটিশ পপআপ (Announcement Popup)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    কেউ নতুন প্রবেশ করলে বা পেজ রিফ্রেশ করলে এই নোটিশটি পপআপ আকারে দেখাবে। যেকোনো সময় যোগ, হাইড বা বাদ দিতে পারবেন।
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewNoticeOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>প্রিভিউ দেখুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDirty(true);
                      setDraft((prev) => ({
                        ...prev,
                        showAnnouncementPopup: false,
                        announcementPopupTitle: '',
                        announcementPopupMessage: '',
                        announcementPopupDate: '',
                        announcementPopupImageUrl: '',
                      }));
                      showToast('নোটিশ মুছে ফেলা ও বন্ধ করা হয়েছে — লাইভ করতে "সংরক্ষণ করুন" চাপুন');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>নোটিশ বাদ দিন</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-blue-200 bg-blue-50/50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.showAnnouncementPopup)}
                    onChange={(e) => updateField('showAnnouncementPopup', e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      নোটিশ পপআপ চালু রাখুন
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      বন্ধ করলে ভিজিটরদের কাছে কোনো পপআপ দেখাবে না।
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.announcementPopupEveryRefresh !== false}
                    onChange={(e) =>
                      updateField('announcementPopupEveryRefresh', e.target.checked)
                    }
                    className="w-4 h-4 mt-0.5 accent-[#08142E] shrink-0"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">
                      প্রতিবার প্রবেশ ও রিফ্রেশে দেখান
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      চালু থাকলে পেজ রিফ্রেশ করলেই পুনরায় শো করবে; বন্ধ করলে প্রতি সেশনে একবার দেখাবে।
                    </span>
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS}>উপরের ব্যাজ লেখা</label>
                  <input
                    type="text"
                    value={draft.announcementPopupBadge || ''}
                    onChange={(e) => updateField('announcementPopupBadge', e.target.value)}
                    placeholder="গুরুত্বপূর্ণ নোটিশ"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>তারিখ (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={draft.announcementPopupDate || ''}
                    onChange={(e) => updateField('announcementPopupDate', e.target.value)}
                    placeholder="যেমন: ২২ ডিসেম্বর ২০২৬"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>বন্ধ বাটনের লেখা</label>
                  <input
                    type="text"
                    value={draft.announcementPopupCloseLabel || ''}
                    onChange={(e) => updateField('announcementPopupCloseLabel', e.target.value)}
                    placeholder="বন্ধ করুন"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>নোটিশের শিরোনাম</label>
                <input
                  type="text"
                  value={draft.announcementPopupTitle || ''}
                  onChange={(e) => updateField('announcementPopupTitle', e.target.value)}
                  placeholder="যেমন: নতুন নিয়োগ / বিশেষ ঘোষণা / কারখানার সময়সূচি..."
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>বিস্তারিত নোটিশ বা ঘোষণা</label>
                <textarea
                  rows={4}
                  value={draft.announcementPopupMessage || ''}
                  onChange={(e) => updateField('announcementPopupMessage', e.target.value)}
                  placeholder="এখানে ভিজিটর, বায়ার বা কর্মীদের জন্য আপনার গুরুত্বপূর্ণ ঘোষণা লিখুন..."
                  className={INPUT_CLASS}
                />
              </div>

              <ImageField
                label="নোটিশ ব্যানার / পোস্টার ছবি (ঐচ্ছিক)"
                value={draft.announcementPopupImageUrl || ''}
                onChange={(url) => updateField('announcementPopupImageUrl', url)}
                maxWidth={1000}
                maxHeight={650}
                maxBytes={120 * 1024}
                visible={draft.showAnnouncementPopupImage !== false}
                onToggleVisible={(next) => updateField('showAnnouncementPopupImage', next)}
                showToast={showToast}
              />
            </div>

            {/* Top Announcement Banner */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#08142E]">
                  উপরের ঘোষণা / নোটিশ বার (Announcement Bar)
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.showAnnouncementBar)}
                    onChange={(e) => updateField('showAnnouncementBar', e.target.checked)}
                    className="w-4 h-4 accent-[#08142E]"
                  />
                  <span>নোটিশ বার দেখান</span>
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className={LABEL_CLASS}>ঘোষণা বা নোটিশের লেখা</label>
                  <input
                    type="text"
                    value={draft.announcementText || ''}
                    onChange={(e) => updateField('announcementText', e.target.value)}
                    placeholder="যেমন: নতুন সিজনাল অর্ডার ও স্যাম্পল বুকিং চলছে..."
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>লিংকের লেখা</label>
                  <input
                    type="text"
                    value={draft.announcementLinkLabel || ''}
                    onChange={(e) => updateField('announcementLinkLabel', e.target.value)}
                    placeholder="যেমন: বিস্তারিত দেখুন"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>লিংক গন্তব্য (#contact, #products, /apply অথবা https://...)</label>
                <input
                  type="text"
                  value={draft.announcementLinkUrl || ''}
                  onChange={(e) => updateField('announcementLinkUrl', e.target.value)}
                  placeholder="#contact"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Header Navigation Labels */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                উপরের মেনু (Navigation Bar) ও বাটনের নাম
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS}>মেনু ১ (আমাদের সম্পর্কে)</label>
                  <input
                    type="text"
                    value={draft.navAboutLabel || ''}
                    onChange={(e) => updateField('navAboutLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>মেনু ২ (পণ্য ও সেবা)</label>
                  <input
                    type="text"
                    value={draft.navProductsLabel || ''}
                    onChange={(e) => updateField('navProductsLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>মেনু ৩ (সক্ষমতা)</label>
                  <input
                    type="text"
                    value={draft.navSustainabilityLabel || ''}
                    onChange={(e) => updateField('navSustainabilityLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>মেনু ৪ (গ্যালারি)</label>
                  <input
                    type="text"
                    value={draft.navGalleryLabel || ''}
                    onChange={(e) => updateField('navGalleryLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>মেনু ৫ (যোগাযোগ)</label>
                  <input
                    type="text"
                    value={draft.navContactLabel || ''}
                    onChange={(e) => updateField('navContactLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>হেডার বাটনের লেখা (যেমন: যোগাযোগ করুন)</label>
                  <input
                    type="text"
                    value={draft.headerCtaLabel || ''}
                    onChange={(e) => updateField('headerCtaLabel', e.target.value)}
                    placeholder="যোগাযোগ করুন"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={LABEL_CLASS}>হেডার বাটন কোথায় যাবে (#contact, #products, /apply অথবা https://...)</label>
                  <input
                    type="text"
                    value={draft.headerCtaTarget || '#contact'}
                    onChange={(e) => updateField('headerCtaTarget', e.target.value)}
                    placeholder="#contact"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Browser SEO Title & Description */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-extrabold text-[#08142E]">
                ব্রাউজার টাইটেল ও সার্চ বিবরণ (SEO)
              </h3>
              <div>
                <label className={LABEL_CLASS}>ওয়েবসাইট টাইটেল (Browser Tab Title)</label>
                <input
                  type="text"
                  value={draft.siteTitle || ''}
                  onChange={(e) => updateField('siteTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>সার্চ বিবরণ (Meta Description)</label>
                <textarea
                  rows={2}
                  value={draft.siteDescription || ''}
                  onChange={(e) => updateField('siteDescription', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        )}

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
              maxWidth={360}
              maxHeight={360}
              maxBytes={70 * 1024}
              visible={draft.showLogo !== false}
              onToggleVisible={(next) => updateField('showLogo', next)}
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
                  <label className={LABEL_CLASS}>প্রধান বাটন কোথায় যাবে</label>
                  <input
                    type="text"
                    value={draft.heroPrimaryCtaTarget || '#contact'}
                    onChange={(e) => updateField('heroPrimaryCtaTarget', e.target.value)}
                    placeholder="#contact, #products, /apply, https://..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>দ্বিতীয় লিংক লেখা</label>
                  <input
                    type="text"
                    value={draft.heroSecondaryCta}
                    onChange={(e) => updateField('heroSecondaryCta', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>দ্বিতীয় লিংক কোথায় যাবে</label>
                  <input
                    type="text"
                    value={draft.heroSecondaryCtaTarget || '/apply'}
                    onChange={(e) => updateField('heroSecondaryCtaTarget', e.target.value)}
                    placeholder="/apply, #products, /worker, /investor"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <ImageField
                label="হিরো ব্যানার ছবি (১৬:৯ হলে সবচেয়ে ভালো)"
                value={draft.heroImageUrl}
                onChange={(url) => updateField('heroImageUrl', url)}
                maxWidth={1280}
                maxHeight={820}
                maxBytes={160 * 1024}
                visible={draft.showHeroImage !== false}
                onToggleVisible={(next) => updateField('showHeroImage', next)}
                showToast={showToast}
              />
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#08142E]">
                  মূল পরিসংখ্যান ({toBengaliNumber(draft.metrics.length)}টি কার্ড)
                </h3>
                <button
                  type="button"
                  onClick={addMetric}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08142E] hover:bg-[#132856] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন পরিসংখ্যান যোগ</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draft.metrics.map((m, idx) => (
                  <div
                    key={m.id || idx}
                    className={`p-3.5 rounded-xl border space-y-2.5 transition ${
                      m.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1.5">
                        <span>পরিসংখ্যান #{toBengaliNumber(idx + 1)}</span>
                        {m.hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                            হাইড করা
                          </span>
                        )}
                      </span>
                      <ReorderControls
                        index={idx}
                        length={draft.metrics.length}
                        hidden={Boolean(m.hidden)}
                        onToggleHide={() => updateMetric(idx, { hidden: !m.hidden })}
                        onMoveUp={() => updateField('metrics', moveItem(draft.metrics, idx, -1))}
                        onMoveDown={() => updateField('metrics', moveItem(draft.metrics, idx, 1))}
                        onRemove={() => removeMetric(idx)}
                      />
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
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম (Eyebrow)</label>
                <input
                  type="text"
                  value={draft.aboutEyebrow || ''}
                  onChange={(e) => updateField('aboutEyebrow', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>আমাদের সম্পর্কে — প্রধান শিরোনাম</label>
                <input
                  type="text"
                  value={draft.aboutTitle}
                  onChange={(e) => updateField('aboutTitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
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
              maxBytes={130 * 1024}
              visible={draft.showAboutImage !== false}
              onToggleVisible={(next) => updateField('showAboutImage', next)}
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

            {/* Management / MD Message */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#08142E]">
                  মালিক / ব্যবস্থাপনা পরিচালকের বাণী ও ছবি
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showManagementSection !== false}
                    onChange={(e) => updateField('showManagementSection', e.target.checked)}
                    className="w-4 h-4 accent-[#08142E]"
                  />
                  <span>ওয়েবসাইটে দেখান</span>
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.managementEyebrow || ''}
                    onChange={(e) => updateField('managementEyebrow', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>সেকশন শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.managementTitle || ''}
                    onChange={(e) => updateField('managementTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>মালিক / পরিচালকের নাম</label>
                  <input
                    type="text"
                    value={draft.managementLeaderName || ''}
                    onChange={(e) => updateField('managementLeaderName', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>পদবি</label>
                  <input
                    type="text"
                    value={draft.managementLeaderRole || ''}
                    onChange={(e) => updateField('managementLeaderRole', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>বার্তা / বক্তব্য</label>
                <textarea
                  rows={4}
                  value={draft.managementMessage || ''}
                  onChange={(e) => updateField('managementMessage', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <ImageField
                label="মালিক / ব্যবস্থাপনা পরিচালকের ছবি (Upload বা URL)"
                value={draft.managementImageUrl || ''}
                onChange={(url) => updateField('managementImageUrl', url)}
                maxWidth={720}
                maxHeight={800}
                maxBytes={110 * 1024}
                visible={draft.showManagementImage !== false}
                onToggleVisible={(next) => updateField('showManagementImage', next)}
                showToast={showToast}
              />
            </div>

            {/* Team Members (Managers, Supervisors, Officers) */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#08142E]">
                    ম্যানেজমেন্ট ও টিম সদস্যবৃন্দ ({toBengaliNumber(teamMembers.length)} জন)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    মালিকের ছবির নিচে ম্যানেজার, সুপারভাইজার, কোয়ালিটি ইনচার্জ ও অন্যান্য কর্মকর্তাদের ছবিসহ তথ্য এখানে যোগ ও সম্পাদনা করুন।
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showTeamSection !== false}
                      onChange={(e) => updateField('showTeamSection', e.target.checked)}
                      className="w-4 h-4 accent-[#08142E]"
                    />
                    <span>টিম সেকশন দেখান</span>
                  </label>
                  <button
                    type="button"
                    onClick={addTeamMember}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#08142E] hover:bg-[#132856] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>নতুন সদস্য যোগ করুন</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS}>টিম সেকশন ছোট শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.teamSectionEyebrow || ''}
                    onChange={(e) => updateField('teamSectionEyebrow', e.target.value)}
                    placeholder="ম্যানেজমেন্ট টিম"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>টিম সেকশন প্রধান শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.teamSectionTitle || ''}
                    onChange={(e) => updateField('teamSectionTitle', e.target.value)}
                    placeholder="আমাদের নেতৃত্ব ও দায়িত্বপ্রাপ্ত টিম"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>টিম সেকশন সাবটাইটেল</label>
                  <input
                    type="text"
                    value={draft.teamSectionSubtitle || ''}
                    onChange={(e) => updateField('teamSectionSubtitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {teamMembers.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-600">
                  এখনো কোনো ম্যানেজার বা টিম সদস্য যুক্ত করা হয়নি। উপরে &quot;নতুন সদস্য যোগ করুন&quot; বাটনে ক্লিক করুন।
                </div>
              ) : (
                <div className="space-y-4">
                  {teamMembers.map((member, idx) => (
                    <div
                      key={member.id}
                      className={`p-4 rounded-xl border space-y-3 transition ${
                        member.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#08142E] inline-flex items-center gap-2">
                          <span>সদস্য #{toBengaliNumber(idx + 1)} — {member.name || 'নাম নেই'}</span>
                          {member.hidden && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                              হাইড করা
                            </span>
                          )}
                        </span>
                        <ReorderControls
                          index={idx}
                          length={teamMembers.length}
                          hidden={Boolean(member.hidden)}
                          onToggleHide={() =>
                            updateTeamMember(member.id, { hidden: !member.hidden })
                          }
                          onMoveUp={() =>
                            updateField('teamMembers', moveItem(teamMembers, idx, -1))
                          }
                          onMoveDown={() =>
                            updateField('teamMembers', moveItem(teamMembers, idx, 1))
                          }
                          onRemove={() => removeTeamMember(member.id)}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className={LABEL_CLASS}>পূর্ণ নাম</label>
                          <input
                            type="text"
                            value={member.name}
                            onChange={(e) => updateTeamMember(member.id, { name: e.target.value })}
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>পদবি</label>
                          <input
                            type="text"
                            value={member.role}
                            onChange={(e) => updateTeamMember(member.id, { role: e.target.value })}
                            placeholder="যেমন: ফ্যাক্টরি ম্যানেজার"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>বিভাগ / শাখা (ঐচ্ছিক)</label>
                          <input
                            type="text"
                            value={member.department || ''}
                            onChange={(e) =>
                              updateTeamMember(member.id, { department: e.target.value })
                            }
                            placeholder="যেমন: উৎপাদন / কোয়ালিটি"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className={LABEL_CLASS}>ফোন নম্বর (ঐচ্ছিক)</label>
                          <input
                            type="text"
                            value={member.phone || ''}
                            onChange={(e) => updateTeamMember(member.id, { phone: e.target.value })}
                            placeholder="01XXXXXXXXX"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>ইমেইল (ঐচ্ছিক)</label>
                          <input
                            type="text"
                            value={member.email || ''}
                            onChange={(e) => updateTeamMember(member.id, { email: e.target.value })}
                            placeholder="name@texwareofficial.store"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>সংক্ষিপ্ত পরিচয় / দায়িত্ব (ঐচ্ছিক)</label>
                        <textarea
                          rows={2}
                          value={member.bio || ''}
                          onChange={(e) => updateTeamMember(member.id, { bio: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      </div>

                      <ImageField
                        label="সদস্যের ছবি"
                        value={member.photoUrl || ''}
                        onChange={(url) => updateTeamMember(member.id, { photoUrl: url })}
                        maxWidth={560}
                        maxHeight={600}
                        maxBytes={80 * 1024}
                        showToast={showToast}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'products' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম</label>
                <input
                  type="text"
                  value={draft.productsEyebrow || ''}
                  onChange={(e) => updateField('productsEyebrow', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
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
                <label className={LABEL_CLASS}>ফিল্টার “সবগুলো” লেখা</label>
                <input
                  type="text"
                  value={draft.productsAllFilterLabel || ''}
                  onChange={(e) => updateField('productsAllFilterLabel', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>সেকশন সাবটাইটেল</label>
                <input
                  type="text"
                  value={draft.productsSectionSubtitle}
                  onChange={(e) => updateField('productsSectionSubtitle', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>প্রতি কার্ডের বাটন লেখা</label>
                <input
                  type="text"
                  value={draft.productQuoteButtonLabel || ''}
                  onChange={(e) => updateField('productQuoteButtonLabel', e.target.value)}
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
                  className={`p-4 rounded-xl border space-y-3 transition ${
                    p.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-2">
                      <span>পণ্য #{toBengaliNumber(idx + 1)}</span>
                      {p.hidden && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                          হাইড করা
                        </span>
                      )}
                    </span>
                    <ReorderControls
                      index={idx}
                      length={draft.products.length}
                      hidden={Boolean(p.hidden)}
                      onToggleHide={() => updateProduct(p.id, { hidden: !p.hidden })}
                      onMoveUp={() => updateField('products', moveItem(draft.products, idx, -1))}
                      onMoveDown={() => updateField('products', moveItem(draft.products, idx, 1))}
                      onRemove={() => removeProduct(p.id)}
                    />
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
                    maxWidth={820}
                    maxHeight={620}
                    maxBytes={95 * 1024}
                    showToast={showToast}
                  />
                </div>
              ))}
            </div>

            {/* Photo Gallery Editor */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#08142E]">
                  কারখানা ও প্রোডাকশন ফটো গ্যালারি ({toBengaliNumber(galleryItems.length)}টি)
                </h3>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.showGallerySection)}
                      onChange={(e) => updateField('showGallerySection', e.target.checked)}
                      className="w-4 h-4 accent-[#08142E]"
                    />
                    <span>গ্যালারি দেখান</span>
                  </label>
                  <button
                    type="button"
                    onClick={addGalleryItem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08142E] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ছবি যোগ</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>গ্যালারি শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.gallerySectionTitle || ''}
                    onChange={(e) => updateField('gallerySectionTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>গ্যালারি সাবটাইটেল</label>
                  <input
                    type="text"
                    value={draft.gallerySectionSubtitle || ''}
                    onChange={(e) => updateField('gallerySectionSubtitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-3">
                {galleryItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border space-y-3 transition ${
                      item.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-2">
                        <span>ছবি #{toBengaliNumber(idx + 1)}</span>
                        {item.hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                            হাইড করা
                          </span>
                        )}
                      </span>
                      <ReorderControls
                        index={idx}
                        length={galleryItems.length}
                        hidden={Boolean(item.hidden)}
                        onToggleHide={() => updateGalleryItem(item.id, { hidden: !item.hidden })}
                        onMoveUp={() => updateField('galleryItems', moveItem(galleryItems, idx, -1))}
                        onMoveDown={() => updateField('galleryItems', moveItem(galleryItems, idx, 1))}
                        onRemove={() => removeGalleryItem(item.id)}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateGalleryItem(item.id, { title: e.target.value })}
                        placeholder="ছবির শিরোনাম"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={item.caption || ''}
                        onChange={(e) => updateGalleryItem(item.id, { caption: e.target.value })}
                        placeholder="সংক্ষিপ্ত ক্যাপশন (ঐচ্ছিক)"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <ImageField
                      label="গ্যালারি ছবি"
                      value={item.imageUrl}
                      onChange={(url) => updateGalleryItem(item.id, { imageUrl: url })}
                      maxWidth={900}
                      maxHeight={640}
                      maxBytes={100 * 1024}
                      showToast={showToast}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'sustainability' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম</label>
                <input
                  type="text"
                  value={draft.sustainabilityEyebrow || ''}
                  onChange={(e) => updateField('sustainabilityEyebrow', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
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
              maxWidth={1000}
              maxHeight={720}
              maxBytes={130 * 1024}
              visible={draft.showSustainabilityImage !== false}
              onToggleVisible={(next) => updateField('showSustainabilityImage', next)}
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
              {draft.sustainabilityPoints.map((pt, idx) => (
                <div
                  key={pt.id}
                  className={`p-3.5 rounded-xl border space-y-2 transition ${
                    pt.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex-1 min-w-[200px] flex items-center gap-2">
                      <input
                        type="text"
                        value={pt.title}
                        onChange={(e) => updateSustainabilityPoint(pt.id, { title: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      {pt.hidden && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold shrink-0">
                          হাইড
                        </span>
                      )}
                    </div>
                    <ReorderControls
                      index={idx}
                      length={draft.sustainabilityPoints.length}
                      hidden={Boolean(pt.hidden)}
                      onToggleHide={() => updateSustainabilityPoint(pt.id, { hidden: !pt.hidden })}
                      onMoveUp={() =>
                        updateField('sustainabilityPoints', moveItem(draft.sustainabilityPoints, idx, -1))
                      }
                      onMoveDown={() =>
                        updateField('sustainabilityPoints', moveItem(draft.sustainabilityPoints, idx, 1))
                      }
                      onRemove={() => removeSustainabilityPoint(pt.id)}
                    />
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.certificationsEyebrow || ''}
                    onChange={(e) => updateField('certificationsEyebrow', e.target.value)}
                    className={INPUT_CLASS}
                  />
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
              </div>

              <div className="space-y-3">
                {draft.certifications.map((cert, idx) => (
                  <div
                    key={cert.id}
                    className={`p-3.5 rounded-xl border space-y-2.5 transition ${
                      cert.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-2">
                        <span>সনদ #{toBengaliNumber(idx + 1)}</span>
                        {cert.hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                            হাইড করা
                          </span>
                        )}
                      </span>
                      <ReorderControls
                        index={idx}
                        length={draft.certifications.length}
                        hidden={Boolean(cert.hidden)}
                        onToggleHide={() => updateCertification(cert.id, { hidden: !cert.hidden })}
                        onMoveUp={() =>
                          updateField('certifications', moveItem(draft.certifications, idx, -1))
                        }
                        onMoveDown={() =>
                          updateField('certifications', moveItem(draft.certifications, idx, 1))
                        }
                        onRemove={() => removeCertification(cert.id)}
                      />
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম</label>
                <input
                  type="text"
                  value={draft.clientsEyebrow || ''}
                  onChange={(e) => updateField('clientsEyebrow', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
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
                {draft.clients.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-xl border space-y-2 transition ${
                      c.hidden ? 'bg-amber-50/50 border-amber-200 opacity-85' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex-1 min-w-[140px] flex items-center gap-2">
                        <input
                          type="text"
                          value={c.name}
                          onChange={(e) => updateClient(c.id, { name: e.target.value })}
                          placeholder="প্রতিষ্ঠানের নাম"
                          className={INPUT_CLASS}
                        />
                        {c.hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold shrink-0">
                            হাইড
                          </span>
                        )}
                      </div>
                      <ReorderControls
                        index={idx}
                        length={draft.clients.length}
                        hidden={Boolean(c.hidden)}
                        onToggleHide={() => updateClient(c.id, { hidden: !c.hidden })}
                        onMoveUp={() => updateField('clients', moveItem(draft.clients, idx, -1))}
                        onMoveDown={() => updateField('clients', moveItem(draft.clients, idx, 1))}
                        onRemove={() => removeClient(c.id)}
                      />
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
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>উপরের ছোট শিরোনাম</label>
                <input
                  type="text"
                  value={draft.contactEyebrow || ''}
                  onChange={(e) => updateField('contactEyebrow', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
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
              <div className="space-y-2">
                <label className={LABEL_CLASS}>ফোন লেবেল</label>
                <input
                  type="text"
                  value={draft.contactPhoneLabel || ''}
                  onChange={(e) => updateField('contactPhoneLabel', e.target.value)}
                  className={INPUT_CLASS}
                />
                <label className={LABEL_CLASS}>ফোন নম্বর</label>
                <input
                  type="text"
                  value={draft.contactPhone}
                  onChange={(e) => updateField('contactPhone', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-2">
                <label className={LABEL_CLASS}>ইমেইল লেবেল</label>
                <input
                  type="text"
                  value={draft.contactEmailLabel || ''}
                  onChange={(e) => updateField('contactEmailLabel', e.target.value)}
                  className={INPUT_CLASS}
                />
                <label className={LABEL_CLASS}>ইমেইল ঠিকানা</label>
                <input
                  type="text"
                  value={draft.contactEmail}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-2">
                <label className={LABEL_CLASS}>সময়সূচি লেবেল</label>
                <input
                  type="text"
                  value={draft.businessHoursLabel || ''}
                  onChange={(e) => updateField('businessHoursLabel', e.target.value)}
                  className={INPUT_CLASS}
                />
                <label className={LABEL_CLASS}>অফিস সময়সূচি</label>
                <input
                  type="text"
                  value={draft.businessHours}
                  onChange={(e) => updateField('businessHours', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className={LABEL_CLASS}>হোয়াটসঅ্যাপ নম্বর (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={draft.whatsappNumber || ''}
                  onChange={(e) => updateField('whatsappNumber', e.target.value)}
                  placeholder="88017xxxxxxxx"
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={draft.whatsappButtonLabel || ''}
                  onChange={(e) => updateField('whatsappButtonLabel', e.target.value)}
                  placeholder="বাটন লেখা"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-2">
                <label className={LABEL_CLASS}>ফেসবুক পেজ লিংক (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={draft.facebookUrl || ''}
                  onChange={(e) => updateField('facebookUrl', e.target.value)}
                  placeholder="https://facebook.com/..."
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={draft.facebookButtonLabel || ''}
                  onChange={(e) => updateField('facebookButtonLabel', e.target.value)}
                  placeholder="বাটন লেখা"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-2">
                <label className={LABEL_CLASS}>গুগল ম্যাপ লিংক (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={draft.googleMapUrl || ''}
                  onChange={(e) => updateField('googleMapUrl', e.target.value)}
                  placeholder="https://maps.google.com/..."
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={draft.googleMapButtonLabel || ''}
                  onChange={(e) => updateField('googleMapButtonLabel', e.target.value)}
                  placeholder="বাটন লেখা"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-extrabold text-[#08142E]">বার্তা / কোটেশন ফর্মের লেখা ও লেবেল</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS}>ফর্মের শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.inquiryFormTitle || ''}
                    onChange={(e) => updateField('inquiryFormTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>ফর্মের সাবটাইটেল</label>
                  <input
                    type="text"
                    value={draft.inquiryFormSubtitle || ''}
                    onChange={(e) => updateField('inquiryFormSubtitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>সাবমিট বাটন লেখা</label>
                  <input
                    type="text"
                    value={draft.inquirySubmitLabel || ''}
                    onChange={(e) => updateField('inquirySubmitLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS}>নাম ফিল্ড লেবেল</label>
                  <input
                    type="text"
                    value={draft.inquiryNameLabel || ''}
                    onChange={(e) => updateField('inquiryNameLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>প্রতিষ্ঠান ফিল্ড লেবেল</label>
                  <input
                    type="text"
                    value={draft.inquiryCompanyLabel || ''}
                    onChange={(e) => updateField('inquiryCompanyLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>মোবাইল ফিল্ড লেবেল</label>
                  <input
                    type="text"
                    value={draft.inquiryPhoneLabel || ''}
                    onChange={(e) => updateField('inquiryPhoneLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>ইমেইল ফিল্ড লেবেল</label>
                  <input
                    type="text"
                    value={draft.inquiryEmailLabel || ''}
                    onChange={(e) => updateField('inquiryEmailLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>বিষয় ফিল্ড লেবেল</label>
                  <input
                    type="text"
                    value={draft.inquirySubjectLabel || ''}
                    onChange={(e) => updateField('inquirySubjectLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>বার্তা ফিল্ড লেবেল</label>
                  <input
                    type="text"
                    value={draft.inquiryMessageLabel || ''}
                    onChange={(e) => updateField('inquiryMessageLabel', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>সফল সাবমিট শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.inquirySuccessTitle || ''}
                    onChange={(e) => updateField('inquirySuccessTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>সফল সাবমিট বার্তা</label>
                  <input
                    type="text"
                    value={draft.inquirySuccessMessage || ''}
                    onChange={(e) => updateField('inquirySuccessMessage', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <h3 className="text-sm font-extrabold text-[#08142E]">ফুটার ও পোর্টাল লিংকসমূহ</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>দ্রুত লিংক কলাম শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.footerQuickLinksTitle || ''}
                    onChange={(e) => updateField('footerQuickLinksTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>পোর্টাল কলাম শিরোনাম</label>
                  <input
                    type="text"
                    value={draft.footerPortalTitle || ''}
                    onChange={(e) => updateField('footerPortalTitle', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>কপিরাইট লেখা (বাম)</label>
                  <input
                    type="text"
                    value={draft.footerNote}
                    onChange={(e) => updateField('footerNote', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>ফুটার ছোট লেখা (ডান)</label>
                  <input
                    type="text"
                    value={draft.footerRightNote || ''}
                    onChange={(e) => updateField('footerRightNote', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    toggleKey: 'showWorkerLoginLink' as const,
                    labelKey: 'footerWorkerLabel' as const,
                    title: 'শ্রমিক পোর্টাল লগইন (/worker)',
                  },
                  {
                    toggleKey: 'showInvestorPortalLink' as const,
                    labelKey: 'footerInvestorLabel' as const,
                    title: 'ইনভেস্টর পোর্টাল লগইন (/investor)',
                  },
                  {
                    toggleKey: 'showApplyLink' as const,
                    labelKey: 'footerApplyLabel' as const,
                    title: 'অনলাইন নিয়োগ ফরম (/apply)',
                  },
                  {
                    toggleKey: 'showUserAppLink' as const,
                    labelKey: 'footerUserAppLabel' as const,
                    title: 'বেতন ক্যালকুলেটর অ্যাপ (/user)',
                  },
                  {
                    toggleKey: 'showInstallAppLink' as const,
                    labelKey: 'footerInstallLabel' as const,
                    title: 'ওয়েব অ্যাপ ইনস্টল লিংক',
                  },
                ].map((opt) => {
                  const checked =
                    opt.toggleKey === 'showInstallAppLink'
                      ? draft.showInstallAppLink !== false
                      : Boolean(draft[opt.toggleKey]);
                  return (
                    <div
                      key={opt.toggleKey}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2"
                    >
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => updateField(opt.toggleKey, e.target.checked)}
                          className="w-4 h-4 accent-[#08142E]"
                        />
                        <span>{opt.title}</span>
                      </label>
                      <input
                        type="text"
                        value={(draft[opt.labelKey] as string) || ''}
                        onChange={(e) => updateField(opt.labelKey, e.target.value)}
                        placeholder="লিংকের লেখা"
                        className={INPUT_CLASS}
                      />
                    </div>
                  );
                })}
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 space-y-1 flex flex-col justify-center">
                  <div className="text-xs font-bold text-emerald-900">
                    অ্যাডমিন প্যানেল লগইন (গোপন লিংক)
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    পাবলিক ড্যাশবোর্ড বা ফুটারে কোনো অ্যাডমিন বাটন দেখানো হবে না। শুধুমাত্র <span className="font-mono font-bold">texwareofficial.store/admin</span> লিখলে অ্যাডমিন লগইন ওপেন হবে।
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'inbox' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#08142E]">
                  কোটেশন মেসেজ ({toBengaliNumber(inquiries.length)}টি বার্তা)
                </h3>
                <p className="text-xs text-slate-500">
                  পাবলিক ওয়েবসাইটের “সরাসরি বার্তা বা কোটেশন পাঠান” ফর্ম থেকে আসা সকল বার্তা এখানে সংরক্ষিত থাকে।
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

      {/* Admin Live Preview Modal for Announcement Popup Notice */}
      {previewNoticeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewNoticeOpen(false)}
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="bg-[#08142E] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4 text-white" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-bold uppercase tracking-wider text-white/90 truncate">
                    {draft.announcementPopupBadge || 'গুরুত্বপূর্ণ নোটিশ'}
                  </div>
                  {draft.announcementPopupDate?.trim() && (
                    <div className="text-[11px] text-white/75 truncate">
                      {draft.announcementPopupDate}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNoticeOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="প্রিভিউ বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {draft.showAnnouncementPopupImage !== false && draft.announcementPopupImageUrl?.trim() && (
                <div className="w-full aspect-[16/9] bg-slate-100 border-b border-slate-200 overflow-hidden">
                  <img
                    src={draft.announcementPopupImageUrl}
                    alt={draft.announcementPopupTitle || 'নোটিশ ব্যানার'}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                  {draft.announcementPopupTitle?.trim() || 'নোটিশের শিরোনাম এখনো লেখা হয়নি'}
                </h3>
                <p className="text-[14.5px] text-red-600 font-medium leading-relaxed whitespace-pre-line">
                  {draft.announcementPopupMessage?.trim() ||
                    'এখানে আপনার বিস্তারিত ঘোষণা বা নোটিশ দেখাবে।'}
                </p>
              </div>
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setPreviewNoticeOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                {draft.announcementPopupCloseLabel || 'বন্ধ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Sticky Save Bar when there are unsaved changes */}
      {dirty && (
        <div className="sticky bottom-3 z-40 mx-auto max-w-3xl bg-[#08142E] text-white rounded-xl border border-white/15 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span>আপনার আপলোড করা ছবি ও পরিবর্তন এখনো সংরক্ষণ করা হয়নি</span>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'সংরক্ষণ হচ্ছে...' : 'এখনই সংরক্ষণ ও লাইভ করুন'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
