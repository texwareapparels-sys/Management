import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  AttendanceRecord,
  Employee,
  FactorySettings,
  SalaryDisbursementRecord,
} from '../types';
import { formatMoney, toBengaliNumber } from '../lib/utils';
import {
  calculateCombinedPenaltyDays,
  calculateEmployeeAttendanceStats,
  getNewJoinerSalaryPolicy,
} from '../lib/attendanceUtils';
import { printElement } from '../lib/printer';
import {
  CheckSquare,
  Download,
  Edit,
  FileText,
  Printer,
  Scissors,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react';

const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export interface FourUpPayslipItem {
  sl: number;
  employeeId: string;
  workerId: string;
  name: string;
  designation: string;
  department: string;
  month: string;
  year: number;
  basicSalary: number;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  effectivePresentDays: number;
  regularOtHours: number;
  fridayOtHours: number;
  otHours: number;
  otRate: number;
  otPay: number;
  presentSalary: number;
  attendanceCutAmount: number;
  bonus: number;
  advance: number;
  deduction: number;
  netPayable: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: 'paid' | 'pending' | 'partial' | 'due';
  progressStatusLabel: string;
  paymentMethodLabel: string;
  absentPenaltyDays: number;
  latePenaltyDays: number;
  isMidMonthJoiner: boolean;
  isSavedRecord: boolean;
  recordToEdit: SalaryDisbursementRecord;
}

interface A4FourUpPayslipModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  salaryRecords: SalaryDisbursementRecord[];
  attendanceRecords: AttendanceRecord[];
  factorySettings: FactorySettings;
  initialMonth?: string;
  initialYear?: number;
  autoPrintOnOpen?: boolean;
  showToast?: (msg: string) => void;
  onEditPayslip?: (record: SalaryDisbursementRecord) => void;
}

function getPaymentMethodBn(method?: string): string {
  switch (method) {
    case 'bkash':
      return 'বিকাশ';
    case 'nagad':
      return 'নগদ';
    case 'rocket':
      return 'রকেট';
    case 'bank':
      return 'ব্যাংক';
    case 'cash':
    default:
      return 'ক্যাশ';
  }
}

function getStatusLabelBn(
  progressStatus?: string,
  paymentStatus?: string
): string {
  if (progressStatus === 'disbursed' || paymentStatus === 'paid') {
    return 'পরিশোধিত';
  }
  if (progressStatus === 'ready') {
    return 'প্রস্তুত';
  }
  if (progressStatus === 'calculated') {
    return 'হিসাব সম্পূর্ণ';
  }
  if (paymentStatus === 'partial' || paymentStatus === 'pending') {
    return 'আংশিক / পেন্ডিং';
  }
  return 'বাকী';
}

export const A4FourUpPayslipModal: React.FC<A4FourUpPayslipModalProps> = ({
  isOpen,
  onClose,
  employees,
  salaryRecords,
  attendanceRecords,
  factorySettings,
  initialMonth,
  initialYear,
  autoPrintOnOpen = false,
  showToast,
  onEditPayslip,
}) => {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const currentMonthName = BENGALI_MONTHS[new Date().getMonth()];
  const currentYearNum = new Date().getFullYear();

  const [selectedMonth, setSelectedMonth] = useState<string>(
    initialMonth && initialMonth !== 'all' ? initialMonth : currentMonthName
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    initialYear || currentYearNum
  );
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [workerFilterMode, setWorkerFilterMode] = useState<
    'active' | 'all' | 'saved'
  >('active');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(new Set());
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialMonth && initialMonth !== 'all') {
        setSelectedMonth(initialMonth);
      }
      if (initialYear) {
        setSelectedYear(initialYear);
      }
      setExcludedKeys(new Set());
    }
  }, [isOpen, initialMonth, initialYear]);

  const availableDepartments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department && e.department.trim()) {
        set.add(e.department.trim());
      }
    });
    return Array.from(set);
  }, [employees]);

  const allPayslipItems = useMemo<FourUpPayslipItem[]>(() => {
    const rows: FourUpPayslipItem[] = [];
    const processedKeys = new Set<string>();

    const savedMap = new Map<string, SalaryDisbursementRecord>();
    salaryRecords.forEach((rec) => {
      if (rec.month !== selectedMonth || Number(rec.year) !== Number(selectedYear)) {
        return;
      }
      const key = `${(rec.workerId || rec.employeeId || '').toLowerCase()}`;
      const existing = savedMap.get(key);
      if (!existing || (rec.paidAt || 0) >= (existing.paidAt || 0)) {
        savedMap.set(key, rec);
      }
    });

    // Helper to resolve matching saved record
    const findSaved = (emp?: Employee): SalaryDisbursementRecord | undefined => {
      if (!emp) return undefined;
      const wKey = (emp.workerId || '').toLowerCase();
      const eKey = (emp.id || '').toLowerCase();
      return savedMap.get(wKey) || savedMap.get(eKey);
    };

    // First process employees list in clean order
    employees.forEach((emp) => {
      if (workerFilterMode === 'active' && emp.status !== 'active') return;

      const dept = emp.department || 'সাধারণ';
      if (selectedDept !== 'all' && dept !== selectedDept) return;

      const savedRec = findSaved(emp);
      if (workerFilterMode === 'saved' && !savedRec) return;

      const uniqueKey = `${(emp.workerId || emp.id || '').toLowerCase()}`;
      if (processedKeys.has(uniqueKey)) return;
      processedKeys.add(uniqueKey);

      const empJoinPolicy = getNewJoinerSalaryPolicy(
        emp.joinDate,
        selectedMonth,
        selectedYear
      );
      const isMidMonthJoiner = Boolean(
        savedRec?.isNewJoinerMidMonth || empJoinPolicy.isNewJoinerMidMonth
      );

      const attStats = calculateEmployeeAttendanceStats(
        emp.id,
        attendanceRecords,
        selectedMonth,
        selectedYear,
        emp.workerId,
        emp.name,
        emp.joinDate
      );

      const totalDays = savedRec?.totalDays || 26;
      const presentDays =
        savedRec?.presentDays !== undefined
          ? savedRec.presentDays
          : isMidMonthJoiner
          ? attStats.totalRecords > 0
            ? attStats.presentCount
            : Math.max(1, Math.min(totalDays, totalDays - empJoinPolicy.joinDay + 1))
          : attStats.totalRecords > 0
          ? attStats.presentCount
          : totalDays;

      const absentDays =
        savedRec?.absentDays !== undefined
          ? savedRec.absentDays
          : isMidMonthJoiner
          ? 0
          : attStats.totalRecords > 0
          ? attStats.absentCount
          : 0;

      const lateDays =
        savedRec?.lateDays !== undefined
          ? savedRec.lateDays
          : isMidMonthJoiner
          ? 0
          : attStats.totalRecords > 0
          ? attStats.lateCount
          : 0;

      const {
        absentPenaltyDays: calcAbsentPen,
        latePenaltyDays: calcLatePen,
      } = calculateCombinedPenaltyDays(absentDays, lateDays, isMidMonthJoiner);
      const absentPenaltyDays =
        savedRec?.absentPenaltyDays !== undefined
          ? savedRec.absentPenaltyDays
          : calcAbsentPen;
      const latePenaltyDays =
        savedRec?.latePenaltyDays !== undefined
          ? savedRec.latePenaltyDays
          : calcLatePen;
      const totalPenaltyDays = absentPenaltyDays + latePenaltyDays;
      const effectivePresentDays =
        savedRec?.effectivePresentDays !== undefined
          ? savedRec.effectivePresentDays
          : isMidMonthJoiner
          ? presentDays
          : Math.max(0, presentDays - totalPenaltyDays);

      const basicSalary = Number(savedRec?.salary || emp.salary || 0);
      const otRate =
        Number(savedRec?.otRate || emp.otRate) ||
        (basicSalary ? Math.round((basicSalary / (26 * 8)) * 2) : 0);

      const regularOtHours = attStats.regularOtHours || 0;
      const fridayOtHours = attStats.fridayOtHours || 0;
      const otHours =
        savedRec?.otHours !== undefined ? savedRec.otHours : attStats.totalOtHours;
      const otPay =
        savedRec?.otPay !== undefined ? savedRec.otPay : Math.round(otHours * otRate);

      const presentSalary =
        savedRec?.presentSalary !== undefined
          ? savedRec.presentSalary
          : Math.round((basicSalary / totalDays) * effectivePresentDays);

      const attendanceCutAmount = isMidMonthJoiner
        ? 0
        : Math.max(0, basicSalary - presentSalary);

      const bonus =
        savedRec?.bonus !== undefined
          ? savedRec.bonus
          : isMidMonthJoiner
          ? 0
          : attStats.totalRecords > 0 && absentDays === 0 && lateDays <= 2
          ? 500
          : 0;

      const advance = Number(savedRec?.advance || 0);
      const deduction = Number(savedRec?.deduction || 0);
      const netPayable =
        savedRec?.netPayable !== undefined
          ? savedRec.netPayable
          : Math.max(0, Math.round(presentSalary + otPay + bonus - advance - deduction));

      const isPaid =
        savedRec?.paymentStatus === 'paid' ||
        ((savedRec?.paidAmount || 0) > 0 && (savedRec?.paidAmount || 0) >= netPayable);
      const paidAmount = isPaid ? netPayable : Number(savedRec?.paidAmount || 0);
      const dueAmount = isPaid
        ? 0
        : savedRec?.dueAmount !== undefined
        ? savedRec.dueAmount
        : Math.max(0, netPayable - paidAmount);
      const paymentStatus: 'paid' | 'pending' | 'partial' | 'due' = isPaid
        ? 'paid'
        : dueAmount === 0 && netPayable > 0
        ? 'paid'
        : paidAmount > 0
        ? 'pending'
        : 'due';

      const recordToEdit: SalaryDisbursementRecord = savedRec
        ? {
            ...savedRec,
            salary: basicSalary,
            totalDays,
            presentDays,
            absentDays,
            lateDays,
            absentPenaltyDays,
            latePenaltyDays,
            effectivePresentDays,
            presentSalary,
            otHours,
            otRate,
            otPay,
            bonus,
            advance,
            deduction,
            netPayable,
            paidAmount,
            dueAmount,
            paymentStatus,
          }
        : {
            id: `sal_${emp.id}_${selectedMonth}_${selectedYear}`,
            employeeId: emp.id,
            employeeName: emp.name,
            workerId: emp.workerId,
            designation: emp.designation,
            department: dept,
            month: selectedMonth,
            year: selectedYear,
            salary: basicSalary,
            presentDays,
            totalDays,
            absentDays,
            lateDays,
            absentPenaltyDays,
            latePenaltyDays,
            effectivePresentDays,
            presentSalary,
            otHours,
            otRate,
            otPay,
            bonus,
            advance,
            deduction,
            deductionReason: '',
            netPayable,
            paidAmount,
            dueAmount,
            paymentMethod: 'cash',
            paymentStatus,
            progressStatus: paymentStatus === 'paid' ? 'disbursed' : 'due',
            statusUpdatedAt: Date.now(),
            statusUpdatedDate: new Date().toISOString().split('T')[0],
            paidAt: Date.now(),
            note: '',
            isNewJoinerMidMonth: isMidMonthJoiner,
          };

      rows.push({
        sl: rows.length + 1,
        employeeId: emp.id,
        workerId: emp.workerId || savedRec?.workerId || '—',
        name: emp.name || savedRec?.employeeName || '—',
        designation: emp.designation || savedRec?.designation || '—',
        department: dept,
        month: selectedMonth,
        year: selectedYear,
        basicSalary,
        totalDays,
        presentDays,
        absentDays,
        lateDays,
        effectivePresentDays,
        regularOtHours,
        fridayOtHours,
        otHours,
        otRate,
        otPay,
        presentSalary,
        attendanceCutAmount,
        bonus,
        advance,
        deduction,
        netPayable,
        paidAmount,
        dueAmount,
        paymentStatus,
        progressStatusLabel: getStatusLabelBn(savedRec?.progressStatus, paymentStatus),
        paymentMethodLabel: getPaymentMethodBn(savedRec?.paymentMethod),
        absentPenaltyDays,
        latePenaltyDays,
        isMidMonthJoiner,
        isSavedRecord: Boolean(savedRec),
        recordToEdit,
      });
    });

    // Also append any saved salary records for employees that may have been removed/archived from active list
    if (workerFilterMode !== 'active') {
      savedMap.forEach((savedRec) => {
        const wKey = `${(savedRec.workerId || savedRec.employeeId || '').toLowerCase()}`;
        if (processedKeys.has(wKey)) return;
        const dept = savedRec.department || 'সাধারণ';
        if (selectedDept !== 'all' && dept !== selectedDept) return;
        processedKeys.add(wKey);

        const netPayable = savedRec.netPayable || savedRec.salary || 0;
        const isPaid =
          savedRec.paymentStatus === 'paid' ||
          ((savedRec.paidAmount || 0) > 0 && (savedRec.paidAmount || 0) >= netPayable);
        const paidAmount = isPaid ? netPayable : Number(savedRec.paidAmount || 0);
        const dueAmount = isPaid ? 0 : Math.max(0, netPayable - paidAmount);
        const paymentStatus: 'paid' | 'pending' | 'partial' | 'due' = isPaid
          ? 'paid'
          : paidAmount > 0
          ? 'pending'
          : 'due';

        const {
          absentPenaltyDays: calcAbsentPen2,
          latePenaltyDays: calcLatePen2,
        } = calculateCombinedPenaltyDays(
          savedRec.absentDays ?? 0,
          savedRec.lateDays ?? 0,
          Boolean(savedRec.isNewJoinerMidMonth)
        );
        const absentPenaltyDays2 = savedRec.absentPenaltyDays ?? calcAbsentPen2;
        const latePenaltyDays2 = savedRec.latePenaltyDays ?? calcLatePen2;

        rows.push({
          sl: rows.length + 1,
          employeeId: savedRec.employeeId,
          workerId: savedRec.workerId || '—',
          name: savedRec.employeeName || '—',
          designation: savedRec.designation || '—',
          department: dept,
          month: selectedMonth,
          year: selectedYear,
          basicSalary: savedRec.salary || 0,
          totalDays: savedRec.totalDays || 26,
          presentDays: savedRec.presentDays ?? 0,
          absentDays: savedRec.absentDays ?? 0,
          lateDays: savedRec.lateDays ?? 0,
          effectivePresentDays:
            savedRec.effectivePresentDays ?? savedRec.presentDays ?? 0,
          regularOtHours: 0,
          fridayOtHours: 0,
          otHours: savedRec.otHours ?? 0,
          otRate: savedRec.otRate ?? 0,
          otPay: savedRec.otPay ?? 0,
          presentSalary: savedRec.presentSalary ?? 0,
          attendanceCutAmount: Math.max(
            0,
            (savedRec.salary || 0) - (savedRec.presentSalary ?? 0)
          ),
          bonus: savedRec.bonus ?? 0,
          advance: savedRec.advance ?? 0,
          deduction: savedRec.deduction ?? 0,
          netPayable,
          paidAmount,
          dueAmount,
          paymentStatus,
          progressStatusLabel: getStatusLabelBn(savedRec.progressStatus, paymentStatus),
          paymentMethodLabel: getPaymentMethodBn(savedRec.paymentMethod),
          absentPenaltyDays: absentPenaltyDays2,
          latePenaltyDays: latePenaltyDays2,
          isMidMonthJoiner: Boolean(savedRec.isNewJoinerMidMonth),
          isSavedRecord: true,
          recordToEdit: { ...savedRec },
        });
      });
    }

    return rows;
  }, [
    employees,
    salaryRecords,
    attendanceRecords,
    selectedMonth,
    selectedYear,
    selectedDept,
    workerFilterMode,
  ]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allPayslipItems;
    return allPayslipItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.workerId.toLowerCase().includes(q) ||
        item.designation.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q)
    );
  }, [allPayslipItems, searchTerm]);

  const selectedItems = useMemo(() => {
    return filteredItems.filter(
      (item) => !excludedKeys.has(`${item.employeeId}_${item.workerId}`)
    );
  }, [filteredItems, excludedKeys]);

  // Chunk into exact groups of 4 payslips per A4 page
  const payslipPages = useMemo(() => {
    const chunks: FourUpPayslipItem[][] = [];
    for (let i = 0; i < selectedItems.length; i += 4) {
      chunks.push(selectedItems.slice(i, i + 4));
    }
    return chunks;
  }, [selectedItems]);

  const handlePrint = () => {
    if (selectedItems.length === 0) {
      showToast?.('প্রিন্ট করার জন্য অন্তত ১ জন শ্রমিক নির্বাচন করুন');
      return;
    }
    printElement(
      printAreaRef.current,
      `Payslips_A4_4Up_${selectedMonth}_${selectedYear}`,
      'sheet'
    );
  };

  useEffect(() => {
    if (isOpen && autoPrintOnOpen && selectedItems.length > 0) {
      const timer = setTimeout(() => {
        printElement(
          printAreaRef.current,
          `Payslips_A4_4Up_${selectedMonth}_${selectedYear}`,
          'sheet'
        );
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrintOnOpen]);

  const handleDownloadPdf = async () => {
    if (!printAreaRef.current || selectedItems.length === 0 || isExportingPdf) {
      return;
    }
    try {
      setIsExportingPdf(true);
      const html2canvas = (await import('html2canvas-pro')).default;
      const { jsPDF } = await import('jspdf');
      const pageNodes = Array.from(
        printAreaRef.current.querySelectorAll('.a4-fourup-page')
      ) as HTMLElement[];
      if (pageNodes.length === 0) return;

      const pdf = new jsPDF('p', 'mm', 'a4');
      const a4Width = 210;
      const a4Height = 297;
      const margin = 4;
      const usableW = a4Width - margin * 2;
      const usableH = a4Height - margin * 2;

      for (let idx = 0; idx < pageNodes.length; idx++) {
        const node = pageNodes[idx];
        const canvas = await html2canvas(node, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
          backgroundColor: '#ffffff',
          windowWidth: node.scrollWidth || 794,
          ignoreElements: (el) =>
            el.classList?.contains('no-print') ||
            el.getAttribute?.('data-no-pdf') === 'true',
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.96);
        const scale = Math.min(usableW / canvas.width, usableH / canvas.height);
        const renderW = canvas.width * scale;
        const renderH = canvas.height * scale;
        const x = (a4Width - renderW) / 2;
        const y = (a4Height - renderH) / 2;
        if (idx > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', x, y, renderW, renderH, undefined, 'FAST');
      }

      pdf.save(`Payslips_A4_4Up_${selectedMonth}_${selectedYear}.pdf`);
      showToast?.(
        `✓ ${toBengaliNumber(selectedItems.length)} জন শ্রমিকের A4 পে স্লিপ (${toBengaliNumber(payslipPages.length)} পেজ) PDF ডাউনলোড সম্পন্ন`
      );
    } catch (err) {
      console.error('4-up PDF export failed:', err);
      showToast?.('PDF তৈরি করতে সমস্যা হয়েছে, অনুগ্রহ করে প্রিন্ট বাটন ব্যবহার করুন');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const toggleItemSelection = (item: FourUpPayslipItem) => {
    const key = `${item.employeeId}_${item.workerId}`;
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectAll = () => {
    setExcludedKeys(new Set());
  };

  const handleDeselectAll = () => {
    const all = new Set<string>();
    filteredItems.forEach((item) => all.add(`${item.employeeId}_${item.workerId}`));
    setExcludedKeys(all);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex flex-col p-2 sm:p-4 overflow-y-auto no-print">
      <div className="bg-white rounded-2xl max-w-7xl w-full mx-auto my-auto shadow-2xl border border-slate-300 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#08142E] text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black flex items-center gap-2 flex-wrap">
                <span>১-ক্লিক পে স্লিপ জেনারেটর</span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                  A4 পেপারে ৪ জন / পেজ (২×২ গ্রিড)
                </span>
              </h3>
              <p className="text-[11px] text-blue-200/85 mt-0.5">
                মোট {toBengaliNumber(selectedItems.length)} জন শ্রমিক • সর্বমোট{' '}
                {toBengaliNumber(payslipPages.length)} টি A4 পেজ (কাটার দাগসহ প্রিন্ট ও PDF রেডি)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf || selectedItems.length === 0}
              className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isExportingPdf ? 'PDF হচ্ছে...' : 'PDF ডাউনলোড (A4)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={selectedItems.length === 0}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন (A4 — ৪ জন/পেজ)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              <span>বন্ধ</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">মাস</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full p-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {BENGALI_MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">বছর</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full p-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {[2024, 2025, 2026, 2027, 2028].map((y) => (
                <option key={y} value={y}>
                  {toBengaliNumber(y)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">সেকশন</label>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full p-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">সকল সেকশন</option>
              {availableDepartments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">শ্রমিক ধরণ</label>
            <select
              value={workerFilterMode}
              onChange={(e) =>
                setWorkerFilterMode(e.target.value as 'active' | 'all' | 'saved')
              }
              className="w-full p-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="active">কর্মরত / সক্রিয় শ্রমিক</option>
              <option value="saved">শুধু বেতন খাতায় সেভকৃত</option>
              <option value="all">সকল শ্রমিক</option>
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">খুঁজুন (নাম / আইডি)</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="নাম বা ID..."
                className="w-full py-2 pl-8 pr-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Quick Worker Selection Chip Strip */}
        <div className="px-3 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>নির্বাচিত: {toBengaliNumber(selectedItems.length)}/{toBengaliNumber(filteredItems.length)} জন</span>
            </span>
            <button
              type="button"
              onClick={handleSelectAll}
              className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold border border-emerald-200 cursor-pointer"
            >
              সবাই নিন
            </button>
            <button
              type="button"
              onClick={handleDeselectAll}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border border-slate-200 cursor-pointer"
            >
              সব বাদ দিন
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap max-h-16 overflow-y-auto">
            {filteredItems.map((item) => {
              const key = `${item.employeeId}_${item.workerId}`;
              const isChecked = !excludedKeys.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleItemSelection(item)}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border flex items-center gap-1 cursor-pointer transition ${
                    isChecked
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                  }`}
                >
                  {isChecked ? (
                    <CheckSquare className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Square className="w-3 h-3 text-slate-400" />
                  )}
                  <span>{item.name}</span>
                  <span className="font-mono text-[9.5px] opacity-75">({item.workerId})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* A4 Sheets Preview Area */}
        <div className="p-3 sm:p-5 bg-slate-200/90 overflow-auto max-h-[65vh]">
          {payslipPages.length === 0 ? (
            <div className="bg-white rounded-xl p-10 text-center text-slate-500 font-bold text-sm border border-slate-300 max-w-lg mx-auto">
              নির্বাচিত ফিল্টারে কোনো শ্রমিক পাওয়া যায়নি। মাস, সেকশন বা শ্রমিক নির্বাচন পরিবর্তন করে দেখুন।
            </div>
          ) : (
            <div ref={printAreaRef} id="a4FourUpPayslipPrintArea" className="space-y-6">
              {/* Scoped Print CSS ensuring exact 2x2 (4 payslips per A4 portrait sheet) */}
              <style>{`
                .a4-fourup-page {
                  width: 794px;
                  min-height: 1122px;
                  height: 1122px;
                  padding: 16px;
                  margin: 0 auto;
                  background: #ffffff;
                  display: grid;
                  grid-template-columns: repeat(2, minmax(0, 1fr));
                  grid-template-rows: repeat(2, minmax(0, 1fr));
                  gap: 12px;
                  box-sizing: border-box;
                }
                .a4-fourup-card {
                  border: 1.25px dashed #64748b;
                  border-radius: 6px;
                  padding: 10px 12px;
                  background: #ffffff;
                  display: flex;
                  flex-direction: column;
                  justify-content: space-between;
                  box-sizing: border-box;
                  overflow: hidden;
                  page-break-inside: avoid;
                  break-inside: avoid;
                }
                @media print {
                  @page {
                    size: A4 portrait;
                    margin: 5mm;
                  }
                  #a4FourUpPayslipPrintArea {
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                  }
                  .a4-fourup-page-wrap {
                    margin: 0 !important;
                    padding: 0 !important;
                  }
                  .a4-fourup-page {
                    display: grid !important;
                    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    grid-template-rows: repeat(2, minmax(0, 1fr)) !important;
                    width: 200mm !important;
                    height: 284mm !important;
                    min-height: 284mm !important;
                    max-height: 284mm !important;
                    padding: 0 !important;
                    margin: 0 auto !important;
                    box-shadow: none !important;
                    border: none !important;
                    gap: 3.5mm !important;
                    page-break-after: always !important;
                    break-after: page !important;
                  }
                  .a4-fourup-page-wrap:last-child .a4-fourup-page {
                    page-break-after: auto !important;
                    break-after: auto !important;
                  }
                  .a4-fourup-card {
                    height: 100% !important;
                    border: 1px dashed #475569 !important;
                    border-radius: 3px !important;
                    padding: 3mm 3.5mm !important;
                  }
                }
              `}</style>

              {payslipPages.map((pageItems, pageIndex) => (
                <div key={pageIndex} className="a4-fourup-page-wrap">
                  {/* Screen-only page badge */}
                  <div className="no-print max-w-[794px] mx-auto mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-600 px-1">
                    <span className="bg-white/90 border border-slate-300 px-2.5 py-0.5 rounded-md shadow-2xs">
                      A4 পৃষ্ঠা {toBengaliNumber(pageIndex + 1)} / {toBengaliNumber(payslipPages.length)} — ({toBengaliNumber(pageItems.length)} জন শ্রমিকের পে স্লিপ)
                    </span>
                    <span className="flex items-center gap-1 text-slate-500">
                      <Scissors className="w-3 h-3" /> ড্যাশ লাইন বরাবর কেটে ৪টি পে-স্লিপ আলাদা করুন
                    </span>
                  </div>

                  {/* Exact A4 Sheet (2 cols × 2 rows = 4 payslips) */}
                  <div className="a4-fourup-page shadow-lg border border-slate-300 rounded-sm">
                    {pageItems.map((item) => (
                      <div
                        key={`${item.employeeId}_${item.workerId}_${item.sl}`}
                        className="a4-fourup-card text-slate-900 font-['Noto_Sans_Bengali',sans-serif]"
                      >
                        {/* 1. Card Top Header */}
                        <div>
                          <div className="flex items-start justify-between border-b-2 border-slate-800 pb-1.5 mb-1.5">
                            <div className="min-w-0 pr-1">
                              <h4 className="text-[13px] font-black text-slate-950 leading-tight truncate">
                                {factorySettings.name || 'টেক্স ওয়ার অ্যাপারেলস'}
                              </h4>
                              <p className="text-[9px] font-bold text-slate-600 leading-tight mt-0.5">
                                {factorySettings.address
                                  ? `${factorySettings.address} • `
                                  : ''}
                                মাসিক বেতন পে-স্লিপ
                              </p>
                            </div>
                            <div className="text-right shrink-0 flex items-start gap-1.5">
                              {onEditPayslip && (
                                <button
                                  type="button"
                                  data-no-pdf="true"
                                  onClick={() => onEditPayslip(item.recordToEdit)}
                                  className="no-print px-1.5 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-bold flex items-center gap-1 shadow-2xs transition cursor-pointer"
                                  title={`${item.name}-এর পে-স্লিপ ও বেতন হিসাব এডিট করুন`}
                                >
                                  <Edit className="w-2.5 h-2.5" />
                                  <span>এডিট</span>
                                </button>
                              )}
                              <div>
                                <div className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9.5px] font-black leading-tight">
                                  {item.month} {toBengaliNumber(item.year)}
                                </div>
                                <div className="text-[8.5px] font-bold text-slate-600 mt-0.5">
                                  স্লিপ #{toBengaliNumber(item.sl)}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* 2. Worker Identity Box */}
                          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 bg-slate-50 border border-slate-300 rounded px-2 py-1 text-[9.5px] mb-1.5">
                            <div className="truncate">
                              <span className="text-slate-500">নাম: </span>
                              <strong className="text-slate-950">{item.name}</strong>
                            </div>
                            <div className="text-right truncate">
                              <span className="text-slate-500">আইডি: </span>
                              <strong className="font-mono text-slate-950">{item.workerId}</strong>
                            </div>
                            <div className="truncate">
                              <span className="text-slate-500">পদবি: </span>
                              <span className="font-semibold text-slate-800">{item.designation}</span>
                            </div>
                            <div className="text-right truncate">
                              <span className="text-slate-500">সেকশন: </span>
                              <span className="font-semibold text-slate-800">{item.department}</span>
                            </div>
                          </div>

                          {/* 3. Attendance & OT Strip */}
                          <div className="grid grid-cols-5 gap-1 text-center mb-1.5 text-[8.5px]">
                            <div className="border border-slate-200 rounded py-0.5 bg-white">
                              <div className="text-slate-500 leading-none">কার্যদিবস</div>
                              <div className="font-black text-slate-900 mt-0.5">
                                {toBengaliNumber(item.totalDays)}
                              </div>
                            </div>
                            <div className="border border-emerald-200 rounded py-0.5 bg-emerald-50/60">
                              <div className="text-emerald-700 leading-none">উপস্থিতি</div>
                              <div className="font-black text-emerald-900 mt-0.5">
                                {toBengaliNumber(item.presentDays)}
                              </div>
                            </div>
                            <div className="border border-rose-200 rounded py-0.5 bg-rose-50/60">
                              <div className="text-rose-700 leading-none">অনুপস্থিত</div>
                              <div className="font-black text-rose-900 mt-0.5">
                                {toBengaliNumber(item.absentDays)}
                              </div>
                            </div>
                            <div className="border border-amber-200 rounded py-0.5 bg-amber-50/60">
                              <div className="text-amber-700 leading-none">লেট</div>
                              <div className="font-black text-amber-900 mt-0.5">
                                {toBengaliNumber(item.lateDays)}
                              </div>
                            </div>
                            <div className="border border-blue-200 rounded py-0.5 bg-blue-50/70">
                              <div className="text-blue-700 leading-none">প্রদেয় দিন</div>
                              <div className="font-black text-blue-950 mt-0.5">
                                {toBengaliNumber(item.effectivePresentDays)}
                              </div>
                            </div>
                          </div>

                          {/* OT Type Info Row */}
                          <div className="flex items-center justify-between text-[8.5px] bg-indigo-50/60 border border-indigo-200 rounded px-2 py-0.5 mb-1.5 text-indigo-950">
                            <span>
                              ওভারটাইম: <strong>{toBengaliNumber(item.otHours)} ঘ.</strong> (হার ৳{toBengaliNumber(item.otRate)})
                            </span>
                            {(item.regularOtHours > 0 || item.fridayOtHours > 0) && (
                              <span className="font-semibold text-indigo-800">
                                সাধা: {toBengaliNumber(item.regularOtHours)}ঘ + শুক্র: {toBengaliNumber(item.fridayOtHours)}ঘ
                              </span>
                            )}
                          </div>

                          {/* 4. Salary Ledger Rows (Flex layout prevents table style conflicts) */}
                          <div className="border border-slate-300 rounded divide-y divide-slate-200 text-[9.5px]">
                            <div className="flex justify-between px-2 py-0.5 bg-white">
                              <span className="text-slate-600">মাসিক মূল বেতন</span>
                              <span className="font-bold text-slate-900 tabular-nums">
                                ৳ {formatMoney(item.basicSalary)}
                              </span>
                            </div>
                            <div className="flex justify-between px-2 py-0.5 bg-slate-50/50">
                              <span className="text-slate-700">
                                অর্জিত হাজিরা বেতন ({toBengaliNumber(item.effectivePresentDays)} দিন)
                              </span>
                              <span className="font-bold text-slate-900 tabular-nums">
                                ৳ {formatMoney(item.presentSalary)}
                              </span>
                            </div>
                            {item.attendanceCutAmount > 0 && (
                              <div className="flex justify-between px-2 py-0.5 bg-rose-50/40 text-rose-800">
                                <span>
                                  অনুপস্থিতি / লেট কর্তন (-)
                                  {(item.absentPenaltyDays + item.latePenaltyDays) > 0 && (
                                    <span className="ml-1 text-[8.5px] opacity-85">
                                      ({toBengaliNumber(item.absentPenaltyDays + item.latePenaltyDays)} দিন)
                                    </span>
                                  )}
                                </span>
                                <span className="font-bold tabular-nums">
                                  - ৳ {formatMoney(item.attendanceCutAmount)}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between px-2 py-0.5 bg-white text-blue-900">
                              <span>মোট ওভারটাইম আয় (+)</span>
                              <span className="font-bold tabular-nums">
                                + ৳ {formatMoney(item.otPay)}
                              </span>
                            </div>
                            <div className="flex justify-between px-2 py-0.5 bg-slate-50/50 text-emerald-800">
                              <span>হাজিরা বোনাস (+)</span>
                              <span className="font-bold tabular-nums">
                                + ৳ {formatMoney(item.bonus)}
                              </span>
                            </div>
                            {(item.advance > 0 || item.deduction > 0) && (
                              <div className="flex justify-between px-2 py-0.5 bg-rose-50/50 text-rose-800">
                                <span>অগ্রিম ও অন্যান্য কর্তন (-)</span>
                                <span className="font-bold tabular-nums">
                                  - ৳ {formatMoney(item.advance + item.deduction)}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 5. Net Payable & Signature Footer */}
                        <div className="pt-1.5 space-y-2">
                          <div className="flex items-center justify-between bg-slate-900 text-white rounded px-2.5 py-1.5">
                            <div>
                              <div className="text-[8.5px] text-slate-300 leading-none">
                                সর্বমোট নিট প্রদেয় বেতন
                              </div>
                              <div className="text-[8.5px] text-emerald-300 font-bold mt-0.5 leading-none">
                                অবস্থা: {item.progressStatusLabel} • {item.paymentMethodLabel}
                              </div>
                            </div>
                            <div className="text-[14px] font-black tracking-tight tabular-nums">
                              ৳ {formatMoney(item.netPayable)}
                            </div>
                          </div>

                          <div className="flex items-end justify-between pt-3 px-1 text-[8.5px] font-bold text-slate-600">
                            <div className="text-center w-24 border-t border-slate-400 pt-0.5">
                              শ্রমিকের স্বাক্ষর
                            </div>
                            <div className="text-[8px] text-slate-400 font-normal">
                              {new Date().toLocaleDateString('bn-BD')}
                            </div>
                            <div className="text-center w-24 border-t border-slate-400 pt-0.5">
                              কর্তৃপক্ষের স্বাক্ষর
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
