import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Globe,
  Image as ImageIcon,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Phone,
  Send,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import { WebsiteContentSettings } from '../types';
import { DEFAULT_WEBSITE_CONTENT, WEBSITE_THEME_PRESETS } from '../lib/websiteDefaults';
import { subscribeWebsiteContent, submitWebsiteInquiry } from '../lib/firebase';
import { normalizeImageUrl } from '../lib/imageUtils';

interface PublicCorporateSiteProps {
  onNavigatePortal: (tab: 'worker' | 'investor' | 'apply' | 'user') => void;
  onOpenInstallModal?: () => void;
  showToast: (msg: string) => void;
  isAdminPreview?: boolean;
  onExitPreview?: () => void;
}

export const PublicCorporateSite: React.FC<PublicCorporateSiteProps> = ({
  onNavigatePortal,
  onOpenInstallModal,
  showToast,
  isAdminPreview = false,
  onExitPreview,
}) => {
  const [content, setContent] = useState<WebsiteContentSettings>(DEFAULT_WEBSITE_CONTENT);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>(
    DEFAULT_WEBSITE_CONTENT.productsAllFilterLabel || 'সবগুলো'
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, string>>({});
  const [noticeDismissed, setNoticeDismissed] = useState(false);

  // Inquiry form state
  const [inqName, setInqName] = useState('');
  const [inqCompany, setInqCompany] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqSubject, setInqSubject] = useState('');
  const [inqMessage, setInqMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const unsub = subscribeWebsiteContent((next) => {
      setContent(next);
    });
    return () => unsub();
  }, []);

  // Sync browser title and meta tags from Admin settings
  useEffect(() => {
    if (typeof document === 'undefined' || isAdminPreview) return;
    const rawTitle = (content.siteTitle || '').trim();
    const cleanedTitle = rawTitle
      .replace(/\s*[-—|·]?\s*কারখানা\s*ব্যবস্থাপনা\s*/g, '')
      .trim();
    const computedTitle = cleanedTitle || content.brandName?.trim() || 'টেক্স ওয়ার অ্যাপারেলস';
    document.title = computedTitle;
    const ogTitleEl = document.querySelector('meta[property="og:title"]');
    if (ogTitleEl) ogTitleEl.setAttribute('content', computedTitle);
    const appleTitleEl = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitleEl) appleTitleEl.setAttribute('content', content.brandName?.trim() || 'টেক্স ওয়ার অ্যাপারেলস');
    if (content.siteDescription?.trim()) {
      const descEl = document.querySelector('meta[name="description"]');
      if (descEl) descEl.setAttribute('content', content.siteDescription.trim());
    }
  }, [content.siteTitle, content.siteDescription, content.brandName, isAdminPreview]);

  const theme =
    WEBSITE_THEME_PRESETS[content.themePreset || 'navy'] || WEBSITE_THEME_PRESETS.navy;

  const isImageBroken = (key: string, url?: string) => {
    const clean = normalizeImageUrl(url);
    return !clean || brokenImages[key] === clean;
  };

  const markImageBroken = (key: string, url?: string) => {
    const clean = normalizeImageUrl(url);
    if (!clean) return;
    setBrokenImages((prev) => (prev[key] === clean ? prev : { ...prev, [key]: clean }));
  };

  const protectContent = content.protectContent !== false;
  const blockScreenshots = protectContent && content.blockScreenshots !== false;
  const blockPrint = content.blockPrint !== false;
  const showImageWatermark = Boolean(content.showImageWatermark);
  const watermarkText = (content.imageWatermarkText || content.brandName || 'texwareofficial.store').trim();
  const showProtectionNotice = content.showProtectionNotice !== false;
  const protectionNoticeText =
    content.protectionNoticeText?.trim() ||
    'এই ওয়েবসাইটের ছবি ও তথ্য সংরক্ষিত — স্ক্রিনশট, ডাউনলোড বা কপি করা নিষিদ্ধ।';

  const [screenshotShieldActive, setScreenshotShieldActive] = useState(false);
  const shieldTimerRef = useRef<number | null>(null);
  const lastNoticeAtRef = useRef<number>(0);

  const triggerProtectionNotice = useCallback(() => {
    if (!protectContent || !showProtectionNotice) return;
    const now = Date.now();
    if (now - lastNoticeAtRef.current < 2200) return;
    lastNoticeAtRef.current = now;
    showToast(protectionNoticeText);
  }, [protectContent, showProtectionNotice, protectionNoticeText, showToast]);

  const flashScreenshotShield = useCallback(
    (durationMs: number = 2200) => {
      if (!blockScreenshots || isAdminPreview) return;
      setScreenshotShieldActive(true);
      if (shieldTimerRef.current) {
        window.clearTimeout(shieldTimerRef.current);
      }
      shieldTimerRef.current = window.setTimeout(() => {
        if (typeof document !== 'undefined' && !document.hidden) {
          setScreenshotShieldActive(false);
        }
        shieldTimerRef.current = null;
      }, durationMs);
    },
    [blockScreenshots, isAdminPreview]
  );

  useEffect(() => {
    return () => {
      if (shieldTimerRef.current) {
        window.clearTimeout(shieldTimerRef.current);
      }
    };
  }, []);

  const isEditableTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  };

  useEffect(() => {
    if (!protectContent || typeof window === 'undefined') return;

    const clearClipboardSilently = () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText('').catch(() => {});
        }
      } catch {
        // Ignore clipboard permission errors
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const code = (e.code || '').toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (
        blockScreenshots &&
        (key === 'printscreen' ||
          code === 'printscreen' ||
          (e.metaKey && e.shiftKey && (key === '3' || key === '4' || key === '5' || key === 's')) ||
          (e.ctrlKey && e.shiftKey && key === 's'))
      ) {
        e.preventDefault();
        clearClipboardSilently();
        flashScreenshotShield(2500);
        triggerProtectionNotice();
        return;
      }

      if (key === 'f12') {
        e.preventDefault();
        triggerProtectionNotice();
        return;
      }
      if (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) {
        e.preventDefault();
        triggerProtectionNotice();
        return;
      }
      if (ctrlOrMeta && e.altKey && (key === 'i' || key === 'j' || key === 'c' || key === 'u')) {
        e.preventDefault();
        triggerProtectionNotice();
        return;
      }
      if (ctrlOrMeta && (key === 's' || key === 'u' || (blockPrint && key === 'p'))) {
        e.preventDefault();
        triggerProtectionNotice();
        return;
      }
      if (ctrlOrMeta && key === 'c' && !isEditableTarget(e.target)) {
        e.preventDefault();
        triggerProtectionNotice();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!blockScreenshots) return;
      const key = e.key.toLowerCase();
      const code = (e.code || '').toLowerCase();
      if (key === 'printscreen' || code === 'printscreen') {
        clearClipboardSilently();
        flashScreenshotShield(2500);
        triggerProtectionNotice();
      }
    };

    const handleVisibilityChange = () => {
      if (!blockScreenshots || isAdminPreview) return;
      if (document.hidden) {
        setScreenshotShieldActive(true);
      } else {
        if (shieldTimerRef.current) window.clearTimeout(shieldTimerRef.current);
        shieldTimerRef.current = window.setTimeout(() => {
          setScreenshotShieldActive(false);
          shieldTimerRef.current = null;
        }, 220);
      }
    };

    const handleWindowBlur = () => {
      if (!blockScreenshots || isAdminPreview) return;
      setScreenshotShieldActive(true);
    };

    const handleWindowFocus = () => {
      if (!blockScreenshots || isAdminPreview) return;
      if (shieldTimerRef.current) window.clearTimeout(shieldTimerRef.current);
      shieldTimerRef.current = window.setTimeout(() => {
        if (!document.hidden) {
          setScreenshotShieldActive(false);
        }
        shieldTimerRef.current = null;
      }, 220);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!blockScreenshots || isAdminPreview) return;
      // Many Android devices trigger screenshot on 3-finger swipe
      if (e.touches && e.touches.length >= 3) {
        flashScreenshotShield(1800);
        triggerProtectionNotice();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('touchstart', handleTouchStart);
    };
  }, [protectContent, blockScreenshots, blockPrint, isAdminPreview, flashScreenshotShield, triggerProtectionNotice]);

  const handleProtectedContextMenu = (e: React.MouseEvent) => {
    if (!protectContent || isEditableTarget(e.target)) return;
    e.preventDefault();
    triggerProtectionNotice();
  };

  const handleProtectedDragStart = (e: React.DragEvent) => {
    if (!protectContent) return;
    e.preventDefault();
  };

  const handleProtectedCopy = (e: React.ClipboardEvent) => {
    if (!protectContent || isEditableTarget(e.target)) return;
    e.preventDefault();
    triggerProtectionNotice();
  };

  const renderImageShield = (showWatermarkHere: boolean = true) => {
    if (!protectContent && !(showImageWatermark && showWatermarkHere)) return null;
    return (
      <div
        aria-hidden="true"
        onContextMenu={(e) => {
          if (protectContent) {
            e.preventDefault();
            triggerProtectionNotice();
          }
        }}
        onDragStart={(e) => {
          if (protectContent) e.preventDefault();
        }}
        className={`absolute inset-0 z-10 select-none flex items-center justify-center overflow-hidden ${
          showImageWatermark && showWatermarkHere ? 'tw-watermark-pattern' : ''
        }`}
      >
        {showImageWatermark && showWatermarkHere && watermarkText && (
          <span className="text-white/25 font-bold text-xs sm:text-sm tracking-widest uppercase -rotate-24 whitespace-nowrap px-3 py-1 drop-shadow-sm pointer-events-none select-none">
            {watermarkText}
          </span>
        )}
      </div>
    );
  };

  // Filtered visible items (admin can hide any individual item without deleting it)
  const visibleMetrics = useMemo(
    () => (content.metrics || []).filter((m) => !m.hidden),
    [content.metrics]
  );
  const visibleProducts = useMemo(
    () => (content.products || []).filter((p) => !p.hidden),
    [content.products]
  );
  const visibleGalleryItems = useMemo(
    () => (content.galleryItems || []).filter((g) => !g.hidden),
    [content.galleryItems]
  );
  const visibleSustainabilityPoints = useMemo(
    () => (content.sustainabilityPoints || []).filter((s) => !s.hidden),
    [content.sustainabilityPoints]
  );
  const visibleCertifications = useMemo(
    () => (content.certifications || []).filter((c) => !c.hidden),
    [content.certifications]
  );
  const visibleClients = useMemo(
    () => (content.clients || []).filter((c) => !c.hidden),
    [content.clients]
  );
  const visibleTeamMembers = useMemo(
    () => (content.teamMembers || []).filter((m) => !m.hidden),
    [content.teamMembers]
  );

  const allFilterLabel = (content.productsAllFilterLabel || 'সবগুলো').trim();

  const categories = useMemo(() => {
    const list = Array.from(
      new Set(
        visibleProducts
          .map((p) => (p.category || '').trim())
          .filter(Boolean)
      )
    );
    return [allFilterLabel, ...list];
  }, [visibleProducts, allFilterLabel]);

  useEffect(() => {
    if (!categories.includes(activeCategory)) {
      setActiveCategory(allFilterLabel);
    }
  }, [categories, activeCategory, allFilterLabel]);

  const filteredProducts = useMemo(() => {
    if (activeCategory === allFilterLabel) return visibleProducts;
    return visibleProducts.filter((p) => (p.category || '').trim() === activeCategory);
  }, [visibleProducts, activeCategory, allFilterLabel]);

  const showHero = content.showHeroSection !== false;
  const showMetrics = content.showMetricsSection !== false;
  const showAbout = content.showAboutSection !== false;
  const showManagement = content.showManagementSection !== false;
  const showTeam = content.showTeamSection !== false;
  const showProducts = content.showProductsSection !== false;
  const showGallery = content.showGallerySection === true;
  const showSustainability = content.showSustainabilitySection !== false;
  const showCertifications = content.showCertificationsSection !== false;
  const showClients = content.showClientsSection !== false;
  const showContact = content.showContactSection !== false;
  const showInquiryForm = content.showInquiryForm !== false;
  const showHeaderCta = content.showHeaderCta !== false;
  const showInstallLink = content.showInstallAppLink !== false && Boolean(onOpenInstallModal);
  const showLogo = content.showLogo !== false;
  const showHeroImage = content.showHeroImage !== false;
  const showAboutImage = content.showAboutImage !== false;
  const showManagementImage = content.showManagementImage !== false;
  const showSustainabilityImage = content.showSustainabilityImage !== false;

  // Dynamically build nav links based on visible sections & Admin labels (max 5 links)
  const navItems = useMemo(() => {
    const list: { label: string; href: string }[] = [];
    if (showAbout) list.push({ label: content.navAboutLabel || 'আমাদের সম্পর্কে', href: '#about' });
    if (showProducts) list.push({ label: content.navProductsLabel || 'পণ্য ও সেবা', href: '#products' });
    if (showSustainability) list.push({ label: content.navSustainabilityLabel || 'সক্ষমতা', href: '#sustainability' });
    if (showGallery) list.push({ label: content.navGalleryLabel || 'গ্যালারি', href: '#gallery' });
    if (showContact) list.push({ label: content.navContactLabel || 'যোগাযোগ', href: '#contact' });
    return list;
  }, [
    showAbout,
    showProducts,
    showSustainability,
    showGallery,
    showContact,
    content.navAboutLabel,
    content.navProductsLabel,
    content.navSustainabilityLabel,
    content.navGalleryLabel,
    content.navContactLabel,
  ]);

  const scrollToSection = (selector: string) => {
    setMobileMenuOpen(false);
    const el = document.querySelector(selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navigateTarget = (target?: string, fallbackAnchor: string = '#contact') => {
    const raw = (target || fallbackAnchor).trim();
    if (!raw) {
      scrollToSection(fallbackAnchor);
      return;
    }

    const normalized = raw.toLowerCase().replace(/\/+$/, '');
    if (
      normalized === '/apply' ||
      normalized === 'apply' ||
      normalized === '#apply' ||
      normalized === '#/apply'
    ) {
      onNavigatePortal('apply');
      return;
    }
    if (
      normalized === '/worker' ||
      normalized === 'worker' ||
      normalized === '#worker' ||
      normalized === '#/worker'
    ) {
      onNavigatePortal('worker');
      return;
    }
    if (
      normalized === '/investor' ||
      normalized === 'investor' ||
      normalized === '#investor' ||
      normalized === '#/investor'
    ) {
      onNavigatePortal('investor');
      return;
    }
    if (
      normalized === '/user' ||
      normalized === 'user' ||
      normalized === '#user' ||
      normalized === '#/user'
    ) {
      onNavigatePortal('user');
      return;
    }
    if (raw.startsWith('#')) {
      scrollToSection(raw);
      return;
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      try {
        const parsed = new URL(raw);
        const path = parsed.pathname.toLowerCase().replace(/\/+$/, '');
        const isSameOrMainDomain =
          parsed.origin === window.location.origin ||
          parsed.hostname.includes('texwareofficial.store');
        if (isSameOrMainDomain) {
          if (path === '/apply') {
            onNavigatePortal('apply');
            return;
          }
          if (path === '/worker') {
            onNavigatePortal('worker');
            return;
          }
          if (path === '/investor') {
            onNavigatePortal('investor');
            return;
          }
          if (path === '/user') {
            onNavigatePortal('user');
            return;
          }
        }
      } catch {
        // Fallback to opening external URL
      }
      window.open(raw, '_blank', 'noopener,noreferrer');
      return;
    }
    scrollToSection(fallbackAnchor);
  };

  const handleRequestQuote = (productTitle: string) => {
    setInqSubject(`কোটেশন ও অর্ডার তথ্য: ${productTitle}`);
    setSubmittedSuccess(false);
    scrollToSection('#contact');
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = inqName.trim();
    const cleanPhone = inqPhone.trim();
    const cleanMessage = inqMessage.trim();

    if (!cleanName || !cleanPhone || !cleanMessage) {
      setFormError('অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর এবং বার্তা পূরণ করুন।');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitWebsiteInquiry({
        name: cleanName,
        company: inqCompany.trim(),
        phone: cleanPhone,
        email: inqEmail.trim(),
        subject: inqSubject.trim() || 'সাধারণ ব্যবসায়িক অনুসন্ধান',
        message: cleanMessage,
      });
      setSubmittedSuccess(true);
      setInqName('');
      setInqCompany('');
      setInqPhone('');
      setInqEmail('');
      setInqSubject('');
      setInqMessage('');
      showToast('✓ আপনার বার্তা সফলভাবে পাঠানো হয়েছে');
    } catch {
      setFormError('বার্তা পাঠাতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappHref = content.whatsappNumber
    ? `https://wa.me/${content.whatsappNumber.replace(/[^\d]/g, '')}`
    : '';
  const hasRealPhone =
    content.contactPhone && !content.contactPhone.includes('অ্যাডমিন থেকে');
  const hasRealEmail =
    content.contactEmail &&
    !content.contactEmail.includes('অ্যাডমিন থেকে') &&
    content.contactEmail.includes('@');

  const metricsCount = visibleMetrics.length;
  const metricsGridCols =
    metricsCount === 1
      ? 'grid-cols-1'
      : metricsCount === 2
      ? 'grid-cols-2'
      : metricsCount === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 lg:grid-cols-4';

  const hasPopupImage =
    content.showAnnouncementPopupImage !== false &&
    Boolean(normalizeImageUrl(content.announcementPopupImageUrl)) &&
    !isImageBroken('announcement-popup', content.announcementPopupImageUrl);
  const hasPopupContent = Boolean(
    content.announcementPopupTitle?.trim() ||
      content.announcementPopupMessage?.trim() ||
      (content.showAnnouncementPopupImage !== false && content.announcementPopupImageUrl?.trim())
  );
  const popupEveryRefresh = content.announcementPopupEveryRefresh !== false;
  const popupSignature = [
    content.announcementPopupTitle || '',
    content.announcementPopupMessage || '',
    content.announcementPopupDate || '',
    content.announcementPopupImageUrl || '',
  ].join('|');
  const dismissedInSession = useMemo(() => {
    if (popupEveryRefresh || typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem('tw_notice_dismissed_sig') === popupSignature;
    } catch {
      return false;
    }
  }, [popupEveryRefresh, popupSignature]);

  const isAnnouncementPopupOpen = Boolean(
    !isAdminPreview &&
      content.showAnnouncementPopup &&
      hasPopupContent &&
      !noticeDismissed &&
      !dismissedInSession
  );

  const handleCloseAnnouncementPopup = useCallback(() => {
    setNoticeDismissed(true);
    if (!popupEveryRefresh && typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('tw_notice_dismissed_sig', popupSignature);
      } catch {}
    }
  }, [popupEveryRefresh, popupSignature]);

  useEffect(() => {
    if (!isAnnouncementPopupOpen || typeof window === 'undefined') return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseAnnouncementPopup();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isAnnouncementPopupOpen, handleCloseAnnouncementPopup]);

  const isShieldVisible = blockScreenshots && !isAdminPreview && screenshotShieldActive;

  return (
    <>
    <div
      onContextMenu={handleProtectedContextMenu}
      onDragStart={handleProtectedDragStart}
      onCopy={handleProtectedCopy}
      onCut={handleProtectedCopy}
      className={`min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col ${
        protectContent ? 'tw-protected-site' : ''
      } ${blockPrint ? 'tw-no-print-protected' : ''} ${
        isShieldVisible ? 'tw-capture-blur' : ''
      }`}
    >
      {/* Quiet Preview Bar when authenticated Admin previews live site */}
      {isAdminPreview && onExitPreview && (
        <div className={`${theme.primaryBg} text-white px-4 py-2 text-xs border-b ${theme.borderDark} sticky top-0 z-50`}>
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <span className="font-medium text-slate-200 truncate">
              লাইভ ওয়েবসাইট প্রিভিউ — অ্যাডমিন এডিটর থেকে সকল তথ্য পরিবর্তন করা যাবে
            </span>
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#08142E] font-bold hover:bg-slate-100 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>অ্যাডমিন এডিটরে ফিরুন</span>
            </button>
          </div>
        </div>
      )}

      {/* Optional Announcement / Notice Bar controlled from Admin */}
      {content.showAnnouncementBar && content.announcementText?.trim() && (
        <div className={`${theme.primaryBg} text-white border-b ${theme.borderDark} px-4 py-2 text-[12.5px]`}>
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            <span className="font-medium text-slate-100">{content.announcementText}</span>
            {content.announcementLinkLabel?.trim() && (
              <button
                type="button"
                onClick={() => navigateTarget(content.announcementLinkUrl, '#contact')}
                className="font-bold text-white underline underline-offset-4 decoration-white/60 hover:decoration-white cursor-pointer"
              >
                {content.announcementLinkLabel}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean 3-Zone Sticky Navigation Bar */}
      <header
        className={`sticky ${
          isAdminPreview ? 'top-[45px]' : 'top-0'
        } z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200`}
      >
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Left: Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 min-w-0 whitespace-nowrap shrink-0 group"
          >
            {showLogo && content.logoUrl && !isImageBroken('brand-logo', content.logoUrl) ? (
              <span className="relative w-9 h-9 rounded-lg overflow-hidden border border-slate-200 bg-white p-0.5 shrink-0 block">
                <img
                  src={normalizeImageUrl(content.logoUrl)}
                  alt={content.brandName}
                  width={36}
                  height={36}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={() => markImageBroken('brand-logo', content.logoUrl)}
                  className="w-full h-full object-contain"
                />
                {renderImageShield(false)}
              </span>
            ) : (
              <span
                className={`w-9 h-9 rounded-lg ${theme.primaryBg} text-white font-extrabold text-xs flex items-center justify-center shrink-0`}
              >
                TW
              </span>
            )}
            <span className="text-[16px] sm:text-[17px] font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 group-hover:text-blue-700 transition-colors">
              {content.brandName}
            </span>
          </a>

          {/* Center: Single-line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="প্রধান নেভিগেশন">
            {navItems.map((item) => (
              <a
                key={`${item.href}-${item.label}`}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.href);
                }}
                className="text-[13.5px] font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right: Optional Neutral Contact CTA (Zero Admin Login Entry on Public Site) */}
          <div className="flex items-center gap-2 shrink-0">
            {showHeaderCta && (
              <button
                type="button"
                onClick={() => navigateTarget(content.headerCtaTarget, '#contact')}
                className={`hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg ${theme.primaryBg} ${theme.primaryHover} text-white text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0`}
              >
                <span>{content.headerCtaLabel || 'যোগাযোগ করুন'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="মেনু খুলুন"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu — strictly public navigation only */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-2 shadow-lg">
            {navItems.map((item) => (
              <a
                key={`${item.href}-${item.label}`}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.href);
                }}
                className="block py-2 px-3 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                {item.label}
              </a>
            ))}
            {showHeaderCta && (
              <div className="pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateTarget(content.headerCtaTarget, '#contact');
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg ${theme.primaryBg} text-white text-sm font-semibold cursor-pointer`}
                >
                  <span>{content.headerCtaLabel || 'যোগাযোগ করুন'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Hero Showcase */}
        {showHero && (
          <section className={`relative ${theme.primaryBg} text-white overflow-hidden`}>
            {showHeroImage && content.heroImageUrl && !isImageBroken('hero', content.heroImageUrl) ? (
              <img
                src={normalizeImageUrl(content.heroImageUrl)}
                alt={content.brandName}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => markImageBroken('hero', content.heroImageUrl)}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            ) : (
              <div className={`absolute inset-0 ${theme.primaryBg}`} />
            )}

            <div
              className={`absolute inset-0 bg-gradient-to-r ${theme.scrimFrom} ${theme.scrimVia} ${theme.scrimTo}`}
            />
            {renderImageShield(showHeroImage && Boolean(content.heroImageUrl))}

            <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
              <div className="max-w-2xl space-y-5">
                {content.heroEyebrow && (
                  <p className={`text-[12.5px] font-semibold tracking-wider uppercase ${theme.eyebrowDark}`}>
                    {content.heroEyebrow}
                  </p>
                )}

                <h1
                  className="font-extrabold tracking-tight text-white leading-[1.16] text-balance"
                  style={{ fontSize: 'clamp(2rem, 4.2vw, 3.4rem)' }}
                >
                  {content.heroTitle}
                </h1>

                <p className="text-[15.5px] sm:text-[17px] text-slate-200/95 leading-relaxed max-w-xl">
                  {content.heroSubtitle}
                </p>

                <div className="relative z-20 pt-3 flex flex-wrap items-center gap-5">
                  {content.heroPrimaryCta && (
                    <button
                      type="button"
                      onClick={() => navigateTarget(content.heroPrimaryCtaTarget, '#contact')}
                      className={`inline-flex items-center gap-2 px-6 py-3 rounded-lg ${theme.accentBg} ${theme.accentHover} text-white text-sm font-semibold transition-colors cursor-pointer`}
                    >
                      <span>{content.heroPrimaryCta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {content.heroSecondaryCta && (() => {
                    const secondaryTarget = (
                      content.heroSecondaryCtaTarget || (content.showApplyLink ? '/apply' : '#products')
                    ).trim();
                    const secondaryNorm = secondaryTarget.toLowerCase().replace(/\/+$/, '');
                    const isPortalAnchor =
                      secondaryNorm === '/apply' ||
                      secondaryNorm === 'apply' ||
                      secondaryNorm === '#apply' ||
                      secondaryNorm === '#/apply' ||
                      secondaryNorm === '/worker' ||
                      secondaryNorm === '/investor' ||
                      secondaryNorm === '/user';
                    const resolvedHref =
                      secondaryNorm === 'apply' || secondaryNorm === '#apply' || secondaryNorm === '#/apply'
                        ? '/apply'
                        : secondaryTarget;

                    if (isPortalAnchor) {
                      return (
                        <a
                          href={resolvedHref}
                          onClick={(e) => {
                            e.preventDefault();
                            window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
                            navigateTarget(secondaryTarget, '/apply');
                          }}
                          className="inline-flex items-center gap-1.5 py-2.5 text-sm font-semibold text-white/95 hover:text-white underline underline-offset-4 decoration-white/50 hover:decoration-white transition-colors cursor-pointer"
                        >
                          <span>{content.heroSecondaryCta}</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </a>
                      );
                    }

                    return (
                      <button
                        type="button"
                        onClick={() => navigateTarget(secondaryTarget, content.showApplyLink ? '/apply' : '#products')}
                        className="inline-flex items-center gap-1.5 py-2.5 text-sm font-semibold text-white/95 hover:text-white underline underline-offset-4 decoration-white/50 hover:decoration-white transition-colors cursor-pointer"
                      >
                        <span>{content.heroSecondaryCta}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Full-Width Key Metrics Strip */}
        {showMetrics && visibleMetrics.length > 0 && (
          <section className="bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className={`grid ${metricsGridCols} divide-y lg:divide-y-0 lg:divide-x divide-slate-200`}>
                {visibleMetrics.map((metric, idx) => (
                  <div
                    key={metric.id || idx}
                    className="py-7 sm:py-8 px-4 sm:px-6 first:lg:pl-0 last:lg:pr-0"
                  >
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight tabular-nums font-mono">
                      {metric.value || '—'}
                    </div>
                    <div className="mt-1 text-[13.5px] font-bold text-slate-800">
                      {metric.label}
                    </div>
                    {metric.sublabel && (
                      <div className="mt-0.5 text-[12px] text-slate-500">
                        {metric.sublabel}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* About, Mission & Vision */}
        {showAbout && (
          <section id="about" className="py-16 sm:py-24 bg-[#F8FAFC] scroll-mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
                {showAboutImage && (
                  <div className="lg:col-span-6 flex">
                    <div className="relative w-full min-h-[300px] sm:min-h-[380px] rounded-xl overflow-hidden bg-slate-200 border border-slate-200">
                      {content.aboutImageUrl && !isImageBroken('about', content.aboutImageUrl) ? (
                        <>
                          <img
                            src={normalizeImageUrl(content.aboutImageUrl)}
                            alt={content.aboutTitle}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={() => markImageBroken('about', content.aboutImageUrl)}
                            className="w-full h-full object-cover"
                          />
                          {renderImageShield(true)}
                        </>
                      ) : (
                        <div className={`w-full h-full flex flex-col items-center justify-center ${theme.primaryBg} text-slate-200 p-8 text-center`}>
                          <Building2 className={`w-12 h-12 ${theme.eyebrowDark} mb-3`} />
                          <span className="text-sm font-semibold">{content.brandName}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className={`${showAboutImage ? 'lg:col-span-6' : 'lg:col-span-10'} flex flex-col justify-center space-y-6`}>
                  <div className="space-y-3">
                    <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                      {content.aboutEyebrow || 'প্রতিষ্ঠান পরিচিতি'}
                      {content.establishedYear ? ` · প্রতিষ্ঠা ${content.establishedYear}` : ''}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight text-balance">
                      {content.aboutTitle}
                    </h2>
                  </div>

                  <p className="text-[15.5px] text-slate-700 leading-relaxed">
                    {content.aboutDescription}
                  </p>

                  {content.aboutSecondaryDescription && (
                    <p className="text-[14.5px] text-slate-600 leading-relaxed">
                      {content.aboutSecondaryDescription}
                    </p>
                  )}

                  {(content.missionText || content.visionText) && (
                    <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-slate-200">
                      <div className="space-y-1.5">
                        <h3 className="text-[14px] font-bold text-slate-900">
                          {content.missionTitle || 'আমাদের লক্ষ্য'}
                        </h3>
                        <p className="text-[13.5px] text-slate-600 leading-relaxed">
                          {content.missionText}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-[14px] font-bold text-slate-900">
                          {content.visionTitle || 'আমাদের ভবিষ্যৎ পরিকল্পনা'}
                        </h3>
                        <p className="text-[13.5px] text-slate-600 leading-relaxed">
                          {content.visionText}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Owner / Managing Director Message + Management Team Grid (Toggleable from Admin) */}
        {(showManagement || (showTeam && visibleTeamMembers.length > 0)) && (
          <section
            id="management"
            className={`py-16 sm:py-24 ${theme.primaryBg} border-t ${theme.borderDark} scroll-mt-16`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
              {showManagement && (
                <div className="space-y-8">
                  <div className="max-w-2xl mx-auto text-center space-y-2.5">
                    <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.eyebrowDark}`}>
                      {content.managementEyebrow || 'পরিচালনা পর্ষদ ও নেতৃত্ব'}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
                      {content.managementTitle || 'ব্যবস্থাপনা পরিচালকের বার্তা'}
                    </h2>
                  </div>

                  <article className="max-w-3xl mx-auto bg-white rounded-2xl border border-white/20 shadow-xl overflow-hidden flex flex-col">
                    <div className="px-6 sm:px-10 pt-10 pb-8 flex flex-col items-center text-center">
                      {showManagementImage && (
                        <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-full overflow-hidden ring-4 ring-slate-100 border border-slate-200 bg-slate-100 shadow-md shrink-0">
                          {content.managementImageUrl && !isImageBroken('management', content.managementImageUrl) ? (
                            <>
                              <img
                                src={normalizeImageUrl(content.managementImageUrl)}
                                alt={content.managementLeaderName || content.managementTitle || 'নেতৃত্ব'}
                                draggable={false}
                                referrerPolicy="no-referrer"
                                onError={() => markImageBroken('management', content.managementImageUrl)}
                                className="w-full h-full object-cover object-top"
                              />
                              {renderImageShield(true)}
                            </>
                          ) : (
                            <div className={`w-full h-full flex flex-col items-center justify-center ${theme.primaryBg} text-slate-200 p-4 text-center`}>
                              <User className="w-12 h-12 mb-1.5 opacity-80" />
                              <span className="text-[11px] font-medium leading-tight">মালিকের ছবি যুক্ত করুন</span>
                            </div>
                          )}
                        </div>
                      )}

                      {content.managementLeaderName && (
                        <h3 className={`${showManagementImage ? 'mt-6' : ''} text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug`}>
                          {content.managementLeaderName}
                        </h3>
                      )}
                      {content.managementLeaderRole && (
                        <p className={`mt-1 text-[14px] sm:text-[15px] font-semibold ${theme.accentText}`}>
                          {content.managementLeaderRole}
                        </p>
                      )}

                      {content.managementMessage && (
                        <>
                          <div className="w-14 h-0.5 bg-slate-200 mx-auto my-5 rounded-full" />
                          <p className="text-[15px] sm:text-[16px] text-slate-600 leading-relaxed whitespace-pre-line max-w-2xl text-center">
                            {content.managementMessage}
                          </p>
                        </>
                      )}
                    </div>
                    <div className={`h-2 w-full ${theme.accentBg}`} />
                  </article>
                </div>
              )}

              {/* Team Members (Managers, Supervisors, Officers) displayed beneath Owner */}
              {showTeam && visibleTeamMembers.length > 0 && (
                <div className={showManagement ? `pt-14 border-t ${theme.borderDark}` : ''}>
                  <div className="max-w-2xl mx-auto text-center mb-10 space-y-2.5">
                    <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.eyebrowDark}`}>
                      {content.teamSectionEyebrow || 'আমাদের দায়িত্বশীল টিম'}
                    </p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
                      {content.teamSectionTitle || 'ম্যানেজমেন্ট ও কর্মকর্তাবৃন্দ'}
                    </h3>
                    {content.teamSectionSubtitle && (
                      <p className="text-[14.5px] text-slate-300 leading-relaxed">
                        {content.teamSectionSubtitle}
                      </p>
                    )}
                  </div>

                  <div
                    className={`grid gap-7 items-stretch ${
                      visibleTeamMembers.length === 1
                        ? 'grid-cols-1 max-w-sm mx-auto'
                        : visibleTeamMembers.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {visibleTeamMembers.map((member) => {
                      const imgKey = `team-${member.id}`;
                      return (
                        <article
                          key={member.id}
                          className="flex flex-col bg-white border border-white/20 rounded-2xl shadow-lg hover:shadow-xl transition-shadow overflow-hidden"
                        >
                          <div className="flex-1 px-6 pt-9 pb-7 flex flex-col items-center text-center">
                            <div className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden ring-4 ring-slate-100 border border-slate-200 bg-slate-100 shadow-sm shrink-0">
                              {member.photoUrl && !isImageBroken(imgKey, member.photoUrl) ? (
                                <>
                                  <img
                                    src={normalizeImageUrl(member.photoUrl)}
                                    alt={member.name}
                                    draggable={false}
                                    referrerPolicy="no-referrer"
                                    onError={() => markImageBroken(imgKey, member.photoUrl)}
                                    className="w-full h-full object-cover object-top"
                                  />
                                  {renderImageShield(true)}
                                </>
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-3 text-center">
                                  <User className="w-11 h-11 mb-1" />
                                  <span className="text-[11px] font-medium leading-tight">ছবি যুক্ত করুন</span>
                                </div>
                              )}
                            </div>

                            <h4 className="mt-5 text-[18px] sm:text-[19px] font-extrabold text-slate-900 leading-snug tracking-tight">
                              {member.name}
                            </h4>
                            {member.role && (
                              <p className={`mt-1 text-[13.5px] font-semibold ${theme.accentText}`}>
                                {member.role}
                              </p>
                            )}
                            {member.department && (
                              <p className="mt-0.5 text-[12.5px] font-medium text-slate-500">
                                {member.department}
                              </p>
                            )}
                            {member.bio && (
                              <p className="mt-3 text-[13px] text-slate-600 leading-relaxed max-w-xs">
                                {member.bio}
                              </p>
                            )}
                          </div>

                          {member.phone || member.email ? (
                            <div className={`mt-auto ${theme.accentBg} px-4 py-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-white`}>
                              {member.phone && (
                                <a
                                  href={`tel:${member.phone.replace(/[^\d+]/g, '')}`}
                                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white hover:underline tabular-nums"
                                >
                                  <Phone className="w-3.5 h-3.5 shrink-0" />
                                  <span>{member.phone}</span>
                                </a>
                              )}
                              {member.email && (
                                <a
                                  href={`mailto:${member.email}`}
                                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white hover:underline break-all"
                                >
                                  <Mail className="w-3.5 h-3.5 shrink-0" />
                                  <span>{member.email}</span>
                                </a>
                              )}
                            </div>
                          ) : (
                            <div className={`mt-auto h-2 w-full ${theme.accentBg}`} />
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Products & Apparel Categories */}
        {showProducts && (
          <section id="products" className="py-16 sm:py-24 bg-white border-t border-slate-200 scroll-mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div className="max-w-2xl space-y-2">
                  <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                    {content.productsEyebrow || 'পণ্য ও উৎপাদন বিভাগ'}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
                    {content.productsSectionTitle}
                  </h2>
                  <p className="text-[14.5px] text-slate-600 leading-relaxed">
                    {content.productsSectionSubtitle}
                  </p>
                </div>

                {categories.length > 2 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {categories.map((cat) => {
                      const active = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? `${theme.primaryBg} text-white`
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-12 px-6 rounded-xl border border-slate-200 bg-slate-50 text-center text-sm text-slate-600">
                  {content.productsEmptyText ||
                    'এই বিভাগে এখনো কোনো পণ্য যুক্ত করা হয়নি। অ্যাডমিন প্যানেল থেকে নতুন পণ্য যোগ করুন।'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {filteredProducts.map((product) => {
                    const imgKey = `prod-${product.id}`;
                    const metaParts = [
                      product.category,
                      product.moq ? `MOQ: ${product.moq}` : '',
                      product.leadTime ? `সময়: ${product.leadTime}` : '',
                    ].filter(Boolean);

                    return (
                      <article
                        key={product.id}
                        className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
                      >
                        <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                          {product.imageUrl && !isImageBroken(imgKey, product.imageUrl) ? (
                            <>
                              <img
                                src={normalizeImageUrl(product.imageUrl)}
                                alt={product.title}
                                draggable={false}
                                referrerPolicy="no-referrer"
                                onError={() => markImageBroken(imgKey, product.imageUrl)}
                                className="w-full h-full object-cover"
                              />
                              {renderImageShield(true)}
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                              <Package className="w-9 h-9 mb-2" />
                              <span className="text-xs font-medium">{product.category || 'পণ্য'}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 p-5 sm:p-6 flex flex-col gap-3">
                          {metaParts.length > 0 && (
                            <p className="text-[12px] font-medium text-slate-500">
                              {metaParts.join(' · ')}
                            </p>
                          )}
                          <h3 className="text-[17px] font-bold text-slate-900 leading-snug">
                            {product.title}
                          </h3>
                          <p className="text-[13.5px] text-slate-600 leading-relaxed flex-1">
                            {product.description}
                          </p>
                          {showContact && (
                            <div className="pt-3 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => handleRequestQuote(product.title)}
                                className={`inline-flex items-center gap-1.5 text-[13px] font-bold ${theme.accentText} hover:text-slate-900 transition-colors cursor-pointer`}
                              >
                                <span>{content.productQuoteButtonLabel || 'কোটেশন ও তথ্য চান'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Sustainability & Workplace Safety */}
        {showSustainability && (
          <section
            id="sustainability"
            className={`py-16 sm:py-24 ${theme.primaryBg} text-white scroll-mt-16`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
                <div className={`${showSustainabilityImage ? 'lg:col-span-6' : 'lg:col-span-10'} flex flex-col justify-between space-y-8`}>
                  <div className="space-y-3">
                    <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.eyebrowDark}`}>
                      {content.sustainabilityEyebrow || 'কর্মপরিবেশ ও গুণগত মান'}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
                      {content.sustainabilityTitle}
                    </h2>
                    <p className="text-[15px] text-slate-300 leading-relaxed">
                      {content.sustainabilitySubtitle}
                    </p>
                  </div>

                  {visibleSustainabilityPoints.length > 0 && (
                    <div className="divide-y divide-white/15 border-y border-white/15">
                      {visibleSustainabilityPoints.map((pt, idx) => (
                        <div key={pt.id || idx} className="py-4 space-y-1">
                          <h3 className="text-[15px] font-bold text-white">{pt.title}</h3>
                          <p className="text-[13.5px] text-slate-300 leading-relaxed">
                            {pt.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {showSustainabilityImage && (
                  <div className="lg:col-span-6 flex">
                    <div className="relative w-full min-h-[300px] sm:min-h-[420px] rounded-xl overflow-hidden bg-slate-900 border border-white/10">
                      {content.sustainabilityImageUrl && !isImageBroken('sustainability', content.sustainabilityImageUrl) ? (
                        <>
                          <img
                            src={normalizeImageUrl(content.sustainabilityImageUrl)}
                            alt={content.sustainabilityTitle}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={() => markImageBroken('sustainability', content.sustainabilityImageUrl)}
                            className="w-full h-full object-cover"
                          />
                          {renderImageShield(true)}
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-slate-300">
                          <ShieldCheck className={`w-12 h-12 ${theme.eyebrowDark} mb-3`} />
                          <span className="text-sm font-semibold">{content.sustainabilityTitle}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Factory Photo Gallery (Toggleable from Admin) */}
        {showGallery && visibleGalleryItems.length > 0 && (
          <section id="gallery" className="py-16 sm:py-20 bg-white border-b border-slate-200 scroll-mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-10 space-y-2">
                <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                  {content.galleryEyebrow || 'ফটো গ্যালারি'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {content.gallerySectionTitle || 'কারখানা ও উৎপাদন পরিবেশের ঝলক'}
                </h2>
                {content.gallerySectionSubtitle && (
                  <p className="text-[14.5px] text-slate-600 leading-relaxed">
                    {content.gallerySectionSubtitle}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleGalleryItems.map((item) => {
                  const key = `gal-${item.id}`;
                  return (
                    <figure key={item.id} className="space-y-2.5">
                      <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                        {item.imageUrl && !isImageBroken(key, item.imageUrl) ? (
                          <>
                            <img
                              src={normalizeImageUrl(item.imageUrl)}
                              alt={item.title}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              onError={() => markImageBroken(key, item.imageUrl)}
                              className="w-full h-full object-cover"
                            />
                            {renderImageShield(true)}
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <ImageIcon className="w-8 h-8" />
                          </div>
                        )}
                      </div>
                      <figcaption className="space-y-0.5">
                        <div className="text-[15px] font-bold text-slate-900">{item.title}</div>
                        {item.caption && (
                          <div className="text-[13px] text-slate-600">{item.caption}</div>
                        )}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Certifications & Compliance */}
        {showCertifications && visibleCertifications.length > 0 && (
          <section className="py-16 sm:py-20 bg-[#F8FAFC] border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-10 space-y-2">
                <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                  {content.certificationsEyebrow || 'কমপ্লায়েন্স ও মানদণ্ড'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {content.certificationsSectionTitle}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleCertifications.map((cert) => (
                  <div
                    key={cert.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[16px] font-bold text-slate-900 leading-snug">
                        {cert.title}
                      </h3>
                      <ShieldCheck className={`w-5 h-5 ${theme.accentText} shrink-0 mt-0.5`} />
                    </div>
                    <p className="text-[12.5px] font-semibold text-slate-500">
                      {[cert.issuer, cert.code].filter(Boolean).join(' · ')}
                    </p>
                    {cert.description && (
                      <p className="text-[13.5px] text-slate-600 leading-relaxed pt-1">
                        {cert.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Clients / Buyers Section */}
        {showClients && (visibleClients.length > 0 || isAdminPreview) && (
          <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-9 space-y-2">
                <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                  {content.clientsEyebrow || 'বাণিজ্যিক অংশীদার'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {content.clientsSectionTitle}
                </h2>
                {content.clientsSectionSubtitle && (
                  <p className="text-[14px] text-slate-600 leading-relaxed">
                    {content.clientsSectionSubtitle}
                  </p>
                )}
              </div>

              {visibleClients.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {visibleClients.map((client) => (
                    <div
                      key={client.id}
                      className="border border-slate-200 rounded-xl px-5 py-4 bg-[#F8FAFC] flex flex-col justify-center gap-1"
                    >
                      <span className="text-[15px] font-bold text-slate-900">{client.name}</span>
                      {(client.country || client.sector) && (
                        <span className="text-[12px] text-slate-500">
                          {[client.country, client.sector].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-dashed border-slate-300 rounded-xl px-5 py-6 text-sm text-slate-500 bg-slate-50">
                  এখনো কোনো বায়ার বা ক্লায়েন্ট যুক্ত করা হয়নি। অ্যাডমিন প্যানেলের &quot;ক্রেতা ও ক্লায়েন্ট&quot; অংশ থেকে যোগ করলে এখানে দেখাবে।
                </div>
              )}
            </div>
          </section>
        )}

        {/* Contact & Buyer Inquiry Form */}
        {showContact && (
          <section id="contact" className="py-16 sm:py-24 bg-[#F8FAFC] scroll-mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                <div className={`${showInquiryForm ? 'lg:col-span-5' : 'lg:col-span-8'} space-y-6`}>
                  <div className="space-y-2.5">
                    <p className={`text-[12px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                      {content.contactEyebrow || 'যোগাযোগ'}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
                      {content.contactSectionTitle}
                    </h2>
                    <p className="text-[14.5px] text-slate-600 leading-relaxed">
                      {content.contactSectionSubtitle}
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200 border-y border-slate-200 text-[14px]">
                    <div className="py-4 flex items-start gap-3">
                      <Building2 className={`w-4 h-4 ${theme.accentText} shrink-0 mt-1`} />
                      <div>
                        <div className="font-bold text-slate-900">
                          {content.headOfficeTitle || 'প্রধান কার্যালয়'}
                        </div>
                        <div className="text-slate-600 mt-0.5 leading-relaxed">
                          {content.headOfficeAddress}
                        </div>
                      </div>
                    </div>

                    <div className="py-4 flex items-start gap-3">
                      <MapPin className={`w-4 h-4 ${theme.accentText} shrink-0 mt-1`} />
                      <div>
                        <div className="font-bold text-slate-900">
                          {content.factoryAddressTitle || 'কারখানা ও উৎপাদন ইউনিট'}
                        </div>
                        <div className="text-slate-600 mt-0.5 leading-relaxed">
                          {content.factoryAddress}
                        </div>
                      </div>
                    </div>

                    <div className="py-4 flex items-start gap-3">
                      <Phone className={`w-4 h-4 ${theme.accentText} shrink-0 mt-1`} />
                      <div>
                        <div className="font-bold text-slate-900">
                          {content.contactPhoneLabel || 'ফোন নম্বর'}
                        </div>
                        {hasRealPhone ? (
                          <a
                            href={`tel:${content.contactPhone.replace(/[^\d+]/g, '')}`}
                            className="text-slate-800 hover:text-blue-700 hover:underline font-medium mt-0.5 inline-block tabular-nums"
                          >
                            {content.contactPhone}
                          </a>
                        ) : (
                          <div className="text-slate-600 mt-0.5">{content.contactPhone}</div>
                        )}
                      </div>
                    </div>

                    <div className="py-4 flex items-start gap-3">
                      <Mail className={`w-4 h-4 ${theme.accentText} shrink-0 mt-1`} />
                      <div>
                        <div className="font-bold text-slate-900">
                          {content.contactEmailLabel || 'ইমেইল'}
                        </div>
                        {hasRealEmail ? (
                          <a
                            href={`mailto:${content.contactEmail}`}
                            className="text-slate-800 hover:text-blue-700 hover:underline font-medium mt-0.5 inline-block break-all"
                          >
                            {content.contactEmail}
                          </a>
                        ) : (
                          <div className="text-slate-600 mt-0.5">{content.contactEmail}</div>
                        )}
                      </div>
                    </div>

                    {content.businessHours && (
                      <div className="py-4 flex items-start gap-3">
                        <Clock className={`w-4 h-4 ${theme.accentText} shrink-0 mt-1`} />
                        <div>
                          <div className="font-bold text-slate-900">
                            {content.businessHoursLabel || 'অফিস ও কারখানার সময়সূচি'}
                          </div>
                          <div className="text-slate-600 mt-0.5">{content.businessHours}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {(whatsappHref || content.facebookUrl || content.googleMapUrl) && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {whatsappHref && (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{content.whatsappButtonLabel || 'হোয়াটসঅ্যাপে যোগাযোগ'}</span>
                        </a>
                      )}
                      {content.facebookUrl && (
                        <a
                          href={content.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>{content.facebookButtonLabel || 'ফেসবুক পেজ'}</span>
                        </a>
                      )}
                      {content.googleMapUrl && (
                        <a
                          href={content.googleMapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{content.googleMapButtonLabel || 'গুগল ম্যাপে দেখুন'}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {showInquiryForm && (
                  <div className="lg:col-span-7">
                    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                      <h3 className="text-lg font-bold text-slate-900 mb-1">
                        {content.inquiryFormTitle || 'সরাসরি বার্তা বা কোটেশন পাঠান'}
                      </h3>
                      <p className="text-[13px] text-slate-500 mb-6">
                        {content.inquiryFormSubtitle ||
                          'আপনার পাঠানো বার্তা সরাসরি অ্যাডমিন ড্যাশবোর্ডের ইনবক্সে জমা হবে।'}
                      </p>

                      {submittedSuccess ? (
                        <div className="py-10 px-4 text-center space-y-3 border border-emerald-200 bg-emerald-50/70 rounded-xl">
                          <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
                          <h4 className="text-base font-bold text-slate-900">
                            {content.inquirySuccessTitle || 'ধন্যবাদ! আপনার বার্তা গ্রহণ করা হয়েছে'}
                          </h4>
                          <p className="text-sm text-slate-600 max-w-md mx-auto">
                            {content.inquirySuccessMessage ||
                              'আমাদের প্রতিনিধি শীঘ্রই আপনার প্রদত্ত মোবাইল নম্বর বা ইমেইলে যোগাযোগ করবেন।'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setSubmittedSuccess(false)}
                            className={`mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg ${theme.primaryBg} text-white text-xs font-semibold cursor-pointer`}
                          >
                            <span>নতুন বার্তা পাঠান</span>
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleSubmitInquiry} className="space-y-4">
                          {formError && (
                            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                              {formError}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                                {content.inquiryNameLabel || 'আপনার নাম *'}
                              </label>
                              <input
                                type="text"
                                required
                                value={inqName}
                                onChange={(e) => setInqName(e.target.value)}
                                placeholder="পূর্ণ নাম লিখুন"
                                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                                {content.inquiryCompanyLabel || 'প্রতিষ্ঠানের নাম'}
                              </label>
                              <input
                                type="text"
                                value={inqCompany}
                                onChange={(e) => setInqCompany(e.target.value)}
                                placeholder="ঐচ্ছিক"
                                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-sm"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                                {content.inquiryPhoneLabel || 'মোবাইল / ফোন নম্বর *'}
                              </label>
                              <input
                                type="tel"
                                required
                                value={inqPhone}
                                onChange={(e) => setInqPhone(e.target.value)}
                                placeholder="০১৭xxxxxxxx"
                                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                                {content.inquiryEmailLabel || 'ইমেইল ঠিকানা'}
                              </label>
                              <input
                                type="email"
                                value={inqEmail}
                                onChange={(e) => setInqEmail(e.target.value)}
                                placeholder="name@company.com"
                                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-sm"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                              {content.inquirySubjectLabel || 'বিষয়'}
                            </label>
                            <input
                              type="text"
                              value={inqSubject}
                              onChange={(e) => setInqSubject(e.target.value)}
                              placeholder="যেমন: পণ্যের কোটেশন, স্যাম্পল বা পার্টনারশিপ"
                              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-sm"
                            />
                          </div>

                          <div>
                            <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                              {content.inquiryMessageLabel || 'বিস্তারিত বার্তা *'}
                            </label>
                            <textarea
                              required
                              rows={4}
                              value={inqMessage}
                              onChange={(e) => setInqMessage(e.target.value)}
                              placeholder="আপনার অর্ডার পরিমাণ, পণ্যের ধরন বা প্রশ্ন লিখুন..."
                              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-sm resize-y"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={isSubmitting}
                            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg ${theme.primaryBg} ${theme.primaryHover} disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer`}
                          >
                            <Send className="w-4 h-4" />
                            <span>
                              {isSubmitting ? 'পাঠানো হচ্ছে...' : content.inquirySubmitLabel || 'বার্তা পাঠান'}
                            </span>
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Quiet Corporate Footer */}
      <footer className={`${theme.primaryBg} text-slate-300 border-t ${theme.borderDark}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                {showLogo && content.logoUrl && !isImageBroken('brand-logo', content.logoUrl) ? (
                  <span className="relative w-8 h-8 rounded-lg overflow-hidden bg-white p-0.5 block shrink-0">
                    <img
                      src={normalizeImageUrl(content.logoUrl)}
                      alt={content.brandName}
                      width={34}
                      height={34}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      onError={() => markImageBroken('brand-logo', content.logoUrl)}
                      className="w-full h-full object-contain"
                    />
                    {renderImageShield(false)}
                  </span>
                ) : (
                  <span className="w-8 h-8 rounded-lg bg-white/10 text-white font-bold text-xs flex items-center justify-center">
                    TW
                  </span>
                )}
                <span className="text-base font-extrabold text-white">{content.brandName}</span>
              </div>
              <p className="text-[13px] text-slate-400 leading-relaxed max-w-sm">
                {content.brandSubtitle}
              </p>
              {content.websiteDomain && (
                <p className="text-[12px] text-slate-500 font-mono">{content.websiteDomain}</p>
              )}
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <div className="text-[12.5px] font-bold text-white uppercase tracking-wider">
                {content.footerQuickLinksTitle || 'দ্রুত লিংক'}
              </div>
              <ul className="space-y-2 text-[13px]">
                {navItems.map((item) => (
                  <li key={`${item.href}-${item.label}`}>
                    <a
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(item.href);
                      }}
                      className="text-slate-400 hover:text-white transition-colors"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <div className="text-[12.5px] font-bold text-white uppercase tracking-wider">
                {content.footerPortalTitle || 'পোর্টাল ও সেবা'}
              </div>
              <ul className="space-y-2 text-[13px]">
                {content.showWorkerLoginLink && (
                  <li>
                    <a
                      href="/worker"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePortal('worker');
                      }}
                      className="text-slate-400 hover:text-white transition-colors"
                    >
                      {content.footerWorkerLabel || 'শ্রমিক পোর্টাল লগইন'}
                    </a>
                  </li>
                )}
                {content.showInvestorPortalLink && (
                  <li>
                    <a
                      href="/investor"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePortal('investor');
                      }}
                      className="text-slate-400 hover:text-white transition-colors"
                    >
                      {content.footerInvestorLabel || 'ইনভেস্টর পোর্টাল লগইন'}
                    </a>
                  </li>
                )}
                {content.showApplyLink && (
                  <li>
                    <a
                      href="/apply"
                      onClick={(e) => {
                        e.preventDefault();
                        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
                        onNavigatePortal('apply');
                      }}
                      className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {content.footerApplyLabel || 'অনলাইন চাকরির আবেদন ফরম'}
                    </a>
                  </li>
                )}
                {content.showUserAppLink && (
                  <li>
                    <a
                      href="/user"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePortal('user');
                      }}
                      className="text-slate-400 hover:text-white transition-colors"
                    >
                      {content.footerUserAppLabel || 'বেতন ক্যালকুলেটর অ্যাপ'}
                    </a>
                  </li>
                )}
                {showInstallLink && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenInstallModal}
                      className="text-slate-400 hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{content.footerInstallLabel || 'ফোনে ওয়েব অ্যাপ ইনস্টল করুন'}</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-slate-400">
            <span>{content.footerNote}</span>
            <span>{content.footerRightNote || ''}</span>
          </div>
        </div>
      </footer>

      {/* Entry / Refresh Announcement Notice Popup Modal */}
      {isAnnouncementPopupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={content.announcementPopupTitle || 'গুরুত্বপূর্ণ নোটিশ'}
          onClick={handleCloseAnnouncementPopup}
          className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header strip */}
            <div className={`${theme.primaryBg} text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4 text-white" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-bold uppercase tracking-wider text-white/90 truncate">
                    {content.announcementPopupBadge || 'গুরুত্বপূর্ণ নোটিশ'}
                  </div>
                  {content.announcementPopupDate?.trim() && (
                    <div className="text-[11px] text-white/75 truncate">
                      {content.announcementPopupDate}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseAnnouncementPopup}
                aria-label="নোটিশ বন্ধ করুন"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto flex-1">
              {hasPopupImage && (
                <div className="relative w-full aspect-[16/9] bg-slate-100 border-b border-slate-200 overflow-hidden">
                  <img
                    src={normalizeImageUrl(content.announcementPopupImageUrl)}
                    alt={content.announcementPopupTitle || 'নোটিশ ব্যানার'}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onError={() => markImageBroken('announcement-popup', content.announcementPopupImageUrl)}
                    className="w-full h-full object-cover"
                  />
                  {renderImageShield(true)}
                </div>
              )}

              {(content.announcementPopupTitle?.trim() || content.announcementPopupMessage?.trim()) && (
                <div className="p-5 sm:p-6 space-y-3">
                  {content.announcementPopupTitle?.trim() && (
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                      {content.announcementPopupTitle}
                    </h2>
                  )}
                  {content.announcementPopupMessage?.trim() && (
                    <p className="text-[14.5px] text-red-600 font-medium leading-relaxed whitespace-pre-line">
                      {content.announcementPopupMessage}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={handleCloseAnnouncementPopup}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition"
              >
                {content.announcementPopupCloseLabel || 'বন্ধ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

    {isShieldVisible && (
      <div
        role="alert"
        aria-live="assertive"
        className="fixed inset-0 z-[9999] bg-[#08142E] text-white flex flex-col items-center justify-center p-6 text-center select-none"
      >
        <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mb-4">
          <ShieldCheck className="w-9 h-9 text-amber-300" />
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
          নিরাপত্তার কারণে স্ক্রিন সুরক্ষিত রয়েছে
        </h2>
        <p className="text-sm text-slate-300 max-w-md mt-2 leading-relaxed">
          {protectionNoticeText}
        </p>
      </div>
    )}
    </>
  );
};
