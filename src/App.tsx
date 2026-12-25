/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Employee } from './types';
import { subscribeEmployees, getLocalEmployees, subscribeJobApplications, subscribeWebsiteInquiries, purgeAllDemoData, isDemoEmployee } from './lib/firebase';
import { initTelegramWebApp } from './lib/telegram';
import { Header, AppMode } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { CommandDashboard } from './components/CommandDashboard';
import { UserSalaryApp } from './components/UserSalaryApp';
import { AdminPanel, AdminTab } from './components/AdminPanel';
import { JobApplicationForm } from './components/JobApplicationForm';
import { WorkerPortal } from './components/WorkerPortal';
import { InvestmentHub } from './components/InvestmentHub';
import { InvestorPortal } from './components/InvestorPortal';
import { ResignationModal } from './components/ResignationModal';
import { ResignationLetterModal } from './components/ResignationLetterModal';
import { SuspensionNoticeModal } from './components/SuspensionNoticeModal';
import { TerminationNoticeModal } from './components/TerminationNoticeModal';
import { InstallAppModal } from './components/InstallAppModal';
import { AdminLoginGate } from './components/AdminLoginGate';
import { PublicCorporateSite } from './components/PublicCorporateSite';
import { WebsiteAdminTab } from './components/WebsiteAdminTab';
import { QuotationMessagesAdminTab } from './components/QuotationMessagesAdminTab';
import { TeamMembersQuickModal } from './components/TeamMembersQuickModal';
import { Toast } from './components/Toast';
import { useAdminSessionActive, clearAdminSession } from './lib/adminSession';

interface ResolvedRouteState {
  tab: AppMode;
  isStandaloneUserApp: boolean;
  explicitLoginRoute: boolean;
  workerId: string;
  investorId: string;
  mobile: string;
  token: string;
  installModal: boolean;
}

function resolveRouteFromLocation(): ResolvedRouteState {
  const fallback: ResolvedRouteState = {
    tab: 'dashboard',
    isStandaloneUserApp: false,
    explicitLoginRoute: false,
    workerId: '',
    investorId: '',
    mobile: '',
    token: '',
    installModal: false,
  };

  if (typeof window === 'undefined') return fallback;

  const pathname = (window.location.pathname || '').toLowerCase();
  const hash = (window.location.hash || '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const mode = (params.get('mode') || '').toLowerCase();
  const tab = (params.get('tab') || '').toLowerCase();
  const portal = (params.get('portal') || '').toLowerCase();
  const admin = params.get('admin');

  const isApplyRoute =
    mode === 'apply' ||
    tab === 'apply' ||
    portal === 'apply' ||
    pathname === '/apply' ||
    pathname === '/apply/' ||
    pathname.includes('/apply') ||
    hash === '#apply' ||
    hash === '#/apply';

  const isInvestorRoute =
    !isApplyRoute &&
    (pathname.includes('texwareinvestment') ||
      pathname === '/investor' ||
      pathname === '/investor/' ||
      hash.includes('texwareinvestment') ||
      hash === '#investor' ||
      portal === 'texwareinvestment' ||
      portal === 'investor' ||
      mode === 'texwareinvestment' ||
      mode === 'investor' ||
      tab === 'investor');

  const isWorkerRoute =
    !isApplyRoute &&
    !isInvestorRoute &&
    (pathname.includes('texwareworker') ||
      pathname === '/worker' ||
      pathname === '/worker/' ||
      hash.includes('texwareworker') ||
      hash === '#worker' ||
      portal === 'texwareworker' ||
      portal === 'worker' ||
      mode === 'texwareworker' ||
      mode === 'worker' ||
      tab === 'worker');

  const isUserRoute =
    !isApplyRoute &&
    !isInvestorRoute &&
    !isWorkerRoute &&
    (pathname.includes('texwareuser') ||
      pathname === '/user' ||
      pathname === '/user/' ||
      hash.includes('texwareuser') ||
      hash === '#user' ||
      portal === 'texwareuser' ||
      portal === 'user' ||
      mode === 'texwareuser' ||
      mode === 'user');

  const wid = params.get('workerId') || (!isInvestorRoute ? (params.get('id') || '') : '');
  const invId =
    params.get('investorId') ||
    params.get('agreementNo') ||
    params.get('investorCode') ||
    (isInvestorRoute ? (params.get('id') || '') : '');
  const mob = params.get('mobile') || params.get('investorMobile') || '';
  const tok = params.get('token') || params.get('key') || '';
  const installModal = params.get('install') === '1';

  const cleanPathSegment = pathname.replace(/^\/+|\/+$/g, '');

  let resolvedTab: AppMode = 'dashboard';
  let standaloneUser = false;
  let explicitLoginRoute = false;

  if (isApplyRoute) {
    resolvedTab = 'apply';
  } else if (isInvestorRoute) {
    resolvedTab = 'investor';
  } else if (isWorkerRoute) {
    resolvedTab = 'worker';
  } else if (isUserRoute) {
    resolvedTab = 'user';
    standaloneUser = true;
  } else if (cleanPathSegment === 'login' || mode === 'login' || tab === 'login') {
    resolvedTab = 'dashboard';
    explicitLoginRoute = true;
  } else if (mode === 'website' || tab === 'website' || cleanPathSegment === 'website') {
    resolvedTab = 'website';
    explicitLoginRoute = true;
  } else if (mode === 'quotations' || tab === 'quotations' || cleanPathSegment === 'quotations') {
    resolvedTab = 'quotations';
    explicitLoginRoute = true;
  } else if (mode === 'applications' || tab === 'applications' || cleanPathSegment === 'applications') {
    resolvedTab = 'applications';
    explicitLoginRoute = true;
  } else if (mode === 'investment' || tab === 'investment' || cleanPathSegment === 'investment') {
    resolvedTab = 'investment';
    explicitLoginRoute = true;
  } else if (tab === 'user' || tab === 'calculator' || cleanPathSegment === 'calculator') {
    resolvedTab = 'user';
    explicitLoginRoute = true;
  } else if (
    tab === 'attendance' ||
    tab === 'salaries' ||
    tab === 'form' ||
    tab === 'details' ||
    tab === 'password' ||
    tab === 'telegram' ||
    tab === 'sms' ||
    tab === 'factory'
  ) {
    resolvedTab = tab as AppMode;
    explicitLoginRoute = true;
  } else if (
    cleanPathSegment === 'attendance' ||
    cleanPathSegment === 'salaries' ||
    cleanPathSegment === 'form' ||
    cleanPathSegment === 'details' ||
    cleanPathSegment === 'password' ||
    cleanPathSegment === 'telegram' ||
    cleanPathSegment === 'sms' ||
    cleanPathSegment === 'factory'
  ) {
    resolvedTab = cleanPathSegment as AppMode;
    explicitLoginRoute = true;
  } else if (mode === 'admin' || admin === 'true' || admin === '1' || cleanPathSegment === 'admin' || cleanPathSegment === 'workers') {
    resolvedTab = 'admin';
    explicitLoginRoute = true;
  }

  return {
    tab: resolvedTab,
    isStandaloneUserApp: standaloneUser,
    explicitLoginRoute,
    workerId: wid,
    investorId: invId,
    mobile: mob,
    token: tok,
    installModal,
  };
}

export default function App() {
  const isAdminAuthenticated = useAdminSessionActive();
  const [initialRoute] = useState<ResolvedRouteState>(() => resolveRouteFromLocation());
  const [currentTab, setCurrentTab] = useState<AppMode>(initialRoute.tab);
  const [tabHistory, setTabHistory] = useState<AppMode[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>(() =>
    initialRoute.tab === 'worker' ? getLocalEmployees() : []
  );
  const [pendingApplicationsCount, setPendingApplicationsCount] = useState<number>(0);
  const [newQuotationsCount, setNewQuotationsCount] = useState<number>(0);
  const [urlWorkerId, setUrlWorkerId] = useState<string>(initialRoute.workerId);
  const [urlInvestorId, setUrlInvestorId] = useState<string>(initialRoute.investorId);
  const [urlMobile, setUrlMobile] = useState<string>(initialRoute.mobile);
  const [urlToken, setUrlToken] = useState<string>(initialRoute.token);
  const [resignationModalEmp, setResignationModalEmp] = useState<Employee | null>(null);
  const [resignationLetterEmp, setResignationLetterEmp] = useState<Employee | null>(null);
  const [suspensionNoticeEmp, setSuspensionNoticeEmp] = useState<Employee | null>(null);
  const [terminationNoticeEmp, setTerminationNoticeEmp] = useState<Employee | null>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(initialRoute.installModal);
  const [showMembersModal, setShowMembersModal] = useState<boolean>(false);
  const [isStandaloneUserApp, setIsStandaloneUserApp] = useState<boolean>(initialRoute.isStandaloneUserApp);
  const [showAdminLoginView, setShowAdminLoginView] = useState<boolean>(initialRoute.explicitLoginRoute);
  const [previewPublicSite, setPreviewPublicSite] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const getCleanPathForTab = (tab: AppMode, standaloneUserOverride?: boolean): string => {
    const useStandaloneUser = standaloneUserOverride ?? isStandaloneUserApp;
    switch (tab) {
      case 'dashboard':
        return '/';
      case 'apply':
        return '/apply';
      case 'worker':
        return '/worker';
      case 'investor':
        return '/investor';
      case 'user':
        return useStandaloneUser ? '/user' : '/calculator';
      case 'admin':
        return '/admin';
      case 'attendance':
      case 'salaries':
      case 'form':
      case 'details':
      case 'password':
      case 'telegram':
      case 'sms':
      case 'factory':
      case 'applications':
      case 'investment':
      case 'website':
      case 'quotations':
        return `/${tab}`;
      default:
        return '/';
    }
  };

  const syncBrowserHistoryUrl = (
    tab: AppMode,
    standaloneUserOverride?: boolean,
    pushHistory: boolean = false
  ) => {
    if (typeof window !== 'undefined') {
      try {
        const targetPath = getCleanPathForTab(tab, standaloneUserOverride);
        const currentPath = window.location.pathname || '/';
        if (currentPath !== targetPath || window.location.search || window.location.hash) {
          if (pushHistory && currentPath !== targetPath) {
            window.history.pushState(null, '', targetPath);
          } else {
            window.history.replaceState(null, '', targetPath);
          }
        }
      } catch {
        // Ignore iframe history errors if any
      }
    }
  };

  const scrollToTopInstant = () => {
    if (typeof window !== 'undefined') {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      } catch {
        window.scrollTo(0, 0);
      }
    }
  };

  // Handle tab change and synchronize clean URL route without full reload
  const handleTabChange = (newTab: AppMode) => {
    if (newTab === 'apply' || newTab === 'worker' || newTab === 'investor') {
      // Leaving admin panel requires logging in again next time
      clearAdminSession();
      setPreviewPublicSite(false);
      setShowAdminLoginView(false);
      setTabHistory([]);
      setCurrentTab(newTab);
      syncBrowserHistoryUrl(newTab, undefined, true);
      scrollToTopInstant();
      requestAnimationFrame(scrollToTopInstant);
      return;
    }
    setCurrentTab((prev) => {
      if (prev !== newTab) {
        setTabHistory((hist) => [...hist.slice(-19), prev]);
      }
      return newTab;
    });
    syncBrowserHistoryUrl(newTab, undefined, true);
    scrollToTopInstant();
  };

  // Step back to previous tab (or default to dashboard)
  const handleGoBack = () => {
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((hist) => hist.slice(0, -1));
      setCurrentTab(prevTab);
      syncBrowserHistoryUrl(prevTab, undefined, false);
      scrollToTopInstant();
    } else if (currentTab !== 'dashboard') {
      setCurrentTab('dashboard');
      syncBrowserHistoryUrl('dashboard', undefined, false);
      scrollToTopInstant();
    }
  };

  // Dynamically update PWA Manifest and Document Title per isolated app scope
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isApply = currentTab === 'apply';
    const isWorker = currentTab === 'worker';
    const isInvestor = currentTab === 'investor';
    const isUser = currentTab === 'user' && isStandaloneUserApp;
    const titleEl = document.querySelector('title');
    const manifestEl = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    const themeColorEl = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    const appleTitleEl = document.querySelector('meta[name="apple-mobile-web-app-title"]') as HTMLMetaElement | null;

    const isPublicUnauthHome =
      !isAdminAuthenticated && currentTab === 'dashboard' && !showAdminLoginView && !isStandaloneUserApp;
    const targetHref = isWorker
      ? '/worker-manifest.webmanifest'
      : isInvestor
      ? '/investor-manifest.webmanifest'
      : isUser
      ? '/user-manifest.webmanifest'
      : isPublicUnauthHome
      ? '/worker-manifest.webmanifest'
      : '/admin-manifest.webmanifest';
    if (manifestEl && manifestEl.getAttribute('href') !== targetHref) {
      manifestEl.setAttribute('href', targetHref);
    }

    if (isApply) {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার অ্যাপারেলস - অনলাইন চাকরির আবেদন ফরম';
      if (themeColorEl) themeColorEl.content = '#08142E';
      if (appleTitleEl) appleTitleEl.content = 'চাকরির আবেদন';
    } else if (isWorker) {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার শ্রমিক অ্যাপ';
      if (themeColorEl) themeColorEl.content = '#0f766e';
      if (appleTitleEl) appleTitleEl.content = 'শ্রমিক অ্যাপ';
    } else if (isInvestor) {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার ইনভেস্টর অ্যাপ';
      if (themeColorEl) themeColorEl.content = '#08142E';
      if (appleTitleEl) appleTitleEl.content = 'ইনভেস্টর';
    } else if (isUser) {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার ইউজার অ্যাপ - বেতন ক্যালকুলেটর';
      if (themeColorEl) themeColorEl.content = '#1D63DC';
      if (appleTitleEl) appleTitleEl.content = 'বেতন অ্যাপ';
    } else if (isPublicUnauthHome) {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার অ্যাপারেলস';
      if (themeColorEl) themeColorEl.content = '#08142E';
      if (appleTitleEl) appleTitleEl.content = 'টেক্স ওয়ার অ্যাপারেলস';
    } else {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার অ্যাডমিন অ্যাপ';
      if (themeColorEl) themeColorEl.content = '#08142E';
      if (appleTitleEl) appleTitleEl.content = 'টেক্স এডমিন';
    }
  }, [currentTab, isStandaloneUserApp, isAdminAuthenticated, showAdminLoginView]);

  // Normalize browser URL on initial mount & handle popstate / Telegram init
  useEffect(() => {
    initTelegramWebApp();
    if (typeof window !== 'undefined') {
      try {
        const targetPath = getCleanPathForTab(initialRoute.tab, initialRoute.isStandaloneUserApp);
        const sp = new URLSearchParams(window.location.search || '');
        sp.delete('mode');
        sp.delete('portal');
        sp.delete('tab');
        sp.delete('admin');
        const cleanedQuery = sp.toString();
        const keepSearch =
          (initialRoute.tab === 'worker' || initialRoute.tab === 'investor' || initialRoute.isStandaloneUserApp) &&
          cleanedQuery
            ? `?${cleanedQuery}`
            : '';
        const desiredUrl = `${targetPath}${keepSearch}`;
        if (`${window.location.pathname}${window.location.search}` !== desiredUrl) {
          window.history.replaceState(null, '', desiredUrl);
        }
      } catch { /* noop */ }
    }

    const handlePopState = () => {
      const next = resolveRouteFromLocation();
      const leavingAdminArea =
        next.tab === 'apply' ||
        next.tab === 'worker' ||
        next.tab === 'investor' ||
        (next.tab === 'dashboard' && !next.explicitLoginRoute);
      if (leavingAdminArea) {
        clearAdminSession();
        setPreviewPublicSite(false);
      }
      setIsStandaloneUserApp(next.isStandaloneUserApp);
      setShowAdminLoginView(next.explicitLoginRoute);
      setCurrentTab(next.tab);
      setUrlWorkerId(next.workerId);
      setUrlInvestorId(next.investorId);
      setUrlMobile(next.mobile);
      setUrlToken(next.token);
      scrollToTopInstant();
      if (typeof window !== 'undefined') {
        const targetPath = getCleanPathForTab(next.tab, next.isStandaloneUserApp);
        if (window.location.pathname !== targetPath) {
          try {
            window.history.replaceState(null, '', `${targetPath}${window.location.search || ''}`);
          } catch {}
        }
      }
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Subscribe to sensitive employee & application data only when authenticated (or inside Worker Login portal)
  useEffect(() => {
    const needsWorkersData = isAdminAuthenticated || currentTab === 'worker';
    if (!needsWorkersData) {
      setEmployees([]);
      setPendingApplicationsCount(0);
      return;
    }

    setEmployees(getLocalEmployees());
    const unsubscribeEmps = subscribeEmployees((data) => {
      setEmployees(data);
    });

    let unsubscribeApps = () => {};
    let unsubscribeQuotes = () => {};
    if (isAdminAuthenticated) {
      unsubscribeApps = subscribeJobApplications((apps) => {
        const p = apps.filter((a) => a.status === 'pending').length;
        setPendingApplicationsCount(p);
      });
      unsubscribeQuotes = subscribeWebsiteInquiries((list) => {
        setNewQuotationsCount(list.filter((q) => q.status === 'new').length);
      });
      // নিশ্চিত করুন কোনো ডেমো কর্মী বা ডেমো হাজিরা অবশিষ্ট নেই
      purgeAllDemoData().catch(() => {});
    } else {
      setPendingApplicationsCount(0);
      setNewQuotationsCount(0);
    }

    return () => {
      unsubscribeEmps();
      unsubscribeApps();
      unsubscribeQuotes();
    };
  }, [isAdminAuthenticated, currentTab]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const cleanEmployees = employees.filter((e) => !isDemoEmployee(e));
  const activeEmployees = cleanEmployees.filter((e) => e.status === 'active');
  const resignedEmployees = cleanEmployees.filter((e) => e.status === 'resigned');
  const suspendedEmployees = cleanEmployees.filter((e) => e.status === 'suspended');
  const terminatedEmployees = cleanEmployees.filter((e) => e.status === 'terminated');

  const renderMainView = () => {
    if (currentTab === 'investor') {
      return (
        <InvestorPortal
          initialInvestorId={urlInvestorId}
          initialMobile={urlMobile}
          onSwitchToWorkerPortal={() => handleTabChange('worker')}
          showToast={showToast}
        />
      );
    }
    if (currentTab === 'worker') {
      return (
        <WorkerPortal
          employees={cleanEmployees}
          initialWorkerId={urlWorkerId}
          initialMobile={urlMobile}
          initialToken={urlToken}
          showToast={showToast}
        />
      );
    }
    if (currentTab === 'apply') {
      return (
        <JobApplicationForm
          showToast={showToast}
          isStandalone={true}
        />
      );
    }
    if (currentTab === 'dashboard') {
      return (
        <CommandDashboard
          employees={cleanEmployees}
          pendingApplicationsCount={pendingApplicationsCount}
          newQuotationsCount={newQuotationsCount}
          onNavigate={handleTabChange}
          onOpenInstallModal={() => setShowInstallModal(true)}
          onOpenMembersModal={() => setShowMembersModal(true)}
        />
      );
    }
    if (currentTab === 'investment') {
      return (
        <InvestmentHub
          onBackToApp={handleGoBack}
          showToast={showToast}
          isAdmin={true}
        />
      );
    }
    if (currentTab === 'website') {
      return (
        <WebsiteAdminTab
          showToast={showToast}
          onPreviewSite={() => setPreviewPublicSite(true)}
        />
      );
    }
    if (currentTab === 'quotations') {
      return <QuotationMessagesAdminTab showToast={showToast} />;
    }
    if (currentTab === 'user') {
      return (
        <UserSalaryApp
          employees={cleanEmployees}
          onOpenResignationModal={(emp) => setResignationModalEmp(emp)}
          onOpenResignationLetter={(emp) => setResignationLetterEmp(emp)}
          onOpenSuspensionNotice={(emp) => setSuspensionNoticeEmp(emp)}
          onOpenTerminationNotice={(emp) => setTerminationNoticeEmp(emp)}
          showToast={showToast}
        />
      );
    }
    return (
      <AdminPanel
        employees={cleanEmployees}
        onOpenResignationModal={(emp) => setResignationModalEmp(emp)}
        onOpenResignationLetter={(emp) => setResignationLetterEmp(emp)}
        onOpenSuspensionNotice={(emp) => setSuspensionNoticeEmp(emp)}
        onOpenTerminationNotice={(emp) => setTerminationNoticeEmp(emp)}
        showToast={showToast}
        onBack={handleGoBack}
        onOpenMembersModal={() => setShowMembersModal(true)}
        initialTab={
          currentTab === 'admin'
            ? 'list'
            : currentTab === 'applications'
            ? 'applications'
            : (currentTab as AdminTab)
        }
        onTabChange={(tab) => {
          if (
            tab === 'attendance' ||
            tab === 'salaries' ||
            tab === 'form' ||
            tab === 'details' ||
            tab === 'password' ||
            tab === 'telegram' ||
            tab === 'sms' ||
            tab === 'factory' ||
            tab === 'applications' ||
            tab === 'quotations'
          ) {
            handleTabChange(tab as AppMode);
          } else if (tab === 'list') {
            handleTabChange('admin');
          }
        }}
      />
    );
  };

  const isSeparatePortal =
    currentTab === 'apply' ||
    currentTab === 'investor' ||
    currentTab === 'worker';

  const requiresAdminGate = !isSeparatePortal && !isAdminAuthenticated;

  if (requiresAdminGate) {
    // Public corporate homepage at / for visitors; AdminLoginGate opens when clicking Admin Login or visiting a protected ERP route
    const shouldShowPublicSite =
      !showAdminLoginView && currentTab === 'dashboard' && !isStandaloneUserApp;

    if (shouldShowPublicSite) {
      return (
        <>
          <PublicCorporateSite
            onNavigatePortal={(portalTab) => {
              if (portalTab === 'user') {
                setIsStandaloneUserApp(true);
                setShowAdminLoginView(true);
                setCurrentTab('user');
                syncBrowserHistoryUrl('user', true, true);
              } else {
                handleTabChange(portalTab);
              }
            }}
            onOpenInstallModal={() => setShowInstallModal(true)}
            showToast={showToast}
          />
          <InstallAppModal
            isOpen={showInstallModal}
            onClose={() => setShowInstallModal(false)}
            mode="worker"
            availableApps={['worker', 'investor']}
            allowAppSwitcher={true}
          />
          <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
        </>
      );
    }

    return (
      <>
        <AdminLoginGate
          onSuccess={() => {
            setShowAdminLoginView(false);
            setPreviewPublicSite(false);
          }}
          onBackToWebsite={() => {
            setShowAdminLoginView(false);
            setIsStandaloneUserApp(false);
            setCurrentTab('dashboard');
            try {
              window.history.pushState(null, '', '/');
            } catch {}
          }}
          onNavigatePortal={(tab) => handleTabChange(tab)}
          showToast={showToast}
        />
        <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
      </>
    );
  }

  // Authenticated Admin live preview of the public corporate homepage
  if (isAdminAuthenticated && previewPublicSite) {
    return (
      <>
        <PublicCorporateSite
          isAdminPreview={true}
          onExitPreview={() => setPreviewPublicSite(false)}
          onNavigatePortal={(portalTab) => {
            setPreviewPublicSite(false);
            handleTabChange(portalTab);
          }}
          onOpenInstallModal={() => setShowInstallModal(true)}
          showToast={showToast}
        />
        <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#EEF2F7] text-slate-900">
      {isSeparatePortal || (currentTab === 'user' && isStandaloneUserApp) ? (
        currentTab === 'investor' ? (
          <main className="w-full min-h-screen">{renderMainView()}</main>
        ) : (
          <div className="w-full max-w-5xl mx-auto p-3 sm:p-5 pb-12">
            {currentTab === 'user' && isStandaloneUserApp && (
              <div className="mb-4 rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 p-3.5 sm:p-4 text-white shadow-lg flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src="/logo.png" alt="Texware Logo" width={40} height={40} className="w-10 h-10 rounded-xl bg-white p-1 object-contain border border-amber-300" />
                  <div>
                    <h1 className="text-sm sm:text-base font-black leading-tight">টেক্স ওয়ার ইউজার অ্যাপ</h1>
                    <p className="text-[11px] text-blue-100">বেতন ক্যালকুলেটর, পে-স্লিপ ও হাজিরা রিপোর্ট</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowInstallModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow-md transition active:scale-95 cursor-pointer"
                  >
                    📱 ফোনে ইউজার অ্যাপ ইনস্টল করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearAdminSession();
                      showToast('🔒 ওয়েবসাইট লক করা হয়েছে');
                    }}
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition cursor-pointer"
                  >
                    🔒 লক করুন
                  </button>
                </div>
              </div>
            )}
            <main>{renderMainView()}</main>
          </div>
        )
      ) : (
        <div className="min-h-screen flex">
          <Sidebar
            currentTab={currentTab}
            onTabChange={handleTabChange}
            pendingApplicationsCount={pendingApplicationsCount}
            newQuotationsCount={newQuotationsCount}
            activeWorkersCount={activeEmployees.length}
            onOpenInstallModal={() => setShowInstallModal(true)}
            onOpenMembersModal={() => setShowMembersModal(true)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
            <Header
              currentTab={currentTab}
              onTabChange={handleTabChange}
              activeCount={activeEmployees.length}
              resignedCount={resignedEmployees.length}
              suspendedCount={suspendedEmployees.length}
              terminatedCount={terminatedEmployees.length}
              totalCount={cleanEmployees.length}
              pendingApplicationsCount={pendingApplicationsCount}
              employees={cleanEmployees}
              onOpenInstallModal={() => setShowInstallModal(true)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onBack={currentTab !== 'dashboard' ? handleGoBack : undefined}
            />

            <main className="flex-1 w-full max-w-[1440px] mx-auto p-3 sm:p-4 lg:p-5">
              {renderMainView()}
            </main>

            <footer className="border-t border-slate-200/90 bg-white py-3 px-4 sm:px-6 text-center text-[11px] text-slate-500 no-print">
              <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1">
                <span className="font-medium text-slate-600">© টেক্স ওয়ার অ্যাপারেলস — গার্মেন্টস এইচআর ও পে-রোল সিস্টেম</span>
                <span className="text-[10.5px] text-slate-400 font-mono">
                  রিয়েল-টাইম ক্লাউড ডেটাবেস · POS 58mm পে-স্লিপ · ইনভেস্টমেন্ট ও শ্রমিক পোর্টাল
                </span>
              </div>
            </footer>
          </div>
        </div>
      )}

      {/* Global Resignation / Status Modal */}
      <ResignationModal
        employee={resignationModalEmp}
        isOpen={Boolean(resignationModalEmp)}
        onClose={() => setResignationModalEmp(null)}
        onSuccess={(msg) => showToast(msg)}
        onOpenResignationLetter={(emp) => setResignationLetterEmp(emp)}
        onOpenSuspensionNotice={(emp) => setSuspensionNoticeEmp(emp)}
        onOpenTerminationNotice={(emp) => setTerminationNoticeEmp(emp)}
      />

      {/* Global Resignation Form A4 Modal (1-Click Print & PDF) */}
      <ResignationLetterModal
        employee={resignationLetterEmp}
        isOpen={Boolean(resignationLetterEmp)}
        onClose={() => setResignationLetterEmp(null)}
        showToast={showToast}
        onEmployeeUpdated={(updated) => {
          setResignationLetterEmp(updated);
        }}
      />

      {/* Global Suspension Notice A4 Modal (1-Click Print & PDF) */}
      <SuspensionNoticeModal
        employee={suspensionNoticeEmp}
        isOpen={Boolean(suspensionNoticeEmp)}
        onClose={() => setSuspensionNoticeEmp(null)}
        showToast={showToast}
        onEmployeeUpdated={(updated) => {
          setSuspensionNoticeEmp(updated);
        }}
      />

      {/* Global Termination Notice A4 Modal (1-Click Print & PDF) */}
      <TerminationNoticeModal
        employee={terminationNoticeEmp}
        isOpen={Boolean(terminationNoticeEmp)}
        onClose={() => setTerminationNoticeEmp(null)}
        showToast={showToast}
        onEmployeeUpdated={(updated) => {
          setTerminationNoticeEmp(updated);
        }}
      />

      {/* Install PWA Modal */}
      <InstallAppModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        mode={
          currentTab === 'worker'
            ? 'worker'
            : currentTab === 'investor'
            ? 'investor'
            : isStandaloneUserApp
            ? 'user'
            : 'admin'
        }
      />

      {/* Quick Website Team Members Manager (সদস্য+) */}
      <TeamMembersQuickModal
        isOpen={showMembersModal}
        onClose={() => setShowMembersModal(false)}
        showToast={showToast}
      />

      {/* Global Toast */}
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
    </div>
  );
}
