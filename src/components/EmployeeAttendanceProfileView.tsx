import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Employee, AttendanceRecord, SalaryDisbursementRecord, SalaryProgressStatus, FactorySettings } from '../types';
import {
  calculateEmployeeAttendanceStats,
  getAttendanceStatusBadge,
  formatTime12h,
  coerceTimePeriod,
  getTodayDateString,
  calculateAttendanceMetrics,
  DEFAULT_SHIFT_SETTINGS,
  normalizeWorkerId,
  calculateFridayBreakDeductionMinutes,
  timeStringToMinutes,
  isFriday,
  getBengaliDayName,
  calculateFactoryAttendanceDeduction,
  getNewJoinerSalaryPolicy,
  FACTORY_APP_START_DATE,
  normalizeDateToStandard
} from '../lib/attendanceUtils';
import { formatDateBn, toBengaliNumber, formatMoney } from '../lib/utils';
import {
  saveOrUpdateAttendanceRecord,
  subscribeSalaryRecords,
  updateSalaryProgressStatus,
  loadFactorySettings,
  loadTelegramSettings,
  DEFAULT_FACTORY_SETTINGS
} from '../lib/firebase';
import { sendWorkerDetailedSalaryTelegram } from '../lib/telegram';
import { printElement } from '../lib/printer';
import { WorkerNoticeModal } from './WorkerNoticeModal';
import {
  Calendar,
  Clock,
  UserCheck,
  UserX,
  AlertTriangle,
  Sparkles,
  Coffee,
  CheckCircle2,
  PlusCircle,
  Check,
  History,
  Info,
  Printer,
  Calculator,
  Bell,
  RefreshCw,
  Send,
  DollarSign,
  Receipt,
  Loader2,
  Edit
} from 'lucide-react';

interface EmployeeAttendanceProfileViewProps {
  employee: Employee;
  records: AttendanceRecord[];
  employees?: Employee[];
  showToast?: (msg: string) => void;
  allowQuickMark?: boolean;
  onEditSalary?: (record: SalaryDisbursementRecord) => void;
}

const BENGALI_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

export const EmployeeAttendanceProfileView: React.FC<EmployeeAttendanceProfileViewProps> = ({
  employee,
  records,
  showToast,
  allowQuickMark = true,
  onEditSalary,
}) => {
  const individualPrintRef = useRef<HTMLDivElement>(null);
  const salaryOnlyPrintRef = useRef<HTMLDivElement>(null);
  const currentMonthIdx = new Date().getMonth();
  const currentYearNum = new Date().getFullYear();
  const [selectedMonth, setSelectedMonth] = useState<string>(BENGALI_MONTHS[currentMonthIdx]);
  const [selectedYear, setSelectedYear] = useState<number | string>(currentYearNum);

  const isRecordForEmployee = (r: AttendanceRecord) => {
    if (!r) return false;
    if (r.employeeId && employee.id && r.employeeId === employee.id) return true;
    if (employee.workerId && (r.workerId === employee.workerId || r.employeeId === employee.workerId)) return true;
    if (employee.id && (r.workerId === employee.id || r.employeeId === employee.id)) return true;

    const normEmpWId = normalizeWorkerId(employee.workerId);
    const normRecWId = normalizeWorkerId(r.workerId);
    const normRecEId = normalizeWorkerId(r.employeeId);
    const normEmpId = normalizeWorkerId(employee.id);

    if (normEmpWId) {
      if (normRecWId && (normRecWId === normEmpWId || normRecWId.replace(/^0+/, '') === normEmpWId.replace(/^0+/, ''))) return true;
      if (normRecEId && (normRecEId === normEmpWId || normRecEId.replace(/^0+/, '') === normEmpWId.replace(/^0+/, ''))) return true;
    }
    if (normEmpId) {
      if (normRecEId && normRecEId === normEmpId) return true;
      if (normRecWId && (normRecWId === normEmpId || normRecWId.replace(/^0+/, '') === normEmpId.replace(/^0+/, ''))) return true;
    }

    if (employee.name && r.employeeName && r.employeeName.trim() === employee.name.trim()) return true;
    return false;
  };

  // Quick mark attendance state for today
  const [showQuickMark, setShowQuickMark] = useState(false);
  const todayStr = getTodayDateString();
  const existingTodayRec = records.find(
    (r) => isRecordForEmployee(r) && r.date === todayStr
  );

  const [quickStatus, setQuickStatus] = useState<AttendanceRecord['status']>(
    existingTodayRec?.status || 'present'
  );
  const [quickInTime, setQuickInTime] = useState<string>(
    existingTodayRec?.inTime || '08:00'
  );
  const [quickOutTime, setQuickOutTime] = useState<string>(
    existingTodayRec?.outTime || '17:00'
  );
  const [quickOtHours, setQuickOtHours] = useState<number>(
    typeof existingTodayRec?.otHours === 'number' ? existingTodayRec.otHours : 0
  );
  const [quickNote, setQuickNote] = useState<string>(existingTodayRec?.note || '');
  const [isSaving, setIsSaving] = useState(false);

  // Salary & Notice States
  const [salaryRecords, setSalaryRecords] = useState<SalaryDisbursementRecord[]>([]);
  const [factory, setFactory] = useState<FactorySettings>(DEFAULT_FACTORY_SETTINGS);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showStatusPanel, setShowStatusPanel] = useState(false);

  useEffect(() => {
    const unsub = subscribeSalaryRecords((data) => {
      setSalaryRecords(data);
    });
    loadFactorySettings().then((settings) => {
      if (settings) setFactory(settings);
    });
    return () => unsub();
  }, []);

  const currentCalMonth = selectedMonth === 'all' ? BENGALI_MONTHS[currentMonthIdx] : selectedMonth;
  const currentCalYear = selectedYear === 'all' ? currentYearNum : Number(selectedYear);

  const matchedSalaryRecord = salaryRecords.find(
    (r) =>
      (r.employeeId === employee.id || r.workerId === employee.workerId) &&
      r.month === currentCalMonth &&
      r.year === currentCalYear
  );

  const [statusVal, setStatusVal] = useState<SalaryProgressStatus>(
    matchedSalaryRecord?.progressStatus || 'due'
  );
  const [statusDate, setStatusDate] = useState<string>(
    matchedSalaryRecord?.statusUpdatedDate || getTodayDateString()
  );
  const [statusNote, setStatusNote] = useState<string>(
    matchedSalaryRecord?.note || ''
  );

  useEffect(() => {
    if (matchedSalaryRecord) {
      setStatusVal(
        matchedSalaryRecord.progressStatus ||
          (matchedSalaryRecord.paymentStatus === 'paid' ? 'disbursed' : 'due')
      );
      setStatusDate(matchedSalaryRecord.statusUpdatedDate || getTodayDateString());
      setStatusNote(matchedSalaryRecord.note || '');
    } else {
      setStatusVal('due');
      setStatusDate(getTodayDateString());
      setStatusNote('');
    }
  }, [matchedSalaryRecord, currentCalMonth, currentCalYear]);

  // Compute stats (including employee.joinDate policy filter)
  const stats = calculateEmployeeAttendanceStats(
    employee.id,
    records,
    selectedMonth,
    selectedYear,
    employee.workerId,
    employee.name,
    employee.joinDate
  );

  // Filter & deduplicate individual logs for history & print tables
  const cleanEmpJoinDate = normalizeDateToStandard(employee.joinDate);
  const dedupedLogs = useMemo(() => {
    const dateMap = new Map<string, AttendanceRecord>();
    records.forEach((r) => {
      if (!isRecordForEmployee(r) || !r.date) return;
      if (r.date < FACTORY_APP_START_DATE) return;
      if (cleanEmpJoinDate && r.date < cleanEmpJoinDate) return;
      if (selectedYear && selectedYear !== 'all' && !r.date.startsWith(`${selectedYear}`)) return;
      if (selectedMonth && selectedMonth !== 'all') {
        const parts = r.date.split('-');
        if (parts.length >= 2) {
          const mIdx = parseInt(parts[1], 10) - 1;
          if (BENGALI_MONTHS[mIdx] !== selectedMonth) return;
        }
      }
      const existing = dateMap.get(r.date);
      if (!existing) {
        dateMap.set(r.date, r);
      } else {
        const rOt = Number(r.otHours) || 0;
        const exOt = Number(existing.otHours) || 0;
        if (rOt > exOt || (r.status !== 'absent' && existing.status === 'absent') || (r.updatedAt || 0) > (existing.updatedAt || 0)) {
          dateMap.set(r.date, r);
        }
      }
    });
    return Array.from(dateMap.values());
  }, [records, employee.id, employee.workerId, employee.name, cleanEmpJoinDate, selectedMonth, selectedYear]);

  // Newest first for screen table
  const employeeLogs = useMemo(
    () => [...dedupedLogs].sort((a, b) => b.date.localeCompare(a.date)),
    [dedupedLogs]
  );

  // Chronological (1 -> 31) for official A4 print sheet
  const chronologicalLogs = useMemo(
    () => [...dedupedLogs].sort((a, b) => a.date.localeCompare(b.date)),
    [dedupedLogs]
  );

  // Full Salary & Overtime Breakdown Calculation (Matches Factory Payroll Master Sheet & Worker Portal)
  const payrollSummary = useMemo(() => {
    const basicSalary = Number(employee.salary || 0);
    const otRate = Number(employee.otRate || 0);
    const totalOfficeDays = stats.totalOfficeDays || 26;
    const isAllPeriod = selectedMonth === 'all' || selectedYear === 'all';

    const joinPolicy = getNewJoinerSalaryPolicy(employee.joinDate, currentCalMonth, currentCalYear);
    const isMidMonthJoiner = !isAllPeriod && joinPolicy.isNewJoinerMidMonth;

    const livePresentDays = isMidMonthJoiner
      ? (stats.totalRecords > 0
          ? Math.min(totalOfficeDays, stats.presentCount)
          : Math.max(1, Math.min(totalOfficeDays, totalOfficeDays - joinPolicy.joinDay + 1)))
      : Math.min(totalOfficeDays, stats.presentCount);
    const liveAbsentDays = isMidMonthJoiner ? 0 : stats.absentCount;
    const liveLateDays = isMidMonthJoiner ? 0 : stats.lateCount;

    const livePenalties = calculateFactoryAttendanceDeduction(
      totalOfficeDays,
      livePresentDays,
      liveAbsentDays,
      liveLateDays,
      true,
      isMidMonthJoiner
    );

    const regularOtHours = stats.regularOtHours || 0;
    const fridayOtHours = stats.fridayOtHours || 0;
    const regularOtDays = dedupedLogs.filter((l) => !isFriday(l.date) && l.status !== 'holiday' && (Number(l.otHours) || 0) > 0).length;
    const fridayOtDays = stats.fridayDutiesCount || dedupedLogs.filter((l) => (isFriday(l.date) || l.status === 'holiday') && (Number(l.otHours) || 0) > 0).length;
    const liveTotalOtHours = stats.totalOtHours || 0;

    const regularOtPay = Math.round(regularOtHours * otRate);
    const fridayOtPay = Math.round(fridayOtHours * otRate);
    const liveOtPay = Math.round(liveTotalOtHours * otRate);

    const liveEffectivePresentDays = livePenalties.effectivePresentDays;
    const livePresentSalary = Math.round((basicSalary / (totalOfficeDays || 26)) * liveEffectivePresentDays);
    const liveBonus = (isAllPeriod || isMidMonthJoiner) ? 0 : ((liveAbsentDays > 0 || liveLateDays > 0) ? 0 : 500);

    const hasFinalizedRecord = Boolean(
      !isAllPeriod &&
      matchedSalaryRecord &&
      (matchedSalaryRecord.netPayable > 0 ||
        matchedSalaryRecord.progressStatus === 'calculated' ||
        matchedSalaryRecord.progressStatus === 'ready' ||
        matchedSalaryRecord.progressStatus === 'disbursed')
    );

    const presentDays = hasFinalizedRecord && matchedSalaryRecord?.presentDays !== undefined
      ? matchedSalaryRecord.presentDays
      : livePresentDays;
    const absentDays = hasFinalizedRecord && matchedSalaryRecord?.absentDays !== undefined
      ? matchedSalaryRecord.absentDays
      : liveAbsentDays;
    const lateDays = hasFinalizedRecord && matchedSalaryRecord?.lateDays !== undefined
      ? matchedSalaryRecord.lateDays
      : liveLateDays;

    const penalties = calculateFactoryAttendanceDeduction(
      totalOfficeDays,
      presentDays,
      absentDays,
      lateDays,
      true,
      isMidMonthJoiner
    );

    const effectivePresentDays = hasFinalizedRecord && matchedSalaryRecord?.effectivePresentDays !== undefined
      ? matchedSalaryRecord.effectivePresentDays
      : penalties.effectivePresentDays;
    const presentSalary = hasFinalizedRecord && matchedSalaryRecord?.presentSalary !== undefined
      ? matchedSalaryRecord.presentSalary
      : livePresentSalary;
    const totalOtHours = hasFinalizedRecord && matchedSalaryRecord?.otHours !== undefined
      ? matchedSalaryRecord.otHours
      : liveTotalOtHours;
    const otPay = hasFinalizedRecord && matchedSalaryRecord?.otPay !== undefined
      ? matchedSalaryRecord.otPay
      : liveOtPay;
    const bonus = hasFinalizedRecord && matchedSalaryRecord?.bonus !== undefined
      ? matchedSalaryRecord.bonus
      : liveBonus;
    const advance = !isAllPeriod ? Number(matchedSalaryRecord?.advance || 0) : 0;
    const otherDeduction = !isAllPeriod ? Number(matchedSalaryRecord?.deduction || 0) : 0;
    const netPayable = hasFinalizedRecord && matchedSalaryRecord?.netPayable !== undefined
      ? matchedSalaryRecord.netPayable
      : Math.max(0, presentSalary + otPay + bonus - advance - otherDeduction);

    const dailyRate = totalOfficeDays > 0 ? Math.round((basicSalary / totalOfficeDays) * 100) / 100 : 0;
    const attendanceCutAmount = isAllPeriod || isMidMonthJoiner ? 0 : Math.max(0, basicSalary - presentSalary);

    const absentPenaltyDays =
      hasFinalizedRecord && matchedSalaryRecord?.absentPenaltyDays !== undefined
        ? matchedSalaryRecord.absentPenaltyDays
        : penalties.absentPenaltyDays;
    const latePenaltyDays =
      hasFinalizedRecord && matchedSalaryRecord?.latePenaltyDays !== undefined
        ? matchedSalaryRecord.latePenaltyDays
        : penalties.latePenaltyDays;

    return {
      basicSalary,
      dailyRate,
      otRate,
      totalOfficeDays,
      isAllPeriod,
      isMidMonthJoiner,
      joinPolicy,
      presentDays,
      absentDays,
      lateDays,
      totalPenaltyDays: absentPenaltyDays + latePenaltyDays,
      absentPenaltyDays,
      latePenaltyDays,
      effectivePresentDays,
      presentSalary,
      attendanceCutAmount,
      regularOtHours,
      regularOtDays,
      regularOtPay,
      fridayOtHours,
      fridayOtDays,
      fridayOtPay,
      totalOtHours,
      otPay,
      bonus,
      advance,
      otherDeduction,
      netPayable,
      hasFinalizedRecord,
    };
  }, [employee, stats, dedupedLogs, matchedSalaryRecord, selectedMonth, selectedYear, currentCalMonth, currentCalYear]);

  const handlePrintIndividualAttendance = () => {
    if (individualPrintRef.current) {
      const safeName = (employee.name || 'Worker').replace(/\s+/g, '_');
      printElement(
        individualPrintRef.current,
        `Attendance_Payroll_${employee.workerId || 'Worker'}_${selectedMonth === 'all' ? 'All' : selectedMonth}_${selectedYear}_${safeName}`,
        'sheet'
      );
    } else {
      window.print();
    }
  };

  const handlePrintSalaryOnly = () => {
    if (salaryOnlyPrintRef.current) {
      const safeName = (employee.name || 'Worker').replace(/\s+/g, '_');
      printElement(
        salaryOnlyPrintRef.current,
        `Salary_Statement_${employee.workerId || 'Worker'}_${selectedMonth === 'all' ? 'All' : selectedMonth}_${selectedYear}_${safeName}`,
        'sheet'
      );
    }
  };

  const handleSendSalaryToTelegram = async () => {
    if (isSendingTelegram) return;
    setIsSendingTelegram(true);
    try {
      const tgSettings = await loadTelegramSettings().catch(() => null);
      const periodLabel =
        selectedMonth === 'all' || selectedYear === 'all'
          ? `সর্বমোট (${selectedYear === 'all' ? 'সকল বছর' : toBengaliNumber(selectedYear)})`
          : `${selectedMonth} ${toBengaliNumber(selectedYear)}`;

      const res = await sendWorkerDetailedSalaryTelegram({
        employee,
        periodLabel,
        factoryName: factory.name,
        statusLabel: statusBadgeInfo.label,
        statusDate: formatDateBn(statusDate),
        note: matchedSalaryRecord?.note || statusNote,
        leaveCount: stats.leaveCount,
        halfDayCount: stats.halfDayCount,
        payrollSummary,
        settings: tgSettings,
      });

      if (res.ok) {
        showToast?.(`✓ ${employee.name}-এর বিস্তারিত বেতন হিসাব টেলিগ্রাম বটে পাঠানো হয়েছে`);
      } else if (res.missingConfig) {
        showToast?.('আগে টেলিগ্রাম সেটিংস থেকে Bot Token ও Chat ID সংরক্ষণ করুন');
      } else {
        showToast?.(`টেলিগ্রামে পাঠাতে সমস্যা হয়েছে: ${res.error || 'ব্যর্থ হয়েছে'}`);
      }
    } catch (err) {
      console.error('Telegram salary send error:', err);
      showToast?.('টেলিগ্রাম বটে বেতন হিসাব পাঠাতে ত্রুটি হয়েছে');
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const handleSaveQuickAttendance = async () => {
    setIsSaving(true);
    const metrics = calculateAttendanceMetrics(quickInTime, quickOutTime, DEFAULT_SHIFT_SETTINGS, todayStr);
    let finalStatus = quickStatus;
    if (isFriday(todayStr)) {
      finalStatus = 'holiday';
    } else if (finalStatus === 'present' && metrics.isLate) {
      finalStatus = 'late';
    }

    const finalOt = finalStatus === 'absent' || finalStatus === 'leave'
      ? 0
      : (typeof quickOtHours === 'number' ? quickOtHours : metrics.otHours);

    try {
      await saveOrUpdateAttendanceRecord({
        employeeId: employee.id,
        workerId: employee.workerId,
        employeeName: employee.name,
        department: employee.department || '',
        date: todayStr,
        status: finalStatus,
        inTime: quickInTime || '08:00',
        outTime: quickOutTime || '17:00',
        shiftStart: DEFAULT_SHIFT_SETTINGS.standardInTime,
        shiftEnd: DEFAULT_SHIFT_SETTINGS.standardOutTime,
        isLate: isFriday(todayStr) ? false : metrics.isLate,
        lateMinutes: isFriday(todayStr) ? 0 : metrics.lateMinutes,
        otHours: finalOt,
        note: quickNote || (isFriday(todayStr) && finalOt ? 'শুক্রবার ওটি ডিউটি' : ''),
      });

      if (showToast) {
        if (isFriday(todayStr)) {
          showToast(
            finalOt > 0
              ? `✓ ${employee.name}-এর শুক্রবারের ${finalOt} ঘণ্টা ওটি সংরক্ষিত হয়েছে (হাজিরা গণনা হয়নি)`
              : `✓ ${employee.name}-এর শুক্রবার সাপ্তাহিক ছুটি সংরক্ষিত হয়েছে`
          );
        } else {
          showToast(`✓ আজকের হাজিরা ও ${finalOt > 0 ? `${finalOt} ঘণ্টা ওটি` : ''} সফলভাবে সংরক্ষিত হয়েছে`);
        }
      }
      setShowQuickMark(false);
    } catch (e) {
      if (showToast) {
        showToast('হাজিরা সংরক্ষণে ব্যর্থ হয়েছে');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // 'হিসাব করুন' বাটন হ্যান্ডলার (Calculate and Finalize Salary & Attendance)
  const handleCalculateSalary = async () => {
    setIsCalculating(true);
    try {
      const targetM = currentCalMonth;
      const targetY = currentCalYear;

      const joinPolicy = getNewJoinerSalaryPolicy(employee.joinDate, targetM, targetY);
      const isMidMonthJoiner = joinPolicy.isNewJoinerMidMonth;

      const calcStats = calculateEmployeeAttendanceStats(
        employee.id,
        records,
        targetM,
        targetY,
        employee.workerId,
        employee.name,
        employee.joinDate
      );

      const totalDays = 26;
      let presentDays = 0;
      let absentDays = 0;
      let lateDays = 0;
      if (isMidMonthJoiner) {
        presentDays = calcStats.totalRecords > 0
          ? Math.min(totalDays, Math.round(calcStats.presentCount))
          : Math.max(1, Math.min(totalDays, totalDays - joinPolicy.joinDay + 1));
        absentDays = 0;
        lateDays = 0;
      } else {
        presentDays = Math.min(totalDays, Math.round(calcStats.presentCount));
        absentDays = calcStats.absentCount;
        lateDays = calcStats.lateCount;
      }

      const penalties = calculateFactoryAttendanceDeduction(totalDays, presentDays, absentDays, lateDays, true, isMidMonthJoiner);
      const effectivePresentDays = penalties.effectivePresentDays;
      const salary = Number(employee.salary || 0);
      const presentSalary = Math.round((salary / totalDays) * effectivePresentDays);
      const otHours = calcStats.totalOtHours;
      const otRate = Number(employee.otRate || 0);
      const otPay = Math.round(otHours * otRate);

      // Auto attendance bonus rule: অনুপস্থিত বা লেট করলে কোনো হাজিরা বোনাস পাবে না, নতুন কর্মীর খণ্ডিত মাসে বোনাস নেই
      const bonus = isMidMonthJoiner ? 0 : ((absentDays > 0 || lateDays > 0) ? 0 : 500);
      const advance = matchedSalaryRecord?.advance || 0;
      const deduction = matchedSalaryRecord?.deduction || 0;
      const netPayable = Math.max(0, presentSalary + otPay + bonus - advance - deduction);

      const today = getTodayDateString();
      await updateSalaryProgressStatus(
        employee,
        targetM,
        targetY,
        'calculated',
        today,
        `অ্যাডমিন কর্তৃক "হিসাব করুন" বোতাম চাপার মাধ্যমে হিসাব সম্পূর্ণ করা হয়েছে (${formatDateBn(today)})`,
        {
          presentDays,
          totalDays,
          absentDays,
          lateDays,
          absentPenaltyDays: penalties.absentPenaltyDays,
          latePenaltyDays: penalties.latePenaltyDays,
          effectivePresentDays,
          presentSalary,
          otHours,
          otRate,
          otPay,
          bonus,
          advance,
          deduction,
          netPayable,
        }
      );

      if (showToast) {
        showToast(`✓ ${employee.name}-এর ${targetM} ${targetY}-এর হিসাব সম্পূর্ণ হয়েছে! শ্রমিকের প্রোফাইলে স্ট্যাটাস: "হিসাব সম্পূর্ণ"`);
      }
    } catch (err) {
      console.error(err);
      if (showToast) showToast('বেতন হিসাব সম্পূর্ণ করতে ত্রুটি হয়েছে');
    } finally {
      setIsCalculating(false);
    }
  };

  // তারিখ অনুযায়ী স্ট্যাটাস আপডেট হ্যান্ডলার
  const handleSaveStatus = async () => {
    setIsUpdatingStatus(true);
    try {
      await updateSalaryProgressStatus(
        employee,
        currentCalMonth,
        currentCalYear,
        statusVal,
        statusDate || getTodayDateString(),
        statusNote
      );
      if (showToast) {
        showToast(`✓ ${employee.name}-এর ${currentCalMonth} মাসের বেতন স্ট্যাটাস সফলভাবে আপডেট হয়েছে!`);
      }
      setShowStatusPanel(false);
    } catch (err) {
      console.error(err);
      if (showToast) showToast('স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const statusBadgeInfo = (() => {
    switch (statusVal) {
      case 'calculated':
        return { label: 'হিসাব সম্পূর্ণ', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
      case 'ready':
        return { label: 'বেতন দেওয়ার জন্য প্রস্তুত', bg: 'bg-purple-100 text-purple-800 border-purple-300' };
      case 'disbursed':
        return { label: 'বেতন প্রদান করা সম্পূর্ণ', bg: 'bg-teal-100 text-teal-800 border-teal-300' };
      case 'due':
      case 'calculating':
      default:
        return { label: 'বাকী', bg: 'bg-rose-100 text-rose-800 border-rose-300' };
    }
  })();

  return (
    <div className="space-y-4 pt-2">
      {/* Screen Interactive Section (Hidden during print to prevent duplicate output) */}
      <div className="space-y-4 no-print">
        {/* Attendance Header & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-slate-50 rounded-xl border border-blue-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-black">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <span>হাজিরা, ওটি ও বেতন হিসাব ড্যাশবোর্ড</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                  Attendance & Payroll
                </span>
              </h4>
              <p className="text-[10px] text-slate-500">
                উপস্থিতি, লেট কর্তন, ওভারটাইম ধরন (সাধারণ ও শুক্রবার) ও নিট বেতন রিপোর্ট
              </p>
            </div>
          </div>

          {/* Filters & Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 outline-none cursor-pointer shadow-xs"
            >
              <option value="all">সর্বমোট (All Time)</option>
              {BENGALI_MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 outline-none cursor-pointer shadow-xs"
            >
              <option value="all">সকল বছর (All Years)</option>
              <option value={2027}>২০২৭</option>
              <option value={2026}>২০২৬</option>
              <option value={2025}>২০২৫</option>
              <option value={2024}>২০২৪</option>
            </select>

            {/* হিসাব করুন বাটন (Admin Calculate Button) */}
            <button
              type="button"
              onClick={handleCalculateSalary}
              disabled={isCalculating}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-50 ring-2 ring-emerald-400/40"
              title={`${currentCalMonth} ${currentCalYear} মাসের বেতন ও হাজিরা হিসাব সম্পূর্ণ করতে এখানে চাপুন`}
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-200" />
              <span>{isCalculating ? 'হিসাব হচ্ছে...' : 'হিসাব করুন'}</span>
            </button>

            {onEditSalary && (
              <button
                type="button"
                onClick={() => {
                  const targetM = selectedMonth === 'all' ? currentCalMonth : selectedMonth;
                  const targetY = currentCalYear;
                  const recToEdit: SalaryDisbursementRecord = matchedSalaryRecord
                    ? { ...matchedSalaryRecord }
                    : {
                        id: `sal_${employee.id}_${targetM}_${targetY}`,
                        employeeId: employee.id,
                        employeeName: employee.name,
                        workerId: employee.workerId,
                        designation: employee.designation,
                        department: employee.department || 'সাধারণ',
                        month: targetM,
                        year: targetY,
                        salary: payrollSummary.basicSalary,
                        presentDays: payrollSummary.presentDays,
                        totalDays: payrollSummary.totalOfficeDays || 26,
                        absentDays: payrollSummary.absentDays,
                        lateDays: payrollSummary.lateDays,
                        absentPenaltyDays: payrollSummary.absentPenaltyDays,
                        latePenaltyDays: payrollSummary.latePenaltyDays,
                        effectivePresentDays: payrollSummary.effectivePresentDays,
                        presentSalary: payrollSummary.presentSalary,
                        otHours: payrollSummary.totalOtHours,
                        otRate: payrollSummary.otRate,
                        otPay: payrollSummary.otPay,
                        bonus: payrollSummary.bonus,
                        advance: payrollSummary.advance,
                        deduction: payrollSummary.otherDeduction,
                        deductionReason: '',
                        netPayable: payrollSummary.netPayable,
                        paidAmount: 0,
                        dueAmount: payrollSummary.netPayable,
                        paymentMethod: 'cash',
                        paymentStatus: 'due',
                        progressStatus: 'due',
                        statusUpdatedAt: Date.now(),
                        statusUpdatedDate: new Date().toISOString().split('T')[0],
                        paidAt: Date.now(),
                        note: '',
                        isNewJoinerMidMonth: payrollSummary.isMidMonthJoiner,
                      };
                  onEditSalary(recToEdit);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition cursor-pointer active:scale-95"
                title="এই শ্রমিকের পে-স্লিপ ও বেতনের সকল তথ্য এডিট করুন"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>বেতন / স্লিপ এডিট</span>
              </button>
            )}

            {/* বেতন স্ট্যাটাস পরিবর্তন বাটন */}
            <button
              type="button"
              onClick={() => setShowStatusPanel(!showStatusPanel)}
              className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition cursor-pointer active:scale-95"
              title="তারিখ অনুযায়ী বেতনের অবস্থান ও স্ট্যাটাস আপডেট করুন"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{showStatusPanel ? 'স্ট্যাটাস বন্ধ' : 'বেতন স্ট্যাটাস'}</span>
            </button>

            {/* নোটিশ দিন বাটন */}
            <button
              type="button"
              onClick={() => setShowNoticeModal(true)}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition cursor-pointer active:scale-95"
              title="এই শ্রমিককে নোটিশ পাঠান"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>নোটিশ দিন</span>
            </button>

            {/* Send Detailed Salary to Telegram Bot Button */}
            <button
              type="button"
              onClick={handleSendSalaryToTelegram}
              disabled={isSendingTelegram}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95 disabled:opacity-60"
              title="এই শ্রমিকের বিস্তারিত বেতন, হাজিরা ও ওভারটাইম হিসাব টেলিগ্রাম বটে পাঠান"
            >
              {isSendingTelegram ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isSendingTelegram ? 'পাঠানো হচ্ছে...' : 'টেলিগ্রামে বেতন পাঠান'}</span>
            </button>

            {/* Salary-Only Statement Print Button */}
            <button
              type="button"
              onClick={handlePrintSalaryOnly}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-black text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95"
              title="দৈনিক হাজিরার লগ বাদ দিয়ে শুধু এই শ্রমিকের মাসিক বেতন ও ওভারটাইম হিসাবটুকু প্রিন্ট করুন"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>শুধু বেতন হিসাব প্রিন্ট</span>
            </button>

            {/* Individual A4 Attendance & Salary Print Button */}
            <button
              type="button"
              onClick={handlePrintIndividualAttendance}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95"
              title="এই শ্রমিকের মাসিক হাজিরা, ওভারটাইম ও বেতন হিসাবসহ পূর্ণাঙ্গ A4 শিট প্রিন্ট করুন"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>A4 হাজিরা ও বেতন প্রিন্ট</span>
            </button>

            {allowQuickMark && (
              <button
                type="button"
                onClick={() => setShowQuickMark(!showQuickMark)}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition cursor-pointer active:scale-95"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>{showQuickMark ? 'ফর্ম বন্ধ' : 'আজকের হাজিরা দিন'}</span>
              </button>
            )}
          </div>
        </div>

      {/* Salary Progress Status & Calculation Summary Card */}
      <div className="p-3.5 bg-gradient-to-r from-emerald-50/70 via-teal-50/50 to-slate-50 border border-emerald-200 rounded-2xl shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black">
              <DollarSign className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-xs text-slate-900">
                  বেতনের অবস্থান ({currentCalMonth} {currentCalYear}):
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${statusBadgeInfo.bg}`}>
                  {statusBadgeInfo.label}
                </span>
              </div>
              <p className="text-[10px] text-slate-500">
                আপডেট তারিখ: <span className="font-bold text-slate-700">{formatDateBn(statusDate)}</span>
                {matchedSalaryRecord?.note && ` • ${matchedSalaryRecord.note}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSendSalaryToTelegram}
              disabled={isSendingTelegram}
              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-60"
              title="এই শ্রমিকের বিস্তারিত বেতন, হাজিরা ও ওভারটাইম হিসাব টেলিগ্রাম বটে পাঠান"
            >
              {isSendingTelegram ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isSendingTelegram ? 'পাঠানো হচ্ছে...' : 'টেলিগ্রামে বেতন পাঠান'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintSalaryOnly}
              className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95"
              title="শুধু এই মাসের বেতন ও ওভারটাইমের হিসাব স্লিপ প্রিন্ট করুন"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>শুধু বেতন হিসাব প্রিন্ট</span>
            </button>

            <button
              type="button"
              onClick={handleCalculateSalary}
              disabled={isCalculating}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{isCalculating ? 'হিসাব সম্পন্ন হচ্ছে...' : 'হিসাব করুন (হিসাব সম্পূর্ণ)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStatusPanel(!showStatusPanel)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs transition cursor-pointer"
            >
              {showStatusPanel ? 'বাতিল' : 'স্ট্যাটাস পরিবর্তন'}
            </button>
          </div>
        </div>

        {/* Quick Numbers Bar + Overtime Type Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          <div className="p-2.5 bg-white rounded-xl border border-emerald-100">
            <span className="text-[10px] text-slate-500 block">মূল বেতন (Basic):</span>
            <span className="font-black text-slate-900 font-mono">
              ৳ {formatMoney(payrollSummary.basicSalary)}
            </span>
            <span className="text-[9.5px] text-slate-500 block mt-0.5">
              দৈনিক: ৳ {formatMoney(payrollSummary.dailyRate)}
            </span>
          </div>

          <div className="p-2.5 bg-white rounded-xl border border-emerald-100">
            <span className="text-[10px] text-slate-500 block">কার্যকর প্রদেয় দিন:</span>
            <span className="font-black text-emerald-800 font-mono">
              {toBengaliNumber(payrollSummary.effectivePresentDays)} / {toBengaliNumber(payrollSummary.totalOfficeDays)} দিন
            </span>
            <span className="text-[9.5px] text-slate-500 block mt-0.5">
              {payrollSummary.totalPenaltyDays > 0
                ? `কর্তন: -${toBengaliNumber(payrollSummary.totalPenaltyDays)} দিন (৩:১)`
                : `উপস্থিতি: ${toBengaliNumber(payrollSummary.presentDays)} দিন`}
            </span>
          </div>

          <div className="p-2.5 bg-white rounded-xl border border-indigo-100">
            <span className="text-[10px] text-slate-500 block">সাধারণ ওটি (Weekday):</span>
            <span className="font-black text-indigo-700 font-mono">
              {toBengaliNumber(payrollSummary.regularOtHours)} ঘণ্টা
            </span>
            <span className="text-[9.5px] text-indigo-600 font-bold block mt-0.5">
              ৳ {formatMoney(payrollSummary.regularOtPay)} ({toBengaliNumber(payrollSummary.regularOtDays)} দিন)
            </span>
          </div>

          <div className="p-2.5 bg-white rounded-xl border border-purple-100">
            <span className="text-[10px] text-slate-500 block">শুক্রবার ওটি (Friday):</span>
            <span className="font-black text-purple-700 font-mono">
              {toBengaliNumber(payrollSummary.fridayOtHours)} ঘণ্টা
            </span>
            <span className="text-[9.5px] text-purple-600 font-bold block mt-0.5">
              ৳ {formatMoney(payrollSummary.fridayOtPay)} ({toBengaliNumber(payrollSummary.fridayOtDays)} দিন)
            </span>
          </div>

          <div className="p-2.5 bg-white rounded-xl border border-emerald-100">
            <span className="text-[10px] text-slate-500 block">হাজিরা বোনাস:</span>
            <span className={`font-black font-mono ${payrollSummary.bonus > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {payrollSummary.bonus > 0 ? `৳ ${formatMoney(payrollSummary.bonus)}` : '৳ ০'}
            </span>
            <span className="text-[9.5px] text-slate-500 block mt-0.5">
              {payrollSummary.bonus > 0
                ? 'নিয়মিত বোনাস প্রাপ্ত'
                : payrollSummary.isMidMonthJoiner
                ? 'খণ্ডিত মাস (প্রযোজ্য নয়)'
                : 'অনুপস্থিতি / লেট'}
            </span>
          </div>

          <div className="p-2.5 bg-emerald-600 text-white rounded-xl border border-emerald-700 shadow-xs">
            <span className="text-[10px] text-emerald-100 block font-bold">নিট প্রদেয় বেতন:</span>
            <span className="font-black text-base font-mono">
              ৳ {formatMoney(payrollSummary.netPayable)}
            </span>
            <span className="text-[9.5px] text-emerald-100 block mt-0.5">
              মোট ওটি: {toBengaliNumber(payrollSummary.totalOtHours)} ঘ. (৳ {formatMoney(payrollSummary.otPay)})
            </span>
          </div>
        </div>

        {/* Status Edit Drawer */}
        {showStatusPanel && (
          <div className="p-3 bg-white rounded-xl border border-purple-200 space-y-2.5 animate-in fade-in duration-200">
            <div className="text-xs font-bold text-purple-950 pb-1 border-b border-purple-100 flex items-center justify-between">
              <span>{employee.name}-এর বেতন অবস্থান ও স্ট্যাটাস আপডেট করুন:</span>
              <span className="text-[11px] text-purple-700 font-medium">তারিখ অনুযায়ী স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-1">
                  নতুন স্ট্যাটাস নির্বাচন করুন:
                </label>
                <select
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value as SalaryProgressStatus)}
                  className="w-full p-2 border border-purple-300 rounded-xl bg-purple-50/50 font-bold text-slate-900 outline-none"
                >
                  <option value="due">বাকী</option>
                  <option value="calculated">হিসাব সম্পূর্ণ</option>
                  <option value="ready">বেতন দেওয়ার জন্য প্রস্তুত</option>
                  <option value="disbursed">বেতন প্রদান করা সম্পূর্ণ</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-1">
                  আপডেট তারিখ (তারিখ অনুযায়ী):
                </label>
                <input
                  type="date"
                  value={statusDate}
                  onChange={(e) => setStatusDate(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-xl font-medium outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 mb-1">
                  মন্তব্য / বিবরণী (ঐচ্ছিক):
                </label>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="যেমন: হিসাব যাচাই শেষে চূড়ান্ত করা হয়েছে"
                  className="w-full p-2 border border-slate-300 rounded-xl font-medium outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowStatusPanel(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleSaveStatus}
                disabled={isUpdatingStatus}
                className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition cursor-pointer active:scale-95 disabled:opacity-50"
              >
                {isUpdatingStatus ? 'আপডেট হচ্ছে...' : 'স্ট্যাটাস সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Mark Popover / Box */}
      {showQuickMark && (
        <div className="p-3.5 bg-blue-50/90 border border-blue-200 rounded-xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between text-xs font-black text-blue-950 pb-1 border-b border-blue-200">
            <span>আজকের হাজিরা ও টাইম এন্ট্রি ({formatDateBn(todayStr)})</span>
            <span className="text-[10px] font-normal text-blue-800">
              {employee.name} ({employee.workerId})
            </span>
          </div>

          {isFriday(todayStr) && (
            <div className="p-2 bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg text-xs font-bold flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <span>🕌 শুক্রবার সাপ্তাহিক বন্ধ: ডিউটি টাইম শুধু ওভারটাইম (OT) গণ্য হবে। দুপুর <b>১:০০টা থেকে ২:০০টা পর্যন্ত (১ ঘণ্টা)</b> নামাজের ও খাবারের বিরতি ওটি থেকে বাদ দিয়ে হিসাব করা হচ্ছে।</span>
              {quickInTime && quickOutTime && (() => {
                const inM = timeStringToMinutes(quickInTime);
                const outM = timeStringToMinutes(quickOutTime);
                if (inM !== null && outM !== null && outM > inM) {
                  const breakM = calculateFridayBreakDeductionMinutes(inM, outM);
                  if (breakM > 0) {
                    return (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-200 text-amber-950 border border-amber-300 shrink-0">
                        -১ঘ. বিরতি বাদ
                      </span>
                    );
                  }
                }
                return null;
              })()}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-slate-700 mb-1">স্ট্যাটাস:</label>
              {isFriday(todayStr) ? (
                <div className="p-2 bg-white border border-slate-300 rounded-lg font-bold text-indigo-800 text-xs">
                  🕌 শুক্রবার ওটি ডিউটি (শুধু ওটি)
                </div>
              ) : (
                <select
                  value={quickStatus}
                  onChange={(e) => setQuickStatus(e.target.value as any)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold"
                >
                  <option value="present">উপস্থিত</option>
                  <option value="late">লেট / বিলম্ব</option>
                  <option value="absent">অনুপস্থিত</option>
                  <option value="half_day">অর্ধ-দিবস</option>
                  <option value="leave">ছুটি</option>
                </select>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-700 mb-1">ইন টাইম (IN):</label>
              <input
                type="time"
                value={quickInTime}
                onFocus={(e) => {
                  if (!e.currentTarget.value) {
                    const def = DEFAULT_SHIFT_SETTINGS.standardInTime;
                    e.currentTarget.value = def;
                    setQuickInTime(def);
                    const effOut = quickOutTime || DEFAULT_SHIFT_SETTINGS.standardOutTime;
                    const metrics = calculateAttendanceMetrics(def, effOut, DEFAULT_SHIFT_SETTINGS, todayStr);
                    setQuickOtHours(metrics.otHours);
                  }
                }}
                onChange={(e) => {
                  const raw = e.target.value;
                  const val = !quickInTime && raw ? coerceTimePeriod(raw, 'AM') : raw;
                  setQuickInTime(val);
                  const effOut = quickOutTime || DEFAULT_SHIFT_SETTINGS.standardOutTime;
                  const metrics = calculateAttendanceMetrics(val, effOut, DEFAULT_SHIFT_SETTINGS, todayStr);
                  setQuickOtHours(metrics.otHours);
                }}
                className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-700 mb-1">আউট টাইম (OUT):</label>
              <input
                type="time"
                value={quickOutTime}
                onFocus={(e) => {
                  if (!e.currentTarget.value) {
                    const def = DEFAULT_SHIFT_SETTINGS.standardOutTime;
                    e.currentTarget.value = def;
                    setQuickOutTime(def);
                    const effIn = quickInTime || DEFAULT_SHIFT_SETTINGS.standardInTime;
                    const metrics = calculateAttendanceMetrics(effIn, def, DEFAULT_SHIFT_SETTINGS, todayStr);
                    setQuickOtHours(metrics.otHours);
                  }
                }}
                onChange={(e) => {
                  const raw = e.target.value;
                  const val = !quickOutTime && raw ? coerceTimePeriod(raw, 'PM') : raw;
                  setQuickOutTime(val);
                  const effIn = quickInTime || DEFAULT_SHIFT_SETTINGS.standardInTime;
                  const metrics = calculateAttendanceMetrics(effIn, val, DEFAULT_SHIFT_SETTINGS, todayStr);
                  setQuickOtHours(metrics.otHours);
                }}
                className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-bold text-indigo-900">ওটি ঘণ্টা (OT Hours):</label>
                <span className="text-[9px] text-indigo-600 font-semibold">{quickOtHours}h ওটি</span>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="16"
                  value={quickOtHours}
                  onChange={(e) => setQuickOtHours(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-16 p-2 bg-white border border-indigo-300 rounded-lg font-black text-indigo-900 text-center text-xs"
                />
                <button
                  type="button"
                  onClick={() => setQuickOtHours((prev) => Math.max(0, Math.round((prev + 1) * 10) / 10))}
                  className="px-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-[10px] border border-indigo-200 cursor-pointer"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => setQuickOtHours((prev) => Math.max(0, Math.round((prev + 2) * 10) / 10))}
                  className="px-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-[10px] border border-indigo-200 cursor-pointer"
                >
                  +2
                </button>
                <button
                  type="button"
                  onClick={() => setQuickOtHours((prev) => Math.max(0, Math.round((prev + 3) * 10) / 10))}
                  className="px-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-[10px] border border-indigo-200 cursor-pointer"
                >
                  +3
                </button>
              </div>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold text-slate-700 mb-1">মন্তব্য (ঐচ্ছিক):</label>
              <input
                type="text"
                placeholder="যেমন: বিশেষ ডিউটি, ৩ ঘণ্টা অতিরিক্ত কাজ ইত্যাদি"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                autoComplete="off"
                className="w-full p-2 bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowQuickMark(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-300 transition cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveQuickAttendance}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
            </button>
          </div>
        </div>
      )}

      {/* 6 Key Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
        {/* Factory Office Days */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
          <div className="text-[10px] font-bold text-slate-500 flex items-center justify-between">
            <span>কারখানার অফিস ডে</span>
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-lg font-black text-slate-800 mt-1">
            {toBengaliNumber(stats.totalOfficeDays || 26)} <span className="text-[10px] font-semibold text-slate-400">দিন</span>
          </div>
          <div className="text-[9px] text-slate-400 mt-0.5">
            মাসিক স্ট্যান্ডার্ড ২৬ কর্মদিবস
          </div>
        </div>

        {/* Present Days */}
        <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
          <div className="text-[10px] font-bold text-emerald-800 flex items-center justify-between">
            <span>মোট উপস্থিতি</span>
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg font-black text-emerald-700 mt-1">
            {toBengaliNumber(stats.presentCount)} <span className="text-[10px] font-semibold text-emerald-600">দিন</span>
          </div>
          <div className="text-[9px] font-bold text-emerald-700/80 mt-0.5">
            {stats.attendanceRate}% উপস্থিতির হার
          </div>
        </div>

        {/* Late Days */}
        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
          <div className="text-[10px] font-bold text-amber-800 flex items-center justify-between">
            <span>বিলম্ব / লেট</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-lg font-black text-amber-700 mt-1">
            {toBengaliNumber(stats.lateCount)} <span className="text-[10px] font-semibold text-amber-600">বার</span>
          </div>
          <div className="text-[9px] text-amber-700/80 mt-0.5">
            নির্ধারিত সময়ের পরে
          </div>
        </div>

        {/* Absent Days */}
        <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl">
          <div className="text-[10px] font-bold text-rose-800 flex items-center justify-between">
            <span>মোট অনুপস্থিতি</span>
            <UserX className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="text-lg font-black text-rose-700 mt-1">
            {toBengaliNumber(stats.absentCount)} <span className="text-[10px] font-semibold text-rose-600">দিন</span>
          </div>
          <div className="text-[9px] text-rose-700/80 mt-0.5">
            বেতন কর্তন প্রযোজ্য
          </div>
        </div>

        {/* Leave & Half-Days */}
        <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl">
          <div className="text-[10px] font-bold text-blue-800 flex items-center justify-between">
            <span>ছুটি ও হাফ-ডে</span>
            <Coffee className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-lg font-black text-blue-700 mt-1">
            {toBengaliNumber(stats.leaveCount + stats.halfDayCount)} <span className="text-[10px] font-semibold text-blue-600">দিন</span>
          </div>
          <div className="text-[9px] text-blue-700/80 mt-0.5">
            ছুটি: {toBengaliNumber(stats.leaveCount)}, হাফ: {toBengaliNumber(stats.halfDayCount)}
          </div>
        </div>

        {/* Total OT */}
        <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl">
          <div className="text-[10px] font-bold text-indigo-800 flex items-center justify-between">
            <span>অর্জিত ওভারটাইম</span>
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-lg font-black text-indigo-700 mt-1">
            {toBengaliNumber(stats.totalOtHours)} <span className="text-[10px] font-semibold text-indigo-600">ঘণ্টা</span>
          </div>
          <div className="text-[9px] text-indigo-700/80 mt-0.5">
            হার: {employee.otRate} টাকা/ঘণ্টা {stats.fridayOtHours && stats.fridayOtHours > 0 ? `• শুক্র ওটি: ${toBengaliNumber(stats.fridayOtHours)}ঘ.` : ''}
          </div>
        </div>
      </div>

      {/* In-Time & Out-Time History Log */}
      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="font-bold text-slate-800 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-slate-500" />
            <span>দৈনিক ইন-আউট টাইম ও উপস্থিতির হিস্ট্রি</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintIndividualAttendance}
              className="text-[11px] font-bold text-amber-800 hover:text-amber-900 flex items-center gap-1 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-300 cursor-pointer"
            >
              <Printer className="w-3 h-3" />
              <span>হাজিরা ও বেতন প্রিন্ট</span>
            </button>
            <span className="text-[10px] text-slate-500 font-semibold">
              {employeeLogs.length} টি রেকর্ড পাওয়া গেছে
            </span>
          </div>
        </div>

        <div className="max-h-60 overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/60 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
              <tr>
                <th className="p-2">তারিখ ও বার</th>
                <th className="p-2">স্ট্যাটাস</th>
                <th className="p-2">ইন টাইম</th>
                <th className="p-2">আউট টাইম</th>
                <th className="p-2">বিলম্ব / লেট</th>
                <th className="p-2">ওটি ঘণ্টা ও ধরন</th>
                <th className="p-2">মন্তব্য</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employeeLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    নির্বাচিত ফিল্টারে কোনো হাজিরার রেকর্ড পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                employeeLogs.map((log) => {
                  const badge = getAttendanceStatusBadge(log.status, log.date, log.otHours);
                  const dayName = getBengaliDayName(log.date);
                  const isFri = isFriday(log.date) || log.status === 'holiday';
                  const hasOt = Boolean(log.otHours && log.otHours > 0);
                  return (
                    <tr key={log.id} className={`hover:bg-slate-50/60 transition ${isFri ? 'bg-indigo-50/30' : ''}`}>
                      <td className="p-2 font-bold text-slate-800 whitespace-nowrap">
                        {formatDateBn(log.date)} {dayName ? <span className="text-[10px] text-slate-500 font-normal">({dayName})</span> : ''}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${badge.badgeClass}`}
                        >
                          <span className={`w-1 h-1 rounded-full ${badge.dotClass}`} />
                          {badge.label}
                        </span>
                      </td>
                      <td className="p-2 font-semibold text-slate-800 whitespace-nowrap">
                        {formatTime12h(log.inTime)}
                      </td>
                      <td className="p-2 font-semibold text-slate-800 whitespace-nowrap">
                        {formatTime12h(log.outTime)}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {!isFri && (log.isLate || log.lateMinutes) ? (
                          <span className="font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 text-[10px]">
                            {log.lateMinutes} মিনিট
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {hasOt ? (
                          <div className="inline-flex items-center gap-1">
                            <span className={`font-bold px-1.5 py-0.5 rounded border text-[10px] ${isFri ? 'text-purple-800 bg-purple-50 border-purple-200' : 'text-indigo-700 bg-indigo-50 border-indigo-200'}`}>
                              {log.otHours}h • {isFri ? 'শুক্রবার ওটি' : 'সাধারণ ওটি'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">০</span>
                        )}
                      </td>
                      <td className="p-2 text-slate-600 max-w-[140px] truncate text-[11px]">
                        {log.note || (isFri && log.otHours ? 'শুক্রবার ওটি ডিউটি' : '—')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {/* ======================================================== */}
      {/* INDIVIDUAL WORKER ATTENDANCE, OVERTIME & PAYROLL A4 SHEET */}
      {/* ======================================================== */}
      <div
        id="employeeIndividualAttendancePrintArea"
        ref={individualPrintRef}
        className="hidden print:block bg-white text-slate-900 p-4 font-sans max-w-4xl mx-auto"
      >
        {/* 1. Official Letterhead Header */}
        <div className="border-b-2 border-slate-900 pb-2.5 mb-3">
          <div className="flex items-start justify-between gap-3">
            {/* Period & Status Meta Box (TOP-LEFT) */}
            <div className="shrink-0 w-36 text-[9.5px] border border-slate-300 rounded p-1.5 bg-slate-50 space-y-0.5">
              <div>
                <span className="text-slate-500 block text-[8.5px]">হিসাবের মাস:</span>
                <span className="font-black text-slate-900">
                  {selectedMonth === 'all' ? 'সকল মাস' : `${selectedMonth} ${toBengaliNumber(selectedYear)}`}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[8.5px]">প্রিন্ট তারিখ:</span>
                <span className="font-bold text-slate-800">{formatDateBn(todayStr)}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[8.5px]">বেতন অবস্থা:</span>
                <span className="font-black text-emerald-800">{statusBadgeInfo.label}</span>
              </div>
            </div>

            {/* Factory Name & Title */}
            <div className="flex-1 text-center">
              <h1 className="text-lg font-black tracking-tight text-slate-950 uppercase leading-tight">
                {factory.name || 'টেক্স ওয়ার অ্যাপারেলস'}
              </h1>
              {factory.nameEn && (
                <div className="text-[9.5px] font-bold text-slate-700 uppercase">
                  {factory.nameEn}
                </div>
              )}
              <p className="text-[9.5px] text-slate-700 mt-0.5">
                {factory.address} • ফোন: {factory.phone}
              </p>
              <div className="mt-1.5 inline-block px-3.5 py-0.5 bg-slate-100 rounded border border-slate-400 font-black text-[11px] text-slate-900">
                শ্রমিকের মাসিক হাজিরা, ওভারটাইম ও বেতন হিসাব বিবরণী — {selectedMonth === 'all' ? 'সর্বমোট হিস্ট্রি' : `${selectedMonth} ${toBengaliNumber(selectedYear)}`}
              </div>
            </div>

            {/* Worker Photo (TOP-RIGHT) */}
            <div className="shrink-0">
              <div className="w-[64px] h-[76px] border border-slate-400 bg-slate-50 rounded overflow-hidden flex items-center justify-center">
                {employee.photoUrl ? (
                  <img
                    src={employee.photoUrl}
                    alt={employee.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[9px] font-bold text-slate-500 text-center px-1">
                    শ্রমিক ছবি
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Worker Identity & Wage Structure */}
        <table className="w-full text-[10px] border-collapse border border-slate-400 mb-3">
          <tbody>
            <tr className="bg-slate-50">
              <td className="border border-slate-300 p-1 font-bold text-slate-700 w-[16%]">শ্রমিকের নাম:</td>
              <td className="border border-slate-300 p-1 font-black text-slate-950 w-[34%]">{employee.name}</td>
              <td className="border border-slate-300 p-1 font-bold text-slate-700 w-[18%]">কার্ড / আইডি নং:</td>
              <td className="border border-slate-300 p-1 font-black text-slate-950 w-[32%]">{employee.workerId}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1 font-bold text-slate-700">পদবি ও সেকশন:</td>
              <td className="border border-slate-300 p-1 font-semibold text-slate-900">
                {employee.designation} ({employee.department || 'সাধারণ উৎপাদন'})
              </td>
              <td className="border border-slate-300 p-1 font-bold text-slate-700">যোগদানের তারিখ:</td>
              <td className="border border-slate-300 p-1 font-semibold text-slate-900">
                {formatDateBn(employee.joinDate)} • মোবা: {employee.mobile || '—'}
              </td>
            </tr>
            <tr className="bg-slate-50">
              <td className="border border-slate-300 p-1 font-bold text-slate-700">মূল মাসিক বেতন:</td>
              <td className="border border-slate-300 p-1 font-black text-slate-950">
                ৳ {formatMoney(payrollSummary.basicSalary)} টাকা (দৈনিক হার: ৳ {formatMoney(payrollSummary.dailyRate)})
              </td>
              <td className="border border-slate-300 p-1 font-bold text-slate-700">ওভারটাইম হার:</td>
              <td className="border border-slate-300 p-1 font-black text-indigo-900">
                ৳ {formatMoney(payrollSummary.otRate)} টাকা / ঘণ্টা
              </td>
            </tr>
          </tbody>
        </table>

        {/* 3. Attendance + Overtime Type Breakdown + Full Salary Statement */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          {/* Left Box: Attendance & Overtime Breakdown (কোনটা কোন ওভারটাইম) */}
          <table className="w-full text-[10px] border-collapse border border-slate-400">
            <thead>
              <tr>
                <th colSpan={2} className="border border-slate-400 p-1.5 text-left font-black text-slate-900 bg-slate-100">
                  ১. হাজিরা ও ওভারটাইম (OT) ধরনভিত্তিক বিশ্লেষণ
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">কারখানার কার্যদিবস / উপস্থিতি</td>
                <td className="border border-slate-300 p-1 text-right font-black text-emerald-800">
                  {toBengaliNumber(payrollSummary.presentDays)} / {toBengaliNumber(payrollSummary.totalOfficeDays)} দিন
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">অনুপস্থিতি / বিলম্ব (লেট)</td>
                <td className="border border-slate-300 p-1 text-right font-bold text-rose-700">
                  অনু: {toBengaliNumber(payrollSummary.absentDays)} দিন • লেট: {toBengaliNumber(payrollSummary.lateDays)} দিন
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">ছুটি / হাফ-ডে</td>
                <td className="border border-slate-300 p-1 text-right font-bold text-blue-800">
                  ছুটি: {toBengaliNumber(stats.leaveCount)} দিন • হাফ: {toBengaliNumber(stats.halfDayCount)} দিন
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">
                  সমন্বিত কর্তন (৩:১ বিধি) ও প্রদেয় দিন
                </td>
                <td className="border border-slate-300 p-1 text-right font-black text-slate-900">
                  {payrollSummary.isMidMonthJoiner
                    ? `${toBengaliNumber(payrollSummary.effectivePresentDays)} দিন (খণ্ডিত মাস)`
                    : `কর্তন: -${toBengaliNumber(payrollSummary.totalPenaltyDays)} দিন → প্রদেয়: ${toBengaliNumber(payrollSummary.effectivePresentDays)} দিন`}
                </td>
              </tr>
              <tr className="bg-indigo-50/50">
                <td className="border border-slate-300 p-1 font-bold text-indigo-950">
                  ক) সাধারণ দিনের ওটি ({toBengaliNumber(payrollSummary.regularOtDays)} দিন)
                </td>
                <td className="border border-slate-300 p-1 text-right font-black text-indigo-900">
                  {toBengaliNumber(payrollSummary.regularOtHours)} ঘ. × ৳{formatMoney(payrollSummary.otRate)} = ৳ {formatMoney(payrollSummary.regularOtPay)}
                </td>
              </tr>
              <tr className="bg-purple-50/50">
                <td className="border border-slate-300 p-1 font-bold text-purple-950">
                  খ) শুক্রবার ছুটির ওটি ({toBengaliNumber(payrollSummary.fridayOtDays)} দিন)
                </td>
                <td className="border border-slate-300 p-1 text-right font-black text-purple-900">
                  {toBengaliNumber(payrollSummary.fridayOtHours)} ঘ. × ৳{formatMoney(payrollSummary.otRate)} = ৳ {formatMoney(payrollSummary.fridayOtPay)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-black">
                <td className="border border-slate-400 p-1 text-slate-950">সর্বমোট ওভারটাইম (মোট ঘণ্টা ও টাকা)</td>
                <td className="border border-slate-400 p-1 text-right text-indigo-950">
                  {toBengaliNumber(payrollSummary.totalOtHours)} ঘণ্টা = ৳ {formatMoney(payrollSummary.otPay)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Right Box: Monthly Salary & Payable Calculation (মাসিক বেতন হিসাব বিবরণী) */}
          <table className="w-full text-[10px] border-collapse border border-slate-400">
            <thead>
              <tr>
                <th colSpan={2} className="border border-slate-400 p-1.5 text-left font-black text-slate-900 bg-slate-100">
                  ২. মাসিক বেতন ও মজুরি হিসাব (Payroll Summary)
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">মূল মাসিক বেতন (Basic Salary)</td>
                <td className="border border-slate-300 p-1 text-right font-bold text-slate-900">
                  ৳ {formatMoney(payrollSummary.basicSalary)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">
                  হাজিরার অর্জিত বেতন ({toBengaliNumber(payrollSummary.effectivePresentDays)} দিন × ৳{formatMoney(payrollSummary.dailyRate)})
                </td>
                <td className="border border-slate-300 p-1 text-right font-black text-slate-900">
                  ৳ {formatMoney(payrollSummary.presentSalary)}
                  {payrollSummary.attendanceCutAmount > 0 && (
                    <span className="block text-[8.5px] font-semibold text-rose-700">
                      (অনুপস্থিতি/লেট কর্তন: -৳ {formatMoney(payrollSummary.attendanceCutAmount)})
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">
                  মোট ওভারটাইম আয় (সাধারণ + শুক্রবার)
                </td>
                <td className="border border-slate-300 p-1 text-right font-black text-indigo-800">
                  + ৳ {formatMoney(payrollSummary.otPay)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">
                  হাজিরা বোনাস {payrollSummary.bonus > 0 ? '(নিয়মিত উপস্থিত)' : '(প্রযোজ্য নয়)'}
                </td>
                <td className={`border border-slate-300 p-1 text-right font-bold ${payrollSummary.bonus > 0 ? 'text-emerald-800' : 'text-slate-500'}`}>
                  + ৳ {formatMoney(payrollSummary.bonus)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1 font-semibold text-slate-700">
                  অগ্রিম গ্রহণ ও অন্যান্য কর্তন
                </td>
                <td className="border border-slate-300 p-1 text-right font-bold text-rose-700">
                  - ৳ {formatMoney(payrollSummary.advance + payrollSummary.otherDeduction)}
                </td>
              </tr>
              <tr className="bg-emerald-50">
                <td className="border border-slate-400 p-1.5 font-black text-emerald-950 text-[11px]">
                  সর্বমোট নিট প্রদেয় বেতন (Net Payable)
                </td>
                <td className="border border-slate-400 p-1.5 text-right font-black text-emerald-950 text-xs">
                  ৳ {formatMoney(payrollSummary.netPayable)} টাকা
                </td>
              </tr>
              <tr>
                <td colSpan={2} className="border border-slate-300 p-1 text-[8.5px] text-slate-600 bg-slate-50">
                  <b>হিসাবের ভিত্তি:</b> {payrollSummary.hasFinalizedRecord ? 'হিসাব চূড়ান্তকৃত (পে-রোল রেকর্ড অনুযায়ী)' : 'লাইভ হাজিরা ও ওটি অনুযায়ী স্বয়ংক্রিয় হিসাব'}
                  {payrollSummary.joinPolicy.policyNote ? ` • ${payrollSummary.joinPolicy.policyNote}` : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 4. Table of Daily Logs (Chronological 1 to 31) */}
        <div className="text-[10px] font-black text-slate-900 mb-1">
          ৩. দৈনিক হাজিরা, ইন-আউট টাইম ও ওভারটাইম ধরন লগ:
        </div>
        <table className="w-full text-[9.5px] text-left border-collapse border border-slate-400 mb-4">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-300 p-1 text-center w-7">ক্র.</th>
              <th className="border border-slate-300 p-1">তারিখ ও বার</th>
              <th className="border border-slate-300 p-1 text-center">হাজিরা স্ট্যাটাস</th>
              <th className="border border-slate-300 p-1 text-center">ইন টাইম</th>
              <th className="border border-slate-300 p-1 text-center">আউট টাইম</th>
              <th className="border border-slate-300 p-1 text-center">বিলম্ব (লেট)</th>
              <th className="border border-slate-300 p-1 text-center">ওটি ঘণ্টা ও ধরন</th>
              <th className="border border-slate-300 p-1">মন্তব্য</th>
            </tr>
          </thead>
          <tbody>
            {chronologicalLogs.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-4 text-center text-slate-500">
                  নির্বাচিত সময়কালে কোনো হাজিরার রেকর্ড পাওয়া যায়নি
                </td>
              </tr>
            ) : (
              chronologicalLogs.map((log, idx) => {
                const badge = getAttendanceStatusBadge(log.status, log.date, log.otHours);
                const dayName = getBengaliDayName(log.date);
                const isFri = isFriday(log.date) || log.status === 'holiday';
                const otVal = Number(log.otHours || 0);
                return (
                  <tr key={log.id} className={isFri ? 'bg-purple-50/40' : ''}>
                    <td className="border border-slate-300 p-1 text-center font-bold">{toBengaliNumber(idx + 1)}</td>
                    <td className="border border-slate-300 p-1 font-bold whitespace-nowrap">
                      {formatDateBn(log.date)} {dayName ? `(${dayName})` : ''}
                    </td>
                    <td className="border border-slate-300 p-1 text-center font-bold">
                      {badge.label}
                    </td>
                    <td className="border border-slate-300 p-1 text-center font-semibold">
                      {formatTime12h(log.inTime)}
                    </td>
                    <td className="border border-slate-300 p-1 text-center font-semibold">
                      {formatTime12h(log.outTime)}
                    </td>
                    <td className="border border-slate-300 p-1 text-center">
                      {!isFri && (log.isLate || log.lateMinutes) ? `${toBengaliNumber(log.lateMinutes || 0)} মিনিট` : '—'}
                    </td>
                    <td className="border border-slate-300 p-1 text-center font-bold text-indigo-900">
                      {otVal > 0 ? `${toBengaliNumber(otVal)} ঘ. (${isFri ? 'শুক্রবার ওটি' : 'সাধারণ ওটি'})` : '০'}
                    </td>
                    <td className="border border-slate-300 p-1 text-slate-700 text-[9px]">
                      {log.note || (isFri && otVal > 0 ? 'শুক্রবার বিশেষ ওটি (১টা-২টা বিরতি বাদ)' : '—')}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-black text-slate-950">
              <td colSpan={2} className="border border-slate-400 p-1 text-right">মোট সারসংক্ষেপ:</td>
              <td className="border border-slate-400 p-1 text-center">
                উপ: {toBengaliNumber(payrollSummary.presentDays)} | অনু: {toBengaliNumber(payrollSummary.absentDays)}
              </td>
              <td colSpan={2} className="border border-slate-400 p-1 text-center">
                প্রদেয় দিন: {toBengaliNumber(payrollSummary.effectivePresentDays)} দিন
              </td>
              <td className="border border-slate-400 p-1 text-center">
                লেট: {toBengaliNumber(payrollSummary.lateDays)} দিন
              </td>
              <td className="border border-slate-400 p-1 text-center text-indigo-950">
                সাধা: {toBengaliNumber(payrollSummary.regularOtHours)}ঘ + শুক্র: {toBengaliNumber(payrollSummary.fridayOtHours)}ঘ = {toBengaliNumber(payrollSummary.totalOtHours)} ঘ.
              </td>
              <td className="border border-slate-400 p-1 text-right text-emerald-900">
                মোট প্রদেয়: ৳ {formatMoney(payrollSummary.netPayable)}
              </td>
            </tr>
          </tfoot>
        </table>

        {/* 5. Official Signatures */}
        <div className="grid grid-cols-4 gap-6 pt-8 text-center text-[10px] font-bold text-slate-800">
          <div className="border-t border-slate-700 pt-1">
            শ্রমিকের স্বাক্ষর
          </div>
          <div className="border-t border-slate-700 pt-1">
            লাইন সুপারভাইজার
          </div>
          <div className="border-t border-slate-700 pt-1">
            হিসাব ও পে-রোল শাখা
          </div>
          <div className="border-t border-slate-700 pt-1">
            কারখানা কর্তৃপক্ষ / এইচআর
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SALARY-ONLY STATEMENT / PAYSLIP A4 PRINT AREA            */}
      {/* (Kept strictly hidden so full-profile print doesn't duplicate; */}
      {/*  printed directly via handlePrintSalaryOnly using innerHTML) */}
      {/* ======================================================== */}
      <div
        id="employeeSalaryOnlyPrintArea"
        ref={salaryOnlyPrintRef}
        className="hidden bg-white text-slate-900 p-5 font-sans max-w-3xl mx-auto"
      >
        {/* 1. Official Factory Letterhead */}
        <div className="border-b-2 border-slate-900 pb-3 mb-4">
          <div className="flex items-start justify-between gap-3">
            {/* Statement Meta Box (TOP-LEFT) */}
            <div className="shrink-0 w-40 text-[10px] border border-slate-300 rounded p-2 bg-slate-50 space-y-1">
              <div>
                <span className="text-slate-500 block text-[9px]">বেতন মাস ও বছর:</span>
                <span className="font-black text-slate-950">
                  {selectedMonth === 'all' ? 'সকল মাস' : `${selectedMonth} ${toBengaliNumber(selectedYear)}`}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[9px]">প্রিন্ট তারিখ:</span>
                <span className="font-bold text-slate-800">{formatDateBn(todayStr)}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[9px]">বেতন অবস্থা:</span>
                <span className="font-black text-emerald-800">{statusBadgeInfo.label}</span>
              </div>
            </div>

            {/* Factory Details & Document Title */}
            <div className="flex-1 text-center">
              <h1 className="text-xl font-black tracking-tight text-slate-950 uppercase leading-tight">
                {factory.name || 'টেক্স ওয়ার অ্যাপারেলস'}
              </h1>
              {factory.nameEn && (
                <div className="text-[10px] font-bold text-slate-700 uppercase">
                  {factory.nameEn}
                </div>
              )}
              <p className="text-[10px] text-slate-700 mt-0.5">
                {factory.address} • ফোন: {factory.phone}
              </p>
              <div className="mt-2 inline-block px-4 py-1 bg-slate-100 rounded border border-slate-400 font-black text-xs text-slate-950">
                মাসিক বেতন ও ওভারটাইম হিসাব বিবরণী (Salary Statement) — {selectedMonth === 'all' ? 'সর্বমোট' : `${selectedMonth} ${toBengaliNumber(selectedYear)}`}
              </div>
            </div>

            {/* Worker Photo (TOP-RIGHT) */}
            <div className="shrink-0">
              <div className="w-[68px] h-[80px] border border-slate-400 bg-slate-50 rounded overflow-hidden flex items-center justify-center">
                {employee.photoUrl ? (
                  <img
                    src={employee.photoUrl}
                    alt={employee.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[9px] font-bold text-slate-500 text-center px-1">
                    শ্রমিক ছবি
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Worker Identity & Wage Structure */}
        <div className="text-[10.5px] font-black text-slate-900 mb-1">
          ১. শ্রমিকের পরিচিতি ও বেতন কাঠামো:
        </div>
        <table className="w-full text-[10.5px] border-collapse border border-slate-400 mb-4">
          <tbody>
            <tr className="bg-slate-50">
              <td className="border border-slate-300 p-1.5 font-bold text-slate-700 w-[18%]">শ্রমিকের নাম:</td>
              <td className="border border-slate-300 p-1.5 font-black text-slate-950 w-[32%]">{employee.name}</td>
              <td className="border border-slate-300 p-1.5 font-bold text-slate-700 w-[18%]">কার্ড / আইডি নং:</td>
              <td className="border border-slate-300 p-1.5 font-black text-slate-950 w-[32%]">{employee.workerId}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 font-bold text-slate-700">পদবি ও সেকশন:</td>
              <td className="border border-slate-300 p-1.5 font-semibold text-slate-900">
                {employee.designation} ({employee.department || 'সাধারণ উৎপাদন'})
              </td>
              <td className="border border-slate-300 p-1.5 font-bold text-slate-700">যোগদানের তারিখ:</td>
              <td className="border border-slate-300 p-1.5 font-semibold text-slate-900">
                {formatDateBn(employee.joinDate)} • মোবা: {employee.mobile || '—'}
              </td>
            </tr>
            <tr className="bg-slate-50">
              <td className="border border-slate-300 p-1.5 font-bold text-slate-700">মূল মাসিক বেতন:</td>
              <td className="border border-slate-300 p-1.5 font-black text-slate-950">
                ৳ {formatMoney(payrollSummary.basicSalary)} টাকা (দৈনিক হার: ৳ {formatMoney(payrollSummary.dailyRate)})
              </td>
              <td className="border border-slate-300 p-1.5 font-bold text-slate-700">ওভারটাইম রেট:</td>
              <td className="border border-slate-300 p-1.5 font-black text-indigo-900">
                ৳ {formatMoney(payrollSummary.otRate)} টাকা / ঘণ্টা
              </td>
            </tr>
          </tbody>
        </table>

        {/* 3. Attendance Summary & Overtime Type Breakdown */}
        <div className="text-[10.5px] font-black text-slate-900 mb-1">
          ২. হাজিরা সারসংক্ষেপ ও ওভারটাইম (OT) ধরনভিত্তিক বিবরণ:
        </div>
        <table className="w-full text-[10.5px] border-collapse border border-slate-400 mb-4">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-400 p-1.5 text-center">কার্যদিবস</th>
              <th className="border border-slate-400 p-1.5 text-center">মোট উপস্থিতি</th>
              <th className="border border-slate-400 p-1.5 text-center">অনুপস্থিতি</th>
              <th className="border border-slate-400 p-1.5 text-center">বিলম্ব / লেট</th>
              <th className="border border-slate-400 p-1.5 text-center">৩:১ কর্তন দিন</th>
              <th className="border border-slate-400 p-1.5 text-center">কার্যকর প্রদেয় দিন</th>
              <th className="border border-slate-400 p-1.5 text-center">ছুটি / হাফ-ডে</th>
            </tr>
          </thead>
          <tbody>
            <tr className="text-center font-black">
              <td className="border border-slate-300 p-1.5">{toBengaliNumber(payrollSummary.totalOfficeDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-emerald-800">{toBengaliNumber(payrollSummary.presentDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-rose-700">{toBengaliNumber(payrollSummary.absentDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-amber-800">{toBengaliNumber(payrollSummary.lateDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-rose-800">
                {payrollSummary.isMidMonthJoiner ? '০ দিন (নতুন)' : `-${toBengaliNumber(payrollSummary.totalPenaltyDays)} দিন`}
              </td>
              <td className="border border-slate-300 p-1.5 text-slate-950 bg-emerald-50">{toBengaliNumber(payrollSummary.effectivePresentDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-blue-800">{toBengaliNumber(stats.leaveCount + stats.halfDayCount)} দিন</td>
            </tr>
          </tbody>
        </table>

        {/* Overtime Breakdown Sub-Table */}
        <table className="w-full text-[10.5px] border-collapse border border-slate-400 mb-4">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-400 p-1.5 text-left">ওভারটাইমের ধরন (OT Type)</th>
              <th className="border border-slate-400 p-1.5 text-center">মোট দিন</th>
              <th className="border border-slate-400 p-1.5 text-center">মোট ঘণ্টা</th>
              <th className="border border-slate-400 p-1.5 text-right">ঘণ্টা হার</th>
              <th className="border border-slate-400 p-1.5 text-right">মোট ওটি টাকা</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 p-1.5 font-bold text-indigo-950">ক) সাধারণ কর্মদিবসের ওভারটাইম (Regular Weekday OT)</td>
              <td className="border border-slate-300 p-1.5 text-center font-semibold">{toBengaliNumber(payrollSummary.regularOtDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-center font-black">{toBengaliNumber(payrollSummary.regularOtHours)} ঘণ্টা</td>
              <td className="border border-slate-300 p-1.5 text-right">৳ {formatMoney(payrollSummary.otRate)}</td>
              <td className="border border-slate-300 p-1.5 text-right font-black text-indigo-900">৳ {formatMoney(payrollSummary.regularOtPay)}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 font-bold text-purple-950">খ) শুক্রবার / সাপ্তাহিক ছুটির ওভারটাইম (Friday OT — ১টা-২টা বিরতি বাদ)</td>
              <td className="border border-slate-300 p-1.5 text-center font-semibold">{toBengaliNumber(payrollSummary.fridayOtDays)} দিন</td>
              <td className="border border-slate-300 p-1.5 text-center font-black">{toBengaliNumber(payrollSummary.fridayOtHours)} ঘণ্টা</td>
              <td className="border border-slate-300 p-1.5 text-right">৳ {formatMoney(payrollSummary.otRate)}</td>
              <td className="border border-slate-300 p-1.5 text-right font-black text-purple-900">৳ {formatMoney(payrollSummary.fridayOtPay)}</td>
            </tr>
            <tr className="bg-slate-100 font-black">
              <td className="border border-slate-400 p-1.5 text-slate-950">সর্বমোট ওভারটাইম (Total Overtime)</td>
              <td className="border border-slate-400 p-1.5 text-center">{toBengaliNumber(payrollSummary.regularOtDays + payrollSummary.fridayOtDays)} দিন</td>
              <td className="border border-slate-400 p-1.5 text-center text-indigo-950">{toBengaliNumber(payrollSummary.totalOtHours)} ঘণ্টা</td>
              <td className="border border-slate-400 p-1.5 text-right">৳ {formatMoney(payrollSummary.otRate)}</td>
              <td className="border border-slate-400 p-1.5 text-right text-indigo-950">৳ {formatMoney(payrollSummary.otPay)}</td>
            </tr>
          </tbody>
        </table>

        {/* 4. Detailed Salary & Net Payable Ledger */}
        <div className="text-[10.5px] font-black text-slate-900 mb-1">
          ৩. বিস্তারিত বেতন, বোনাস ও কর্তন হিসাব (Final Salary Calculation):
        </div>
        <table className="w-full text-[11px] border-collapse border border-slate-400 mb-4">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-400 p-1.5 text-center w-10">ক্র.</th>
              <th className="border border-slate-400 p-1.5 text-left">বিবরণ (Particulars)</th>
              <th className="border border-slate-400 p-1.5 text-left">হিসাবের ব্যাখ্যা</th>
              <th className="border border-slate-400 p-1.5 text-right w-36">টাকার পরিমাণ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 p-1.5 text-center font-bold">১</td>
              <td className="border border-slate-300 p-1.5 font-bold text-slate-800">মূল মাসিক বেতন (Basic Salary)</td>
              <td className="border border-slate-300 p-1.5 text-slate-600 text-[10px]">
                মাসিক স্ট্যান্ডার্ড {toBengaliNumber(payrollSummary.totalOfficeDays)} কর্মদিবস (দৈনিক ৳ {formatMoney(payrollSummary.dailyRate)})
              </td>
              <td className="border border-slate-300 p-1.5 text-right font-bold text-slate-800">৳ {formatMoney(payrollSummary.basicSalary)}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 text-center font-bold">২</td>
              <td className="border border-slate-300 p-1.5 font-bold text-slate-900">কার্যকর হাজিরার অর্জিত বেতন</td>
              <td className="border border-slate-300 p-1.5 text-slate-700 text-[10px]">
                {toBengaliNumber(payrollSummary.effectivePresentDays)} দিন × ৳ {formatMoney(payrollSummary.dailyRate)}
                {payrollSummary.attendanceCutAmount > 0 ? ` (অনুপস্থিতি/লেট বাবদ কর্তন: -৳ ${formatMoney(payrollSummary.attendanceCutAmount)})` : ' (পূর্ণ উপস্থিত)'}
              </td>
              <td className="border border-slate-300 p-1.5 text-right font-black text-slate-950">৳ {formatMoney(payrollSummary.presentSalary)}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 text-center font-bold">৩</td>
              <td className="border border-slate-300 p-1.5 font-bold text-indigo-950">সাধারণ ওভারটাইম আয়</td>
              <td className="border border-slate-300 p-1.5 text-slate-700 text-[10px]">
                {toBengaliNumber(payrollSummary.regularOtHours)} ঘণ্টা × ৳ {formatMoney(payrollSummary.otRate)}
              </td>
              <td className="border border-slate-300 p-1.5 text-right font-bold text-indigo-900">+ ৳ {formatMoney(payrollSummary.regularOtPay)}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 text-center font-bold">৪</td>
              <td className="border border-slate-300 p-1.5 font-bold text-purple-950">শুক্রবার ওভারটাইম আয়</td>
              <td className="border border-slate-300 p-1.5 text-slate-700 text-[10px]">
                {toBengaliNumber(payrollSummary.fridayOtHours)} ঘণ্টা × ৳ {formatMoney(payrollSummary.otRate)}
              </td>
              <td className="border border-slate-300 p-1.5 text-right font-bold text-purple-900">+ ৳ {formatMoney(payrollSummary.fridayOtPay)}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 text-center font-bold">৫</td>
              <td className="border border-slate-300 p-1.5 font-bold text-emerald-900">হাজিরা বোনাস (Attendance Bonus)</td>
              <td className="border border-slate-300 p-1.5 text-slate-700 text-[10px]">
                {payrollSummary.bonus > 0
                  ? 'মাসে কোনো অনুপস্থিতি বা লেট না থাকায় বোনাস প্রাপ্য'
                  : payrollSummary.isMidMonthJoiner
                  ? 'খণ্ডিত মাসে যোগদানের কারণে বোনাস প্রযোজ্য নয়'
                  : 'অনুপস্থিতি / লেট থাকায় বোনাস প্রযোজ্য নয়'}
              </td>
              <td className={`border border-slate-300 p-1.5 text-right font-bold ${payrollSummary.bonus > 0 ? 'text-emerald-800' : 'text-slate-500'}`}>
                + ৳ {formatMoney(payrollSummary.bonus)}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 p-1.5 text-center font-bold">৬</td>
              <td className="border border-slate-300 p-1.5 font-bold text-rose-800">অগ্রিম ও অন্যান্য কর্তন (Advance / Deduction)</td>
              <td className="border border-slate-300 p-1.5 text-slate-700 text-[10px]">
                অগ্রিম: ৳ {formatMoney(payrollSummary.advance)} | অন্যান্য কর্তন: ৳ {formatMoney(payrollSummary.otherDeduction)}
              </td>
              <td className="border border-slate-300 p-1.5 text-right font-bold text-rose-700">
                - ৳ {formatMoney(payrollSummary.advance + payrollSummary.otherDeduction)}
              </td>
            </tr>
            <tr className="bg-emerald-50">
              <td colSpan={3} className="border border-slate-400 p-2 font-black text-emerald-950 text-xs text-right">
                সর্বমোট নিট প্রদেয় বেতন (Total Net Payable Salary):
              </td>
              <td className="border border-slate-400 p-2 text-right font-black text-emerald-950 text-sm">
                ৳ {formatMoney(payrollSummary.netPayable)} টাকা
              </td>
            </tr>
          </tbody>
        </table>

        {/* Footnote & Policy Summary */}
        <div className="p-2 bg-slate-50 border border-slate-300 rounded text-[9.5px] text-slate-700 mb-6 space-y-0.5">
          <div>
            <b>হিসাবের ধরন:</b> {payrollSummary.hasFinalizedRecord ? 'হিসাব চূড়ান্তকৃত (পে-রোল রেকর্ড অনুযায়ী)' : 'লাইভ হাজিরা ও ওভারটাইম অনুযায়ী হিসাব'} • <b>বেতন স্ট্যাটাস:</b> {statusBadgeInfo.label} (আপডেট তারিখ: {formatDateBn(statusDate)})
          </div>
          {payrollSummary.joinPolicy.policyNote && (
            <div>
              <b>বিশেষ নীতি:</b> {payrollSummary.joinPolicy.policyNote}
            </div>
          )}
          <div>
            <b>কারখানা নিয়ম:</b> প্রতি ৩ দিন লেট বা অনুপস্থিতিতে ১ দিন হাজিরা কর্তন এবং শুক্রবারে ১ ঘণ্টা বিরতি বাদে সম্পূর্ণ কর্মঘণ্টা ওভারটাইম হিসেবে গণ্য।
          </div>
        </div>

        {/* 5. Official Signatures */}
        <div className="grid grid-cols-3 gap-8 pt-10 text-center text-[10.5px] font-bold text-slate-800">
          <div className="border-t border-slate-700 pt-1.5">
            শ্রমিকের স্বাক্ষর ও প্রাপ্তি স্বীকার
          </div>
          <div className="border-t border-slate-700 pt-1.5">
            হিসাব ও পে-রোল শাখা
          </div>
          <div className="border-t border-slate-700 pt-1.5">
            কারখানা প্রধান / অনুমোদিত স্বাক্ষর
          </div>
        </div>
      </div>

      {/* Worker Notice Modal (শ্রমিককে ব্যক্তিগত বা সকল শ্রমিকের নোটিশ প্রেরণ) */}
      <WorkerNoticeModal
        isOpen={showNoticeModal}
        onClose={() => setShowNoticeModal(false)}
        employees={[employee]}
        initialSelectedEmployee={employee}
        showToast={showToast || (() => {})}
      />
    </div>
  );
};
