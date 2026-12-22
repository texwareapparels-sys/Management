import React, { useEffect, useState } from 'react';
import {
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  UserCheck,
  Briefcase,
  FilePlus2,
  Loader2,
  Download,
  ArrowLeft,
} from 'lucide-react';
import { AdminSecuritySettings } from '../types';
import {
  getLocalAdminSecurity,
  subscribeAdminSecurity,
  saveAdminSecurity,
  fetchAdminSecurityFromCloud,
} from '../lib/firebase';
import { persistAdminSession } from '../lib/adminSession';
import { AppMode } from './Header';
import { InstallAppModal } from './InstallAppModal';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface AdminLoginGateProps {
  onSuccess?: () => void;
  onNavigatePortal?: (tab: AppMode) => void;
  onBackToWebsite?: () => void;
  showToast: (msg: string) => void;
}

export const AdminLoginGate: React.FC<AdminLoginGateProps> = ({
  onSuccess,
  onNavigatePortal,
  onBackToWebsite,
  showToast,
}) => {
  const [adminSecurity, setAdminSecurity] = useState<AdminSecuritySettings>(() =>
    getLocalAdminSecurity()
  );
  const [cloudChecked, setCloudChecked] = useState<boolean>(false);
  const [hasCloudPassword, setHasCloudPassword] = useState<boolean>(() => {
    const sec = getLocalAdminSecurity();
    const saved =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('texware_admin_password')
        : null;
    return (
      !sec.isDefaultPassword ||
      Number(sec.passwordChangedAt || 0) > 0 ||
      Boolean(saved && saved.trim() && saved.trim() !== '123456')
    );
  });

  // Login form state
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);

  // First-time setup form state (only if no cloud/custom password has ever been saved)
  const [firstPass, setFirstPass] = useState('');
  const [firstPassConfirm, setFirstPassConfirm] = useState('');
  const [showFirstPass, setShowFirstPass] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [cloudReachable, setCloudReachable] = useState<boolean>(true);
  const [isVerifyingLogin, setIsVerifyingLogin] = useState<boolean>(false);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleAdminAppDownload = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        showToast('✓ অ্যাডমিন ওয়েব অ্যাপ ইনস্টল সম্পন্ন হয়েছে');
        return;
      }
    }
    setShowInstallModal(true);
  };

  useEffect(() => {
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setCloudChecked(true);
      }
    }, 8000);

    const unsub = subscribeAdminSecurity(
      (sec) => {
        setAdminSecurity(sec);
        if (!sec.isDefaultPassword || Number(sec.passwordChangedAt || 0) > 0) {
          setHasCloudPassword(true);
        }
      },
      (status) => {
        if (status.cloudChecked) {
          settled = true;
          window.clearTimeout(timeoutId);
          setCloudChecked(true);
          if (typeof status.cloudReachable === 'boolean') {
            setCloudReachable(status.cloudReachable);
          }
          if (status.hasCloudPassword) {
            setHasCloudPassword(true);
          }
        }
      }
    );

    return () => {
      window.clearTimeout(timeoutId);
      unsub();
    };
  }, []);

  const isCustomSet =
    !adminSecurity.isDefaultPassword ||
    (adminSecurity.adminPassword.trim() !== '' &&
      adminSecurity.adminPassword.trim() !== '123456');

  // Only allow first-time setup when cloud was positively reached and confirmed NO password exists
  const showSetupScreen = cloudChecked && cloudReachable && !hasCloudPassword && !isCustomSet;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const now = Date.now();
    if (lockedUntil > now) {
      const waitSec = Math.ceil((lockedUntil - now) / 1000);
      setErrorMsg(`অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ${waitSec} সেকেন্ড পর আবার চেষ্টা করুন।`);
      return;
    }

    const cleanInput = loginPass.trim();
    if (!cleanInput) {
      setErrorMsg('অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড লিখুন');
      return;
    }

    setIsVerifyingLogin(true);
    let latestSec = adminSecurity;
    let verifiedCloudReachable = cloudReachable;
    let verifiedExistsInCloud = hasCloudPassword;

    try {
      // Always verify against latest cloud password if local state looks default or unconfirmed
      if (!isCustomSet || !hasCloudPassword || !cloudReachable) {
        const res = await fetchAdminSecurityFromCloud(8000);
        latestSec = res.settings;
        setAdminSecurity(res.settings);
        verifiedCloudReachable = res.reachable;
        verifiedExistsInCloud = res.existsInCloud;
        setCloudReachable(res.reachable);
        if (res.existsInCloud) {
          setHasCloudPassword(true);
        }
      }
    } finally {
      setIsVerifyingLogin(false);
    }

    const latestCustomSet =
      !latestSec.isDefaultPassword ||
      (latestSec.adminPassword.trim() !== '' &&
        latestSec.adminPassword.trim() !== '123456');

    if (!verifiedCloudReachable && !latestCustomSet) {
      setErrorMsg('⛔ ক্লাউড নিরাপত্তা সার্ভারের সাথে সংযোগ হয়নি। ইন্টারনেট সংযোগ চালু করে আবার চেষ্টা করুন।');
      return;
    }

    const activePass = (
      latestSec.adminPassword ||
      (typeof window !== 'undefined'
        ? window.localStorage.getItem('texware_admin_password')
        : '') ||
      ''
    ).trim();

    const isMatched =
      latestCustomSet || verifiedExistsInCloud
        ? activePass !== '' && cleanInput === activePass
        : false;

    if (isMatched) {
      setFailedAttempts(0);
      setLockedUntil(0);
      setLoginPass('');
      persistAdminSession();
      showToast('✓ অ্যাডমিন যাচাইকরণ সফল — ওয়েবসাইটে স্বাগতম');
      onSuccess?.();
      return;
    }

    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    if (nextAttempts >= 5) {
      setLockedUntil(Date.now() + 30_000);
      setFailedAttempts(0);
      setErrorMsg('৫ বার ভুল পাসওয়ার্ড দেওয়ায় ৩০ সেকেন্ডের জন্য লক করা হয়েছে।');
      return;
    }

    setErrorMsg('⛔ ভুল পাসওয়ার্ড! সঠিক অ্যাডমিন পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।');
  };

  const handleFirstTimeSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const p1 = firstPass.trim();
    const p2 = firstPassConfirm.trim();
    if (p1.length < 6) {
      setErrorMsg('নিরাপত্তার জন্য পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
      return;
    }
    if (p1 === '123456' || p1.toLowerCase() === 'admin123') {
      setErrorMsg('অনুগ্রহ করে "123456" বাদ দিয়ে একটি নিরাপদ ব্যক্তিগত পাসওয়ার্ড দিন');
      return;
    }
    if (p1 !== p2) {
      setErrorMsg('উভয় পাসওয়ার্ড মিলছে না, অনুগ্রহ করে যাচাই করুন');
      return;
    }

    setIsSubmitting(true);
    try {
      await saveAdminSecurity(p1, false);
      setHasCloudPassword(true);
      setFirstPass('');
      setFirstPassConfirm('');
      persistAdminSession();
      showToast('✓ অ্যাডমিন পাসওয়ার্ড সংরক্ষিত হয়েছে — ওয়েবসাইট আনলক করা হয়েছে');
      onSuccess?.();
    } catch {
      setErrorMsg('পাসওয়ার্ড সংরক্ষণ করতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08142E] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle architectural background grid */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #3B82F6 0%, transparent 45%), radial-gradient(circle at 80% 80%, #1D4ED8 0%, transparent 45%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden">
        {/* Executive Deep Navy Header */}
        <div className="bg-gradient-to-br from-[#08142E] via-[#0F2149] to-[#163372] px-6 py-7 text-center text-white border-b border-white/10">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-lg border border-amber-300/80 flex items-center justify-center">
              <img
                src="/logo.png"
                alt="টেক্স ওয়ার অ্যাপারেলস"
                width={44}
                height={44}
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-amber-300 mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>সুরক্ষিত অ্যাডমিন ও ম্যানেজমেন্ট গেটওয়ে</span>
          </div>

          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
            টেক্স ওয়ার অ্যাপারেলস
          </h1>
          <p className="text-xs text-blue-100/80 mt-1 leading-relaxed">
            গার্মেন্টস ম্যানেজমেন্ট সফটওয়্যারে প্রবেশের জন্য অ্যাডমিন পাসওয়ার্ড প্রদান করুন
          </p>
        </div>

        <div className="p-6">
          {!cloudChecked ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
              <p className="text-xs font-semibold text-slate-600">
                নিরাপত্তা ব্যবস্থা যাচাই করা হচ্ছে...
              </p>
            </div>
          ) : showSetupScreen ? (
            <form onSubmit={handleFirstTimeSetup} className="space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block">
                    প্রথমবার অ্যাডমিন পাসওয়ার্ড সেট করুন
                  </span>
                  সাইটের সম্পূর্ণ নিরাপত্তা নিশ্চিত করতে আপনার নিজস্ব একটি শক্তিশালী পাসওয়ার্ড নির্ধারণ করুন।
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  নতুন অ্যাডমিন পাসওয়ার্ড *
                </label>
                <div className="relative">
                  <input
                    type={showFirstPass ? 'text' : 'password'}
                    required
                    autoFocus
                    value={firstPass}
                    onChange={(e) => setFirstPass(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষর বা সংখ্যা"
                    className="w-full py-2.5 pl-3.5 pr-10 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFirstPass(!showFirstPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showFirstPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  পাসওয়ার্ড নিশ্চিত করুন *
                </label>
                <input
                  type={showFirstPass ? 'text' : 'password'}
                  required
                  value={firstPassConfirm}
                  onChange={(e) => setFirstPassConfirm(e.target.value)}
                  placeholder="পাসওয়ার্ডটি পুনরায় লিখুন"
                  className="w-full py-2.5 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1D63DC] to-[#2563EB] hover:from-blue-600 hover:to-blue-700 disabled:opacity-60 text-white font-bold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>{isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'পাসওয়ার্ড সেট করে প্রবেশ করুন'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              {isCustomSet ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>ক্লাউড পাসওয়ার্ড সুরক্ষা সক্রিয় রয়েছে।</span>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>লগইন করার পর পাসওয়ার্ড সেটিংস থেকে আপনার নিজস্ব পাসওয়ার্ড পরিবর্তন করে নেওয়ার পরামর্শ দেওয়া হচ্ছে।</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  অ্যাডমিন পাসওয়ার্ড *
                </label>
                <div className="relative">
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    autoFocus
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="আপনার অ্যাডমিন পাসওয়ার্ড লিখুন"
                    className="w-full py-2.5 pl-3.5 pr-10 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass(!showLoginPass)}
                    aria-label="পাসওয়ার্ড দেখুন"
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isVerifyingLogin}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1D63DC] to-[#2563EB] hover:from-blue-600 hover:to-blue-700 disabled:opacity-60 text-white font-bold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-2"
              >
                {isVerifyingLogin ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>পাসওয়ার্ড যাচাই হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>পাসওয়ার্ড দিয়ে প্রবেশ করুন</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Admin Web App (PWA) Download & Install Button */}
          {!isInstalled && (
            <div className="mt-4 pt-3.5 border-t border-slate-200 space-y-1.5">
              <button
                type="button"
                onClick={handleAdminAppDownload}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-700 to-emerald-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {isInstallable
                    ? '⚡ ১-ক্লিকে অ্যাডমিন ওয়েব অ্যাপ ডাউনলোড ও ইনস্টল করুন'
                    : '📱 অ্যাডমিন ওয়েব অ্যাপ ফোনে ডাউনলোড ও ইনস্টল করুন'}
                </span>
              </button>
              {isInstallable && (
                <button
                  type="button"
                  onClick={() => setShowInstallModal(true)}
                  className="w-full text-center text-[11px] font-semibold text-slate-500 hover:text-blue-700 cursor-pointer transition"
                >
                  ইনস্টল নির্দেশিকা বা লিংক দেখুন
                </button>
              )}
            </div>
          )}

          {/* Discreet links for standalone public/worker/investor portals */}
          {onNavigatePortal && (
            <div className="mt-4 pt-4 border-t border-slate-200">
              <p className="text-[10.5px] font-semibold text-slate-400 text-center mb-2.5">
                অন্যান্য পৃথক পোর্টাল (শুধুমাত্র নির্ধারিত ব্যবহারকারীদের জন্য)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <a
                  href="/worker"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[11px] font-semibold text-slate-700 flex flex-col items-center gap-1 transition cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span>শ্রমিক লগইন</span>
                </a>
                <a
                  href="/apply"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[11px] font-semibold text-slate-700 flex flex-col items-center gap-1 transition cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>নিয়োগ আবেদন</span>
                </a>
                <a
                  href="/investor"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[11px] font-semibold text-slate-700 flex flex-col items-center gap-1 transition cursor-pointer"
                >
                  <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                  <span>ইনভেস্টর</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {onBackToWebsite && (
        <button
          type="button"
          onClick={onBackToWebsite}
          className="relative z-10 mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>মূল ওয়েবসাইটে ফিরে যান</span>
        </button>
      )}

      <p className="relative z-10 mt-3 text-[11px] text-slate-400 text-center">
        © টেক্স ওয়ার অ্যাপারেলস · শুধুমাত্র অনুমোদিত অ্যাডমিন ও এইচআর প্রবেশাধিকার
      </p>

      <InstallAppModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        appName="টেক্স ওয়ার অ্যাডমিন অ্যাপ"
        appSubtitle="কারখানা পরিচালনা, বেতন হিসাব ও এইচআর ব্যবস্থাপনা পোর্টাল"
        mode="admin"
        allowAppSwitcher={false}
      />
    </div>
  );
};
