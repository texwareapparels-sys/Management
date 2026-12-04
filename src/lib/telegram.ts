import {
  Employee,
  InvestmentRecord,
  InvestmentStatus,
  InvestmentWithdrawalRecord,
  JobApplication,
  SalaryDisbursementRecord,
  SalaryProgressStatus,
  TelegramSettings,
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
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const effectiveSettings: TelegramSettings =
      params.settings && (params.settings.botToken || params.settings.chatId)
        ? params.settings
        : fallbackSettings;

    if (effectiveSettings.notifyOnSalary === false) {
      return { ok: false, skipped: true };
    }

    const botToken = (effectiveSettings.botToken || '').trim();
    const chatId = (effectiveSettings.chatId || '').trim();
    if (!botToken || !chatId) {
      return { ok: false, skipped: true };
    }

    const { record, previousStatus } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();
    const currentStatusLabel = getSalaryProgressStatusLabel(record.progressStatus, record.paymentStatus);
    const prevStatusLabel = previousStatus
      ? getSalaryProgressStatusLabel(previousStatus)
      : undefined;

    const netPayable = Number(record.netPayable || record.salary || 0);
    const paidAmount =
      record.paymentStatus === 'paid' || record.progressStatus === 'disbursed'
        ? netPayable
        : Number(record.paidAmount || 0);
    const dueAmount =
      record.paymentStatus === 'paid' || record.progressStatus === 'disbursed'
        ? 0
        : Math.max(0, netPayable - paidAmount);

    const statusIcon =
      record.progressStatus === 'disbursed' || record.paymentStatus === 'paid'
        ? '✅'
        : record.progressStatus === 'ready'
        ? '⏳'
        : record.progressStatus === 'calculated'
        ? '📋'
        : '⌛';

    const lines: string[] = [
      `📢 <b>শ্রমিক বেতন স্ট্যাটাস আপডেট</b>`,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      ``,
      `👤 <b>শ্রমিকের নাম:</b> ${escapeTelegramHtml(record.employeeName || 'অজানা')}`,
      `🆔 <b>আইডি:</b> <code>${escapeTelegramHtml(record.workerId || record.employeeId || '-')}</code>${record.designation ? ` | <b>পদবি:</b> ${escapeTelegramHtml(record.designation)}` : ''}`,
      `📅 <b>বেতনের মাস:</b> ${escapeTelegramHtml(record.month)} ${escapeTelegramHtml(toBengaliNumber(record.year))}`,
    ];

    if (prevStatusLabel && prevStatusLabel !== currentStatusLabel) {
      lines.push(`🔄 <b>পূর্ববর্তী স্ট্যাটাস:</b> ${escapeTelegramHtml(prevStatusLabel)}`);
    }

    lines.push(
      `${statusIcon} <b>বর্তমান স্ট্যাটাস:</b> <b>${escapeTelegramHtml(currentStatusLabel)}</b>`,
      `💵 <b>নিট বেতন:</b> ৳${escapeTelegramHtml(formatMoney(netPayable))}`,
      `💰 <b>পরিশোধিত:</b> ৳${escapeTelegramHtml(formatMoney(paidAmount))} | <b>বকেয়া:</b> ৳${escapeTelegramHtml(formatMoney(dueAmount))}`,
      `💳 <b>মাধ্যম:</b> ${escapeTelegramHtml(getPaymentMethodLabelBn(record.paymentMethod))}`
    );

    if (record.note && record.note.trim()) {
      lines.push(`📝 <b>নোট:</b> ${escapeTelegramHtml(record.note.trim())}`);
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
          console.warn('Telegram salary notification error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram salary notification network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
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
      titleLine = '🆕 <b>নতুন ইনভেস্টমেন্ট / বিনিয়োগ নিবন্ধন</b>';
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
      `💰 <b>বিনিয়োগের পরিমাণ:</b> ৳${escapeTelegramHtml(formatMoney(investment.amount || 0))}`,
      `⏳ <b>মেয়াদ ও মুনাফা:</b> ${escapeTelegramHtml(durationDisplay)}`,
      `💳 <b>মাধ্যম:</b> ${escapeTelegramHtml(getInvestmentPaymentMethodLabelBn(investment.paymentMethod))}`,
    ];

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
        ? '📤 <b>নতুন বিনিয়োগ উত্তোলন আবেদন</b>'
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
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const effectiveSettings: TelegramSettings =
      params.settings && (params.settings.botToken || params.settings.chatId)
        ? params.settings
        : fallbackSettings;

    const botToken = (effectiveSettings.botToken || '').trim();
    const chatId = (effectiveSettings.chatId || '').trim();
    if (!botToken || !chatId) {
      return { ok: false, skipped: true };
    }

    const { employee, ip, device, event } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();

    const titleLine =
      event === 'blocked_ip_mismatch'
        ? '🚨 <b>শ্রমিক পোর্টালে অন্য IP/ফোন থেকে লগইন চেষ্টা (ব্লক)</b>'
        : event === 'logout'
        ? '🚪 <b>শ্রমিক ওয়ার্কার অ্যাপ লগআউট নোটিফিকেশন</b>'
        : event === 'first_bind'
        ? '🔐 <b>শ্রমিক ওয়ার্কার অ্যাপ লগইন ও ফোনের IP সেট</b>'
        : '🟢 <b>শ্রমিক ওয়ার্কার অ্যাপ লগইন নোটিফিকেশন</b>';

    const actionBadge =
      event === 'logout'
        ? '🚪 লগআউট (Logout)'
        : event === 'blocked_ip_mismatch'
        ? '⛔ অননুমোদিত লগইন চেষ্টা'
        : '🔑 লগইন (Login)';

    const statusLine =
      event === 'blocked_ip_mismatch'
        ? `⛔ <b>অবস্থা:</b> অন্য IP থেকে লগইন ব্লক করা হয়েছে`
        : event === 'logout'
        ? `👋 <b>অবস্থা:</b> শ্রমিক ওয়ার্কার অ্যাপ থেকে সফলভাবে লগআউট করেছেন`
        : event === 'first_bind'
        ? `🔒 <b>অবস্থা:</b> সফল লগইন (এই ফোনের IP স্থায়ীভাবে সেট/লক করা হয়েছে)`
        : `✅ <b>অবস্থা:</b> অনুমোদিত IP যাচাই করে সফল লগইন`;

    const lines: string[] = [
      titleLine,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      `📌 <b>কার্যক্রম:</b> <b>${escapeTelegramHtml(actionBadge)}</b>`,
      ``,
      `👷 <b>শ্রমিকের নাম:</b> ${escapeTelegramHtml(employee.name || 'অজানা')}`,
      `🆔 <b>আইডি:</b> <code>${escapeTelegramHtml(employee.workerId || employee.id || '-')}</code>${employee.designation ? ` | <b>পদবি:</b> ${escapeTelegramHtml(employee.designation)}` : ''}`,
    ];

    if (employee.department && employee.department.trim()) {
      lines.push(`🏢 <b>সেকশন/বিভাগ:</b> ${escapeTelegramHtml(employee.department.trim())}`);
    }

    lines.push(
      `📞 <b>মোবাইল:</b> ${escapeTelegramHtml(employee.mobile || '-')}`,
      `🌐 <b>বর্তমান ফোনের IP:</b> <code>${escapeTelegramHtml(ip || 'অজানা')}</code>`
    );

    if (event === 'blocked_ip_mismatch' && employee.lockedLoginIp) {
      lines.push(`🔒 <b>অনুমোদিত লক করা IP:</b> <code>${escapeTelegramHtml(employee.lockedLoginIp)}</code>`);
    } else if (employee.lockedLoginIp || ip) {
      lines.push(`🔒 <b>সেটকৃত/অনুমোদিত IP:</b> <code>${escapeTelegramHtml(employee.lockedLoginIp || ip)}</code>`);
    }

    if (device && device.trim()) {
      lines.push(`📱 <b>ডিভাইস:</b> ${escapeTelegramHtml(device.trim())}`);
    }

    if (event === 'logout' && employee.lastLoginAt) {
      lines.push(
        `🕐 <b>পূর্বের লগইন সময়:</b> ${escapeTelegramHtml(new Date(employee.lastLoginAt).toLocaleString('bn-BD'))}`
      );
    }

    lines.push(
      statusLine,
      `🕒 <b>${event === 'logout' ? 'লগআউটের সময়' : 'সময়'}:</b> ${escapeTelegramHtml(new Date().toLocaleString('bn-BD'))}`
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
          console.warn('Telegram worker login notification error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram worker login notification network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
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
  try {
    const fallbackSettings = getCachedTelegramSettings();
    const botToken = (params.settings?.botToken || fallbackSettings.botToken || '').trim();
    const chatId = (params.settings?.chatId || fallbackSettings.chatId || '').trim();

    if (!botToken || !chatId) {
      return {
        ok: false,
        missingConfig: true,
        error: 'Telegram Bot Token বা Chat ID সেট করা নেই',
      };
    }

    const { employee, periodLabel, statusLabel, statusDate, note, payrollSummary } = params;
    const factoryName = (params.factoryName || '').trim() || getCachedFactoryName();
    const leaveCount = Number(params.leaveCount || 0);
    const halfDayCount = Number(params.halfDayCount || 0);

    const calcTypeLabel = payrollSummary.hasFinalizedRecord
      ? 'চূড়ান্তকৃত হিসাব (Finalized)'
      : 'লাইভ হিসাব (Live)';

    const extraLeaveParts: string[] = [];
    if (leaveCount > 0) extraLeaveParts.push(`ছুটি: <b>${toBengaliNumber(leaveCount)}</b> দিন`);
    if (halfDayCount > 0) extraLeaveParts.push(`হাফ-ডে: <b>${toBengaliNumber(halfDayCount)}</b> দিন`);
    const extraLeaveLine = extraLeaveParts.length > 0 ? ` | ${extraLeaveParts.join(' | ')}` : '';

    const lines: string[] = [
      `🧾 <b>শ্রমিকের বিস্তারিত বেতন ও ওভারটাইম হিসাব</b>`,
      `🏭 <b>প্রতিষ্ঠান:</b> ${escapeTelegramHtml(factoryName)}`,
      `📅 <b>সময়কাল:</b> ${escapeTelegramHtml(periodLabel)}`,
      `📌 <b>অবস্থা:</b> <b>${escapeTelegramHtml(statusLabel)}</b> (${escapeTelegramHtml(calcTypeLabel)})`,
      ``,
      `👤 <b>শ্রমিকের নাম:</b> <b>${escapeTelegramHtml(employee.name || 'অজানা')}</b>`,
      `🆔 <b>আইডি নং:</b> <code>${escapeTelegramHtml(employee.workerId || employee.id)}</code>`,
      `💼 <b>পদবি ও সেকশন:</b> ${escapeTelegramHtml(employee.designation || '-')} (${escapeTelegramHtml(employee.department || '-')})`,
    ];

    if (employee.mobile && employee.mobile.trim()) {
      lines.push(`📞 <b>মোবাইল:</b> <code>${escapeTelegramHtml(employee.mobile.trim())}</code>`);
    }

    lines.push(
      ``,
      `<b>📊 হাজিরা ও কর্তন বিবরণ:</b>`,
      `• মোট অফিস দিন: <b>${toBengaliNumber(payrollSummary.totalOfficeDays)}</b> দিন`,
      `• উপস্থিত: <b>${toBengaliNumber(payrollSummary.presentDays)}</b> দিন | অনুপস্থিত: <b>${toBengaliNumber(payrollSummary.absentDays)}</b> দিন`,
      `• লেট (Late): <b>${toBengaliNumber(payrollSummary.lateDays)}</b> দিন${extraLeaveLine}`,
      `• ৩:১ কর্তন দিন: <b>${toBengaliNumber(payrollSummary.totalPenaltyDays)}</b> দিন | কার্যকর প্রদেয় দিন: <b>${toBengaliNumber(payrollSummary.effectivePresentDays)}</b> দিন`
    );

    if (payrollSummary.isMidMonthJoiner && payrollSummary.joinPolicy?.joinDay) {
      lines.push(
        `• <i>নতুন যোগদান নীতি (${toBengaliNumber(payrollSummary.joinPolicy.joinDay)} তারিখে যোগদান — অনুপস্থিত/লেট/বোনাস প্রযোজ্য নয়)</i>`
      );
    }

    lines.push(
      ``,
      `<b>⏱️ ওভারটাইম (OT) ধরন অনুযায়ী হিসাব:</b>`,
      `• সাধারণ কর্মদিবস ওটি: <b>${toBengaliNumber(payrollSummary.regularOtHours)} ঘ.</b> (${toBengaliNumber(payrollSummary.regularOtDays)} দিন) × ৳${toBengaliNumber(payrollSummary.otRate)} = <b>৳ ${formatMoney(payrollSummary.regularOtPay)}</b>`,
      `• শুক্রবার / ছুটি ওটি: <b>${toBengaliNumber(payrollSummary.fridayOtHours)} ঘ.</b> (${toBengaliNumber(payrollSummary.fridayOtDays)} দিন) × ৳${toBengaliNumber(payrollSummary.otRate)} = <b>৳ ${formatMoney(payrollSummary.fridayOtPay)}</b>`,
      `• মোট ওভারটাইম: <b>${toBengaliNumber(payrollSummary.totalOtHours)} ঘণ্টা</b> = <b>৳ ${formatMoney(payrollSummary.otPay)}</b>`,
      ``,
      `<b>💰 বেতন হিসাব ও নিট প্রদেয় বিবরণী:</b>`,
      `• মাসিক মূল বেতন: <b>৳ ${formatMoney(payrollSummary.basicSalary)}</b> (দৈনিক হার: ৳ ${toBengaliNumber(payrollSummary.dailyRate)})`,
      `• অর্জিত হাজিরা বেতন (${toBengaliNumber(payrollSummary.effectivePresentDays)} দিন): <b>৳ ${formatMoney(payrollSummary.presentSalary)}</b>`
    );

    if (payrollSummary.attendanceCutAmount > 0) {
      lines.push(`• অনুপস্থিতি/লেট কর্তন (-): <b>৳ ${formatMoney(payrollSummary.attendanceCutAmount)}</b>`);
    }

    lines.push(
      `• মোট ওভারটাইম আয় (+): <b>৳ ${formatMoney(payrollSummary.otPay)}</b>`,
      `• হাজিরা বোনাস (+): <b>৳ ${formatMoney(payrollSummary.bonus)}</b>`
    );

    if (payrollSummary.advance > 0) {
      lines.push(`• অগ্রিম কর্তন (-): <b>৳ ${formatMoney(payrollSummary.advance)}</b>`);
    }
    if (payrollSummary.otherDeduction > 0) {
      lines.push(`• অন্যান্য কর্তন (-): <b>৳ ${formatMoney(payrollSummary.otherDeduction)}</b>`);
    }

    lines.push(
      `━━━━━━━━━━━━━━━━━━`,
      `💵 <b>সর্বমোট নিট প্রদেয় বেতন: ৳ ${formatMoney(payrollSummary.netPayable)}</b>`
    );

    if (statusDate) {
      lines.push(`📆 <b>স্ট্যাটাস তারিখ:</b> ${escapeTelegramHtml(statusDate)}`);
    }
    if (note && note.trim()) {
      lines.push(`📝 <b>মন্তব্য:</b> ${escapeTelegramHtml(note.trim())}`);
    }
    lines.push(`🕒 <b>প্রেরণের সময়:</b> ${escapeTelegramHtml(new Date().toLocaleString('bn-BD'))}`);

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
          console.warn('Telegram detailed salary send error:', data.description);
          return { ok: false, error: data.description || 'Telegram API error' };
        }
        return { ok: true };
      } catch (err: any) {
        console.warn('Telegram detailed salary network error:', err);
        return { ok: false, error: err?.message || 'Network error' };
      }
    });
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}
