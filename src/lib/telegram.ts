import {
  Employee,
  InvestmentRecord,
  InvestmentStatus,
  InvestmentWithdrawalRecord,
  JobApplication,
  SalaryDisbursementRecord,
  SalaryProgressStatus,
  TelegramSettings,
  WebsiteInquiry,
} from '../types';
import { formatMoney, toBengaliNumber } from './utils';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        close: () => void;
        openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
        openTelegramLink: (url: string) => void;
        showConfirm?: (message: string, callback: (ok: boolean) => void) => void;
        showAlert?: (message: string, callback?: () => void) => void;
        initData?: string;
        initDataUnsafe?: any;
        isExpanded?: boolean;
      };
    };
    TelegramWebviewProxy?: any;
  }
}

/**
 * Detects if the web application is running inside a Telegram WebApp / in-app webview
 */
export function isTelegramWebApp(): boolean {
  if (typeof window === 'undefined') return false;

  const hasTgObject = Boolean(
    window.Telegram?.WebApp?.initData ||
    window.Telegram?.WebApp?.initDataUnsafe?.query_id ||
    window.Telegram?.WebApp?.openLink
  );

  const hasTgProxy = typeof window.TelegramWebviewProxy !== 'undefined';
  const hasTgUserAgent = typeof navigator !== 'undefined' && /Telegram/i.test(navigator.userAgent);

  return hasTgObject || hasTgProxy || hasTgUserAgent;
}

/**
 * Initializes Telegram WebApp settings: expands viewport and signals readiness
 */
export function initTelegramWebApp(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.ready();
      window.Telegram.WebApp.expand();
    }
  } catch (e) {
    console.warn('Failed to init Telegram WebApp:', e);
  }
}

/**
 * Opens a URL in the phone's native external browser (Chrome / Safari)
 * This allows system printing, downloading files, and accessing camera/hardware
 * that might be restricted inside Telegram's embedded webview.
 */
export function openInExternalBrowser(targetUrl?: string): void {
  if (typeof window === 'undefined') return;
  const url = targetUrl || window.location.href;

  try {
    if (window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(url);
      return;
    }
  } catch (e) {
    console.warn('Telegram openLink error, falling back to window.open:', e);
  }

  try {
    window.open(url, '_blank');
  } catch (e) {
    window.location.href = url;
  }
}

/**
 * Opens Telegram share dialog
 */
export function shareViaTelegram(text: string, url?: string): void {
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url || window.location.href)}&text=${encodeURIComponent(text)}`;
  openInExternalBrowser(shareUrl);
}

const LOCAL_TG_SETTINGS_KEY = 'texware_telegram_settings_v2';
const LOCAL_FACTORY_SETTINGS_KEY = 'texware_factory_settings_v1';

function escapeTelegramHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getSalaryProgressStatusLabel(
  progressStatus?: SalaryProgressStatus | string,
  paymentStatus?: string
): string {
  if (progressStatus === 'disbursed' || progressStatus === 'paid' || paymentStatus === 'paid') {
    return 'বেতন প্রদান করা সম্পূর্ণ';
  }
  if (progressStatus === 'ready') {
    return 'বেতন দেওয়ার জন্য প্রস্তুত';
  }
  if (progressStatus === 'calculated') {
    return 'হিসাব সম্পূর্ণ';
  }
  if (progressStatus === 'due' || progressStatus === 'calculating' || paymentStatus === 'due') {
    return 'বাকী';
  }
  if (paymentStatus === 'partial') {
    return 'আংশিক পরিশোধিত';
  }
  if (paymentStatus === 'pending') {
    return 'অপেক্ষমাণ (পেন্ডিং)';
  }
  return 'বাকী';
}

function getPaymentMethodLabelBn(method?: string): string {
  switch (method) {
    case 'bkash':
      return 'বিকাশ (bKash)';
    case 'nagad':
      return 'নগদ (Nagad)';
    case 'rocket':
      return 'রকেট (Rocket)';
    case 'bank':
      return 'ব্যাংক (Bank)';
    case 'cash':
    default:
      return 'ক্যাশ (নগদ)';
  }
}

function getCachedTelegramSettings(): TelegramSettings {
  try {
    if (typeof localStorage === 'undefined') return { botToken: '', chatId: '' };
    const raw = localStorage.getItem(LOCAL_TG_SETTINGS_KEY);
    return raw ? JSON.parse(raw) : { botToken: '', chatId: '' };
  } catch {
    return { botToken: '', chatId: '' };
  }
}

function getCachedFactoryName(): string {
  try {
    if (typeof localStorage === 'undefined') return 'টেক্স ওয়ার অ্যাপারেলস';
    const raw = localStorage.getItem(LOCAL_FACTORY_SETTINGS_KEY);
    if (!raw) return 'টেক্স ওয়ার অ্যাপারেলস';
    const parsed = JSON.parse(raw);
    return parsed?.name || 'টেক্স ওয়ার অ্যাপারেলস';
  } catch {
    return 'টেক্স ওয়ার অ্যাপারেলস';
  }
}

// Serialized async queue to pace bulk Telegram notifications safely under rate limits
let telegramSendQueue: Promise<unknown> = Promise.resolve();
let lastSendTimestamp = 0;

function enqueueTelegramSend<T>(task: () => Promise<T>): Promise<T> {
  const run = async () => {
    const now = Date.now();
    const elapsed = now - lastSendTimestamp;
    if (elapsed < 90) {
      await new Promise((resolve) => setTimeout(resolve, 90 - elapsed));
    }
    try {
      return await task();
    } finally {
      lastSendTimestamp = Date.now();
    }
  };
  const next = telegramSendQueue.then(run, run);
  telegramSendQueue = next.catch(() => undefined);
  return next;
}

export async function sendSalaryStatusTelegramNotification(params: {
  record: SalaryDisbursementRecord;
  previousStatus?: SalaryProgressStatus | string;
  settings?: TelegramSettings | null;
  factoryName?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  // শুধুমাত্র নতুন চাকরির আবেদন ও কোটেশন মেসেজ ছাড়া বাকি সব Telegram নোটিফিকেশন বন্ধ রাখা হয়েছে
  void params;
  return { ok: false, skipped: true };
}

export function getInvestmentStatusLabelBn(status?: InvestmentStatus | string): string {
  switch (status) {
    case 'active':
      return 'সক্রিয় অংশীদারিত্ব';
    case 'completed':
      return 'মেয়াদ সমাপ্ত';
    case 'refunded':
      return 'মূলধন ফেরত ও সমাপ্ত';
    case 'cancelled':
      return 'বাতিলকৃত';
    default:
      return 'সক্রিয়';
  }
}

export function getWithdrawalStatusLabelBn(status?: string): string {
  switch (status) {
    case 'approved':
      return 'অনুমোদিত (Approved)';
    case 'completed':
      return 'পরিশোধ সম্পন্ন (Completed)';
    case 'pending':
    default:
      return 'অপেক্ষমাণ (Pending)';
  }
}

function getWithdrawalTypeLabelBn(type?: string): string {
  switch (type) {
    case 'capital_full':
      return 'সম্পূর্ণ মূলধন প্রত্যাহার';
    case 'capital_partial':
      return 'আংশিক মূলধন উত্তোলন';
    case 'profit_monthly':
      return 'মাসিক লভ্যাংশ';
    case 'profit_annual':
      return 'বাৎসরিক মুনাফা';
    default:
      return 'উত্তোলন';
  }
}

function getInvestmentPaymentMethodLabelBn(method?: string): string {
  if (method === 'cheque') return 'চেক (Cheque)';
  return getPaymentMethodLabelBn(method);
}

export type InvestmentTelegramEvent =
  | 'created'
  | 'status_updated'
  | 'deleted'
  | 'blocked'
  | 'unblocked';

export async function sendInvestmentTelegramNotification(params: {
  event: InvestmentTelegramEvent;
  investment: InvestmentRecord;
  previousStatus?: InvestmentStatus | string;
  settings?: TelegramSettings | null;
  factoryName?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const effectiveSettings: TelegramSettings =
      params.settings && (params.settings.botToken || params.settings.chatId)
        ? params.settings
        : fallbackSettings;

    if (effectiveSettings.notifyOnInvestment === false) {
      return { ok: false, skipped: true };
    }

    const botToken = (effectiveSettings.botToken || '').trim();
    const chatId = (effectiveSettings.chatId || '').trim();
    if (!botToken || !chatId) {
      return { ok: false, skipped: true };
    }

    const { event, investment, previousStatus } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();
    const currentStatusLabel =
      event === 'deleted'
        ? 'বাতিল ও অপসারিত (Deleted)'
        : event === 'blocked'
        ? 'সাময়িক ব্লকড (Blocked)'
        : event === 'unblocked'
        ? `সক্রিয় (আনব্লকড) — ${getInvestmentStatusLabelBn(investment.status)}`
        : getInvestmentStatusLabelBn(investment.status);

    const prevStatusLabel = previousStatus
      ? getInvestmentStatusLabelBn(previousStatus)
      : undefined;

    let titleLine = '📢 <b>ইনভেস্টমেন্ট আপডেট নোটিফিকেশন</b>';
    if (event === 'created') {
      titleLine = '🆕 <b>নতুন ইনভেস্টমেন্ট / টাকা জমা ও প্লান ক্রয়</b>';
    } else if (event === 'deleted' || investment.status === 'cancelled') {
      titleLine = '❌ <b>ইনভেস্টমেন্ট বাতিল / অপসারণ</b>';
    } else if (event === 'blocked') {
      titleLine = '⛔ <b>ইনভেস্টর অ্যাকাউন্ট ব্লক</b>';
    } else if (event === 'unblocked') {
      titleLine = '🔓 <b>ইনভেস্টর অ্যাকাউন্ট আনব্লক</b>';
    } else if (investment.status === 'refunded') {
      titleLine = '💸 <b>বিনিয়োগ মূলধন ফেরত ও সমাপ্ত</b>';
    } else if (investment.status === 'completed') {
      titleLine = '🏁 <b>বিনিয়োগ মেয়াদ সমাপ্ত</b>';
    } else if (event === 'status_updated') {
      titleLine = '🔄 <b>ইনভেস্টমেন্ট স্ট্যাটাস আপডেট</b>';
    }

    const statusIcon =
      event === 'deleted' || investment.status === 'cancelled'
        ? '❌'
        : event === 'blocked'
        ? '⛔'
        : investment.status === 'refunded'
        ? '💸'
        : investment.status === 'completed'
        ? '🏁'
        : '✅';

    const durationDisplay = investment.durationDays
      ? `${toBengaliNumber(investment.durationDays)} দিন (${toBengaliNumber(investment.profitRatePercent || 0)}% মুনাফা)`
      : `${toBengaliNumber(investment.durationMonths || 1)} মাস`;

    const lines: string[] = [
      titleLine,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      ``,
      `👤 <b>বিনিয়োগকারী:</b> ${escapeTelegramHtml(investment.investorName || 'অজানা')}`,
      `📄 <b>চুক্তি নং:</b> <code>${escapeTelegramHtml(investment.agreementNo || investment.id)}</code>`,
      `📞 <b>মোবাইল:</b> ${escapeTelegramHtml(investment.investorMobile || '-')}`,
      `💰 <b>জমার পরিমাণ:</b> ৳${escapeTelegramHtml(formatMoney(investment.amount || 0))}`,
      `📦 <b>নির্বাচিত প্লান ও মুনাফা:</b> ${escapeTelegramHtml(durationDisplay)}`,
      `💳 <b>মাধ্যম:</b> ${escapeTelegramHtml(getInvestmentPaymentMethodLabelBn(investment.paymentMethod))}`,
    ];

    if (investment.bankName && investment.bankName.trim()) {
      lines.push(`🏦 <b>ব্যাংক:</b> ${escapeTelegramHtml(investment.bankName.trim())}`);
    }
    if (investment.chequeOrTxnNo && investment.chequeOrTxnNo.trim()) {
      lines.push(`🔖 <b>ট্রানজেকশন / চেক নং:</b> <code>${escapeTelegramHtml(investment.chequeOrTxnNo.trim())}</code>`);
    }

    if (prevStatusLabel && event === 'status_updated' && prevStatusLabel !== currentStatusLabel) {
      lines.push(`🔄 <b>পূর্ববর্তী স্ট্যাটাস:</b> ${escapeTelegramHtml(prevStatusLabel)}`);
    }

    lines.push(`${statusIcon} <b>বর্তমান স্ট্যাটাস:</b> <b>${escapeTelegramHtml(currentStatusLabel)}</b>`);

    if (event === 'blocked' && investment.blockReason) {
      lines.push(`📝 <b>ব্লকের কারণ:</b> ${escapeTelegramHtml(investment.blockReason)}`);
    } else if (investment.refundAmount && investment.status === 'refunded') {
      lines.push(`💵 <b>ফেরতকৃত অর্থ:</b> ৳${escapeTelegramHtml(formatMoney(investment.refundAmount))}`);
    }

    if (investment.notes && investment.notes.trim()) {
      lines.push(`📝 <b>নোট:</b> ${escapeTelegramHtml(investment.notes.trim())}`);
    }

    lines.push(`🕒 <b>সময়:</b> ${escapeTelegramHtml(new Date().toLocaleString('bn-BD'))}`);

    const text = lines.join('\n');
    const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;

    return await enqueueTelegramSend(async () => {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        });
        const data = await res.json();
        if (!data.ok) {
          console.warn('Telegram investment notification error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram investment notification network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

export async function sendInvestmentWithdrawalTelegramNotification(params: {
  event: 'created' | 'status_updated' | 'deleted';
  withdrawal: InvestmentWithdrawalRecord;
  previousStatus?: string;
  settings?: TelegramSettings | null;
  factoryName?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const effectiveSettings: TelegramSettings =
      params.settings && (params.settings.botToken || params.settings.chatId)
        ? params.settings
        : fallbackSettings;

    if (effectiveSettings.notifyOnInvestment === false) {
      return { ok: false, skipped: true };
    }

    const botToken = (effectiveSettings.botToken || '').trim();
    const chatId = (effectiveSettings.chatId || '').trim();
    if (!botToken || !chatId) {
      return { ok: false, skipped: true };
    }

    const { event, withdrawal, previousStatus } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();
    const currentStatusLabel =
      event === 'deleted'
        ? 'বাতিল / মুছে ফেলা হয়েছে'
        : getWithdrawalStatusLabelBn(withdrawal.status);
    const prevStatusLabel = previousStatus
      ? getWithdrawalStatusLabelBn(previousStatus)
      : undefined;

    const titleLine =
      event === 'created'
        ? '📤 <b>নতুন ইনভেস্টমেন্ট টাকা উত্তোলন আবেদন</b>'
        : event === 'deleted'
        ? '❌ <b>উত্তোলন রিকোয়েস্ট বাতিল / মুছে ফেলা</b>'
        : '🔄 <b>বিনিয়োগ উত্তোলন স্ট্যাটাস আপডেট</b>';

    const statusIcon =
      event === 'deleted'
        ? '❌'
        : withdrawal.status === 'completed'
        ? '✅'
        : withdrawal.status === 'approved'
        ? '👍'
        : '⏳';

    const lines: string[] = [
      titleLine,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      ``,
      `👤 <b>বিনিয়োগকারী:</b> ${escapeTelegramHtml(withdrawal.investorName || 'অজানা')}`,
      `📄 <b>চুক্তি নং:</b> <code>${escapeTelegramHtml(withdrawal.agreementNo || '-')}</code>${withdrawal.voucherNo ? ` | <b>ভাউচার:</b> <code>${escapeTelegramHtml(withdrawal.voucherNo)}</code>` : ''}`,
      `📞 <b>মোবাইল:</b> ${escapeTelegramHtml(withdrawal.investorMobile || '-')}`,
      `🏷️ <b>ধরন:</b> ${escapeTelegramHtml(getWithdrawalTypeLabelBn(withdrawal.withdrawalType))}`,
      `💸 <b>উত্তোলনের পরিমাণ:</b> ৳${escapeTelegramHtml(formatMoney(withdrawal.amount || 0))}`,
      `💳 <b>মাধ্যম:</b> ${escapeTelegramHtml(getInvestmentPaymentMethodLabelBn(withdrawal.paymentMethod))}`,
    ];

    if (prevStatusLabel && event === 'status_updated' && prevStatusLabel !== currentStatusLabel) {
      lines.push(`🔄 <b>পূর্ববর্তী স্ট্যাটাস:</b> ${escapeTelegramHtml(prevStatusLabel)}`);
    }

    lines.push(`${statusIcon} <b>বর্তমান স্ট্যাটাস:</b> <b>${escapeTelegramHtml(currentStatusLabel)}</b>`);

    if (withdrawal.reasonOrNote && withdrawal.reasonOrNote.trim()) {
      lines.push(`📝 <b>বিবরণ:</b> ${escapeTelegramHtml(withdrawal.reasonOrNote.trim())}`);
    }

    lines.push(`🕒 <b>সময়:</b> ${escapeTelegramHtml(new Date().toLocaleString('bn-BD'))}`);

    const text = lines.join('\n');
    const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;

    return await enqueueTelegramSend(async () => {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        });
        const data = await res.json();
        if (!data.ok) {
          console.warn('Telegram withdrawal notification error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram withdrawal notification network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

export type WorkerLoginTelegramEvent = 'first_bind' | 'login_verified' | 'blocked_ip_mismatch' | 'logout';

export async function sendWorkerLoginTelegramNotification(params: {
  employee: Employee;
  ip: string;
  device?: string;
  event: WorkerLoginTelegramEvent;
  settings?: TelegramSettings | null;
  factoryName?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  // শুধুমাত্র নতুন চাকরির আবেদন ও কোটেশন মেসেজ ছাড়া বাকি সব Telegram নোটিফিকেশন বন্ধ রাখা হয়েছে
  void params;
  return { ok: false, skipped: true };
}

export async function sendJobApplicationTelegramNotification(params: {
  application: JobApplication;
  settings?: TelegramSettings | null;
  factoryName?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const effectiveSettings: TelegramSettings =
      params.settings && (params.settings.botToken || params.settings.chatId)
        ? params.settings
        : fallbackSettings;

    if (effectiveSettings.notifyOnJobApplication === false) {
      return { ok: false, skipped: true };
    }

    const botToken = (effectiveSettings.botToken || '').trim();
    const chatId = (effectiveSettings.chatId || '').trim();
    if (!botToken || !chatId) {
      return { ok: false, skipped: true };
    }

    const { application } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();

    const lines: string[] = [
      `📝 <b>নতুন অনলাইন চাকরির আবেদন (Job Application)</b>`,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      ``,
      `🔖 <b>আবেদন নং:</b> <code>${escapeTelegramHtml(application.applicationNo || application.id)}</code>`,
      `👤 <b>আবেদনকারীর নাম:</b> ${escapeTelegramHtml(application.name || 'অজানা')}`,
      `👨‍👩‍👦 <b>পিতা/মাতা:</b> ${escapeTelegramHtml(application.fatherName || '-')} / ${escapeTelegramHtml(application.motherName || '-')}`,
      `💼 <b>আবেদনকৃত পদ:</b> <b>${escapeTelegramHtml(application.appliedDesignation || '-')}</b>`,
    ];

    if (application.department && application.department.trim()) {
      lines.push(`🏢 <b>সেকশন:</b> ${escapeTelegramHtml(application.department.trim())}`);
    }

    lines.push(
      `📞 <b>মোবাইল:</b> <code>${escapeTelegramHtml(application.mobile || '-')}</code>${application.altMobile ? ` (বিকল্প: ${escapeTelegramHtml(application.altMobile)})` : ''}`,
      `🪪 <b>NID নম্বর:</b> ${escapeTelegramHtml(application.nid?.trim() || 'প্রদান করা হয়নি')}`,
      `🎂 <b>জন্ম তারিখ ও বয়স:</b> ${escapeTelegramHtml(application.birthDate || '-')}${application.age ? ` (${escapeTelegramHtml(toBengaliNumber(application.age))} বছর)` : ''}`,
      `📍 <b>বর্তমান ঠিকানা:</b> ${escapeTelegramHtml(application.presentAddress || '-')}`,
      `👪 <b>অভিভাবক:</b> ${escapeTelegramHtml(application.guardianName || '-')} (${escapeTelegramHtml(application.guardianRelation || '-')}) • ${escapeTelegramHtml(application.guardianMobile || '-')}`
    );

    if (application.experience && application.experience.trim()) {
      lines.push(`🛠️ <b>অভিজ্ঞতা:</b> ${escapeTelegramHtml(application.experience.trim())}`);
    }

    lines.push(
      `📎 <b>ছবি ও স্বাক্ষর:</b> ছবি (${application.photoUrl ? '✓ আছে' : 'নেই'}) | স্বাক্ষর (${application.signatureUrl ? '✓ আছে' : 'নেই'})`,
      `⏳ <b>অবস্থা:</b> অপেক্ষমাণ (অ্যাডমিন যাচাইয়ের জন্য)`,
      `🕒 <b>আবেদনের সময়:</b> ${escapeTelegramHtml(new Date().toLocaleString('bn-BD'))}`
    );

    const text = lines.join('\n');
    const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;

    return await enqueueTelegramSend(async () => {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        });
        const data = await res.json();
        if (!data.ok) {
          console.warn('Telegram job application notification error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram job application notification network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

export async function sendWebsiteInquiryTelegramNotification(params: {
  inquiry: WebsiteInquiry;
  settings?: TelegramSettings | null;
  factoryName?: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const effectiveSettings: TelegramSettings =
      params.settings && (params.settings.botToken || params.settings.chatId)
        ? params.settings
        : fallbackSettings;

    if (effectiveSettings.notifyOnQuotation === false) {
      return { ok: false, skipped: true };
    }

    const botToken = (effectiveSettings.botToken || '').trim();
    const chatId = (effectiveSettings.chatId || '').trim();
    if (!botToken || !chatId) {
      return { ok: false, skipped: true };
    }

    const { inquiry } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();

    const lines: string[] = [
      `📩 <b>নতুন কোটেশন / সরাসরি বার্তা (Quotation Message)</b>`,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      ``,
      `👤 <b>প্রেরকের নাম:</b> ${escapeTelegramHtml(inquiry.name || 'অজানা')}`,
    ];

    if (inquiry.company && inquiry.company.trim()) {
      lines.push(`🏢 <b>প্রতিষ্ঠানের নাম:</b> ${escapeTelegramHtml(inquiry.company.trim())}`);
    }

    lines.push(
      `📞 <b>মোবাইল:</b> <code>${escapeTelegramHtml(inquiry.phone || '-')}</code>`
    );

    if (inquiry.email && inquiry.email.trim()) {
      lines.push(`✉️ <b>ইমেইল:</b> ${escapeTelegramHtml(inquiry.email.trim())}`);
    }

    lines.push(
      `📌 <b>বিষয়:</b> <b>${escapeTelegramHtml(inquiry.subject || 'সাধারণ ব্যবসায়িক অনুসন্ধান')}</b>`,
      ``,
      `💬 <b>বিস্তারিত বার্তা:</b>`,
      `${escapeTelegramHtml(inquiry.message || '-')}`,
      ``,
      `🕒 <b>সময়:</b> ${escapeTelegramHtml(new Date().toLocaleString('bn-BD'))}`
    );

    const text = lines.join('\n');
    const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;

    return await enqueueTelegramSend(async () => {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        });
        const data = await res.json();
        if (!data.ok) {
          console.warn('Telegram quotation notification error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram quotation notification network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

export interface WorkerDetailedPayrollSummary {
  basicSalary: number;
  dailyRate: number;
  otRate: number;
  totalOfficeDays: number;
  isAllPeriod?: boolean;
  isMidMonthJoiner?: boolean;
  joinPolicy?: { joinDay?: number };
  presentDays: number;
  absentDays: number;
  lateDays: number;
  totalPenaltyDays: number;
  absentPenaltyDays?: number;
  latePenaltyDays?: number;
  effectivePresentDays: number;
  presentSalary: number;
  attendanceCutAmount: number;
  regularOtHours: number;
  regularOtDays: number;
  regularOtPay: number;
  fridayOtHours: number;
  fridayOtDays: number;
  fridayOtPay: number;
  totalOtHours: number;
  otPay: number;
  bonus: number;
  advance: number;
  otherDeduction: number;
  netPayable: number;
  hasFinalizedRecord?: boolean;
}

export async function sendWorkerDetailedSalaryTelegram(params: {
  employee: Employee;
  periodLabel: string;
  factoryName?: string;
  statusLabel: string;
  statusDate?: string;
  note?: string;
  leaveCount?: number;
  halfDayCount?: number;
  payrollSummary: WorkerDetailedPayrollSummary;
  settings?: TelegramSettings | null;
}): Promise<{ ok: boolean; missingConfig?: boolean; error?: string }> {
  // শুধুমাত্র নতুন চাকরির আবেদন ও কোটেশন মেসেজ ছাড়া বাকি সব Telegram নোটিফিকেশন বন্ধ রাখা হয়েছে
  void params;
  return { ok: false, error: 'অন্যান্য টেলিগ্রাম নোটিফিকেশন বন্ধ রাখা হয়েছে' };
}
