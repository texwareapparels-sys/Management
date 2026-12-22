import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Inbox,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Trash2,
} from 'lucide-react';
import { WebsiteInquiry } from '../types';
import {
  deleteWebsiteInquiry,
  subscribeWebsiteInquiries,
  updateWebsiteInquiryStatus,
} from '../lib/firebase';
import { formatDateBn, toBengaliNumber } from '../lib/utils';

type StatusFilter = 'all' | 'new' | 'read' | 'replied';

interface QuotationMessagesAdminTabProps {
  showToast: (msg: string) => void;
}

function formatMessageTime(ts?: number): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const datePart = formatDateBn(d.toISOString().slice(0, 10));
    const hours24 = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const period = hours24 >= 12 ? 'PM' : 'AM';
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    return `${toBengaliNumber(datePart)}, ${toBengaliNumber(hours12)}:${toBengaliNumber(minutes)} ${period}`;
  } catch {
    return '';
  }
}

export const QuotationMessagesAdminTab: React.FC<QuotationMessagesAdminTabProps> = ({
  showToast,
}) => {
  const [inquiries, setInquiries] = useState<WebsiteInquiry[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeWebsiteInquiries((list) => {
      setInquiries(list);
    });
    return () => unsub();
  }, []);

  const counts = useMemo(() => {
    return {
      all: inquiries.length,
      new: inquiries.filter((i) => i.status === 'new').length,
      read: inquiries.filter((i) => i.status === 'read').length,
      replied: inquiries.filter((i) => i.status === 'replied').length,
    };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.company || '').toLowerCase().includes(q) ||
        (item.phone || '').toLowerCase().includes(q) ||
        (item.email || '').toLowerCase().includes(q) ||
        (item.subject || '').toLowerCase().includes(q) ||
        (item.message || '').toLowerCase().includes(q)
      );
    });
  }, [inquiries, statusFilter, searchQuery]);

  const handleStatusChange = async (id: string, nextStatus: WebsiteInquiry['status']) => {
    await updateWebsiteInquiryStatus(id, nextStatus);
    showToast(
      nextStatus === 'replied'
        ? '✓ বার্তাটি উত্তর সম্পন্ন হিসেবে চিহ্নিত হয়েছে'
        : '✓ বার্তাটি পঠিত হিসেবে চিহ্নিত হয়েছে'
    );
  };

  const handleDelete = async (id: string) => {
    await deleteWebsiteInquiry(id);
    setDeleteId(null);
    showToast('বার্তা মুছে ফেলা হয়েছে');
  };

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: 'সব মেসেজ', count: counts.all },
    { id: 'new', label: 'নতুন', count: counts.new },
    { id: 'read', label: 'পঠিত', count: counts.read },
    { id: 'replied', label: 'উত্তর সম্পন্ন', count: counts.replied },
  ];

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#08142E] text-white flex items-center justify-center shrink-0">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#08142E] leading-tight">
              কোটেশন মেসেজ
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              ওয়েবসাইটের “সরাসরি বার্তা বা কোটেশন পাঠান” ফর্ম থেকে আসা সকল বার্তা ও কোটেশন অনুরোধ এখানে সরাসরি দেখা যায়।
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center shrink-0">
          <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
            <div className="text-[10.5px] font-semibold text-slate-500">মোট</div>
            <div className="text-base font-extrabold font-mono text-[#08142E] tabular-nums">
              {toBengaliNumber(counts.all)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-center">
            <div className="text-[10.5px] font-semibold text-blue-700">নতুন</div>
            <div className="text-base font-extrabold font-mono text-blue-800 tabular-nums">
              {toBengaliNumber(counts.new)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
            <div className="text-[10.5px] font-semibold text-emerald-700">উত্তর সম্পন্ন</div>
            <div className="text-base font-extrabold font-mono text-emerald-800 tabular-nums">
              {toBengaliNumber(counts.replied)}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#08142E] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {toBengaliNumber(tab.count)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নাম, মোবাইল, প্রতিষ্ঠান বা বার্তা খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none text-xs text-slate-900"
          />
        </div>
      </div>

      {/* Messages List */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        {filteredInquiries.length === 0 ? (
          <div className="py-12 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
            <Inbox className="w-9 h-9 text-slate-400 mx-auto" />
            <div className="text-sm font-bold text-slate-700">
              {inquiries.length === 0
                ? 'এখনো কোনো কোটেশন বা বার্তা জমা হয়নি।'
                : 'এই ফিল্টারে কোনো মেসেজ পাওয়া যায়নি।'}
            </div>
            <p className="text-xs text-slate-500">
              ওয়েবসাইট থেকে কেউ সরাসরি বার্তা বা কোটেশন পাঠালে সাথে সাথে এখানে দেখা যাবে।
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInquiries.map((item) => {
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
              const cleanDigits = (item.phone || '').replace(/[^\d]/g, '');
              const whatsappDigits = cleanDigits.startsWith('0')
                ? `88${cleanDigits}`
                : cleanDigits;

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border space-y-3 transition ${
                    item.status === 'new'
                      ? 'border-blue-200 bg-blue-50/30'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-extrabold text-[#08142E] break-words">
                        {item.name}
                        {item.company ? (
                          <span className="font-semibold text-slate-600"> — {item.company}</span>
                        ) : null}
                      </div>
                      <div className="text-[11.5px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-700">
                          বিষয়: {item.subject || 'সাধারণ ব্যবসায়িক অনুসন্ধান'}
                        </span>
                        {item.createdAt ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatMessageTime(item.createdAt)}</span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded border text-[11px] font-bold shrink-0 ${statusClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <p className="text-[13px] text-slate-800 bg-white border border-slate-200 rounded-lg p-3.5 leading-relaxed whitespace-pre-wrap break-words">
                    {item.message}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {item.phone && (
                        <a
                          href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                          className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{item.phone}</span>
                        </a>
                      )}
                      {whatsappDigits.length >= 10 && (
                        <a
                          href={`https://wa.me/${whatsappDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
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
                          onClick={() => handleStatusChange(item.id, 'read')}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer transition"
                        >
                          পঠিত করুন
                        </button>
                      )}
                      {item.status !== 'replied' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, 'replied')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>উত্তর সম্পন্ন</span>
                        </button>
                      )}
                      {deleteId === item.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                          >
                            নিশ্চিত মুছুন
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-600 cursor-pointer"
                          >
                            বাতিল
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteId(item.id)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-rose-700 hover:bg-rose-100 text-xs font-semibold cursor-pointer transition"
                          aria-label="বার্তা মুছুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>মুছুন</span>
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
    </div>
  );
};
