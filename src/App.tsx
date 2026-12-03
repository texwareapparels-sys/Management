/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Employee } from './types';
import { subscribeEmployees, getLocalEmployees, subscribeJobApplications, purgeAllDemoData, isDemoEmployee } from './lib/firebase';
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
import { Toast } from './components/Toast';

interface ResolvedRouteState {
  tab: AppMode;
  isStandaloneUserApp: boolean;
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

  const hasInvestorSession = (() => {
    try {
      return Boolean(localStorage.getItem('texware_investor_session'));
    } catch {
      return false;
    }
  })();
  const isAdminExplicit = mode === 'admin' || admin === 'true' || admin === '1' || pathname.includes('texwareadmin');

  const isInvestorRoute =
    !isApplyRoute &&
    (pathname.includes('texwareinvestment') ||
      hash.includes('texwareinvestment') ||
      portal === 'texwareinvestment' ||
      portal === 'investor' ||
      mode === 'texwareinvestment' ||
      mode === 'investor' ||
      tab === 'investor' ||
      (hasInvestorSession && !isAdminExplicit && (pathname === '/' || pathname === '')));

  const isWorkerRoute =
    !isApplyRoute &&
    !isInvestorRoute &&
    (pathname.includes('texwareworker') ||
      pathname === '/worker' ||
      pathname === '/worker/' ||
      hash.includes('texwareworker') ||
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

  let resolvedTab: AppMode = 'dashboard';
  let standaloneUser = false;

  if (isApplyRoute) {
    resolvedTab = 'apply';
  } else if (isInvestorRoute) {
    resolvedTab = 'investor';
  } else if (isWorkerRoute) {
    resolvedTab = 'worker';
  } else if (isUserRoute) {
    resolvedTab = 'user';
    standaloneUser = true;
  } else if (mode === 'applications' || tab === 'applications') {
    resolvedTab = 'applications';
  } else if (mode === 'investment' || tab === 'investment') {
    resolvedTab = 'investment';
  } else if (tab === 'user' || tab === 'calculator') {
    resolvedTab = 'user';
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
  } else if (mode === 'admin' || admin === 'true' || admin === '1') {
    resolvedTab = 'admin';
  }

  return {
    tab: resolvedTab,
    isStandaloneUserApp: standaloneUser,
    workerId: wid,
    investorId: invId,
    mobile: mob,
    token: tok,
    installModal,
  };
}

export default function App() {
  const [initialRoute] = useState<ResolvedRouteState>(() => resolveRouteFromLocation());
  const [currentTab, setCurrentTab] = useState<AppMode>(initialRoute.tab);
  const [tabHistory, setTabHistory] = useState<AppMode[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>(() => getLocalEmployees());
  const [pendingApplicationsCount, setPendingApplicationsCount] = useState<number>(0);
  const [urlWorkerId, setUrlWorkerId] = useState<string>(initialRoute.workerId);
  const [urlInvestorId, setUrlInvestorId] = useState<string>(initialRoute.investorId);
  const [urlMobile, setUrlMobile] = useState<string>(initialRoute.mobile);
  const [urlToken, setUrlToken] = useState<string>(initialRoute.token);
  const [resignationModalEmp, setResignationModalEmp] = useState<Employee | null>(null);
  const [resignationLetterEmp, setResignationLetterEmp] = useState<Employee | null>(null);
  const [suspensionNoticeEmp, setSuspensionNoticeEmp] = useState<Employee | null>(null);
  const [terminationNoticeEmp, setTerminationNoticeEmp] = useState<Employee | null>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(initialRoute.installModal);
  const [isStandaloneUserApp, setIsStandaloneUserApp] = useState<boolean>(initialRoute.isStandaloneUserApp);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const syncBrowserHistoryUrl = (tab: AppMode, standaloneUserOverride?: boolean) => {
    if (typeof window !== 'undefined') {
      try {
        const useStandaloneUser = standaloneUserOverride ?? isStandaloneUserApp;
        if (tab === 'worker') {
          window.history.replaceState(null, '', '/texwareworker/');
        } else if (tab === 'investor') {
          window.history.replaceState(null, '', '/texwareinvestment/');
        } else if (tab === 'user' && useStandaloneUser) {
          window.history.replaceState(null, '', '/texwareuser/');
        } else if (tab === 'apply') {
          window.history.replaceState(null, '', '/?mode=apply');
        } else {
          window.history.replaceState(null, '', '/texwareadmin/');
        }
      } catch {
        // Ignore iframe history errors if any
      }
    }
  };

  // Handle tab change and synchronize URL route without full reload
  const handleTabChange = (newTab: AppMode) => {
    setCurrentTab((prev) => {
      if (prev !== newTab) {
        setTabHistory((hist) => [...hist.slice(-19), prev]);
      }
      return newTab;
    });
    syncBrowserHistoryUrl(newTab);
  };

  // Step back to previous tab (or default to dashboard)
  const handleGoBack = () => {
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((hist) => hist.slice(0, -1));
      setCurrentTab(prevTab);
      syncBrowserHistoryUrl(prevTab);
    } else if (currentTab !== 'dashboard') {
      setCurrentTab('dashboard');
      syncBrowserHistoryUrl('dashboard');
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

    const targetHref = isWorker
      ? '/worker-manifest.webmanifest'
      : isInvestor
      ? '/investor-manifest.webmanifest'
      : isUser
      ? '/user-manifest.webmanifest'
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
    } else {
      if (titleEl) titleEl.innerText = 'টেক্স ওয়ার অ্যাডমিন অ্যাপ - কারখানা ব্যবস্থাপনা';
      if (themeColorEl) themeColorEl.content = '#08142E';
      if (appleTitleEl) appleTitleEl.content = 'টেক্স এডমিন';
    }
  }, [currentTab, isStandaloneUserApp]);

  // Normalize browser URL on initial mount, subscribe to Firebase RTDB & Init Telegram
  useEffect(() => {
    initTelegramWebApp();
    if (typeof window !== 'undefined') {
      const search = window.location.search || '';
      try {
        if (initialRoute.tab === 'apply') {
          if (window.location.pathname.toLowerCase().includes('texwareadmin')) {
            window.history.replaceState(null, '', `/${search || '?mode=apply'}`);
          }
        } else if (initialRoute.tab === 'investor') {
          window.history.replaceState(null, '', `/texwareinvestment/${search}`);
        } else if (initialRoute.tab === 'worker') {
          window.history.replaceState(null, '', `/texwareworker/${search}`);
        } else if (initialRoute.isStandaloneUserApp) {
          window.history.replaceState(null, '', `/texwareuser/${search}`);
        } else {
          window.history.replaceState(null, '', `/texwareadmin/${search}`);
        }
      } catch { /* noop */ }
    }
    const unsubscribeEmps = subscribeEmployees((data) => {
      setEmployees(data);
    });
    const unsubscribeApps = subscribeJobApplications((apps) => {
      const p = apps.filter((a) => a.status === 'pending').length;
      setPendingApplicationsCount(p);
    });

    // নিশ্চিত করুন কোনো ডেমো কর্মী বা ডেমো হাজিরা অবশিষ্ট নেই
    purgeAllDemoData().catch(() => {});

    const handlePopState = () => {
      const next = resolveRouteFromLocation();
      setIsStandaloneUserApp(next.isStandaloneUserApp);
      setCurrentTab(next.tab);
      setUrlWorkerId(next.workerId);
      setUrlInvestorId(next.investorId);
      setUrlMobile(next.mobile);
      setUrlToken(next.token);
      if (next.tab === 'investor' && typeof window !== 'undefined' && !window.location.pathname.toLowerCase().includes('texwareinvestment')) {
        try {
          window.history.replaceState(null, '', `/texwareinvestment/${window.location.search || ''}`);
        } catch {}
      }
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      unsubscribeEmps();
      unsubscribeApps();
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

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

  const isStandalonePortal =
    currentTab === 'apply' ||
    currentTab === 'investor' ||
    currentTab === 'worker' ||
    (currentTab === 'user' && isStandaloneUserApp);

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
          onBackToApp={tabHistory.length > 0 ? handleGoBack : undefined}
          showToast={showToast}
        />
      );
    }
    if (currentTab === 'apply') {
      return (
        <JobApplicationForm
          onBackToApp={tabHistory.length > 0 ? handleGoBack : undefined}
          showToast={showToast}
          isStandalone={tabHistory.length === 0}
        />
      );
    }
    if (currentTab === 'dashboard') {
      return (
        <CommandDashboard
          employees={cleanEmployees}
          pendingApplicationsCount={pendingApplicationsCount}
          onNavigate={handleTabChange}
          onOpenInstallModal={() => setShowInstallModal(true)}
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
            tab === 'applications'
          ) {
            handleTabChange(tab as AppMode);
          } else if (tab === 'list') {
            handleTabChange('admin');
          }
        }}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#EEF2F7] text-slate-900">
      {isStandalonePortal ? (
        currentTab === 'investor' ? (
          <main className="w-full min-h-screen">{renderMainView()}</main>
        ) : (
          <div className="w-full max-w-5xl mx-auto p-3 sm:p-5 pb-12">
            {currentTab === 'user' && isStandaloneUserApp && (
              <div className="mb-4 rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 p-3.5 sm:p-4 text-white shadow-lg flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src="/logo.png" alt="Texware Logo" className="w-10 h-10 rounded-xl bg-white p-1 object-contain border border-amber-300" />
                  <div>
                    <h1 className="text-sm sm:text-base font-black leading-tight">টেক্স ওয়ার ইউজার অ্যাপ</h1>
                    <p className="text-[11px] text-blue-100">বেতন ক্যালকুলেটর, পে-স্লিপ ও হাজিরা রিপোর্ট</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInstallModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow-md transition active:scale-95 cursor-pointer"
                >
                  📱 ফোনে ইউজার অ্যাপ ইনস্টল করুন
                </button>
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
            activeWorkersCount={activeEmployees.length}
            onOpenInstallModal={() => setShowInstallModal(true)}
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
        mode={currentTab === 'worker' ? 'worker' : isStandaloneUserApp ? 'user' : 'admin'}
      />

      {/* Global Toast */}
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
    </div>
  );
}
