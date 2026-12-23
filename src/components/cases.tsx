'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { useCases, useParties, useDelays, useSessions, useJudicialBodies, useLawyers, useTasks, createCase, updateCase, deleteCase as apiDeleteCase, createParty, updateParty as apiUpdateParty, deleteParty as apiDeleteParty, createDelay, updateDelay as apiUpdateDelay, deleteDelay as apiDeleteDelay, createJudicialBody, createArchive } from '@/lib/api';
import { mutate } from 'swr';
import { formatCurrency, CASE_NATURES, CASE_STATUSES, LITIGATION_STAGES, PARTY_ROLES, JUDICIAL_CHAMBERS, WILAYAS, JUDICIARY_TYPES, ORDINARY_COURT_LEVELS, ADMIN_COURT_LEVELS, CHAMBER_NUMBERS, formatDate } from '@/lib/constants';
import { CasePrintButton } from '@/components/case-print';
import { CaseAnnouncementButton } from '@/components/case-announcement';
import { CaseMarkdownExportButton } from '@/components/case-markdown-export';
import { SelectWithCustom } from '@/components/ui/select-with-custom';
import { ComboboxInput } from '@/components/ui/combobox-input';
import { DuplicateAlert, findDuplicateCaseNumbers, findDuplicatePartyNames } from '@/components/ui/duplicate-alert';
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DateDisplay, toDateInputValue } from '@/components/ui/date-display';
import {
  TASK_TYPE_LABELS, PRIORITY_LABELS, STATUS_LABELS as TASK_STATUS_LABELS,
  TASK_TYPE_COLORS, PRIORITY_COLORS,
  getTaskUrgency, daysRemaining, URGENCY_COLORS, URGENCY_LABELS,
} from '@/lib/tasks';
import { ListChecks, Gavel as GavelIcon } from 'lucide-react';
import { createTask, updateTask, deleteTask } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Archive,
  ChevronRight,
  X,
  UserPlus,
  Building2,
  Clock,
  Wallet,
  Phone,
  Trophy,
  XCircle,
  AlertTriangle,
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================
interface PartyType {
  id: number;
  caseId: number;
  role?: string;
  side?: string;
  name?: string;
  phone?: string;
  phone2?: string;
  address?: string;
  wilaya?: number;
  nationalId?: string;
  contactNotes?: string;
  lawyerName?: string;
  lawyerPhone?: string;
  totalFees?: number;
  paidAmount?: number;
  createdAt: string;
  updatedAt: string;
}

interface DelayType {
  id: number;
  caseId: number;
  delayDate?: string;
  reason?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface SessionType {
  id: number;
  caseId?: number;
  caseNumber?: string;
  date?: string;
  time?: string;
  court?: string;
  chamber?: string;
  roomNumber?: string;
  notes?: string;
  status?: string;
  result?: string;
  createdAt: string;
  updatedAt: string;
}

interface CaseType {
  id: number;
  caseNumber?: string;
  subject?: string;
  caseNature?: string;
  litigationStage?: string;
  origCaseNumber?: string;
  customStage?: string;
  status?: string;
  wilayaId?: number;
  judiciaryType?: string;
  courtLevel?: string;
  courtId?: number;
  chamber?: string;
  chamberNumber?: number;
  councilName?: string;
  courtName?: string;
  totalFees?: number;
  paidAmount?: number;
  registrationDate?: string;
  firstSessionDate?: string;
  delibDate?: string;
  judgmentDate?: string;
  barPhone?: string;
  lawyer?: string;
  notes?: string;
  judgment?: string;
  caseResult?: string | null; // 'won' | 'lost' | null
  createdAt: string;
  updatedAt: string;
  parties?: PartyType[];
  delays?: DelayType[];
  sessions?: SessionType[];
}

interface JudicialBodyType {
  id: number;
  name: string;
  type: string;
  wilayaId?: number;
  parentCouncilId?: number;
  chambers?: string;
  phones?: string;
}

// Status border colors for case cards
const STATUS_BORDER_COLORS: Record<string, string> = {
  'جارية': 'border-r-emerald-500',
  'مؤرشفة': 'border-r-slate-400 dark:border-r-slate-600',
  'للجدولة': 'border-r-amber-500',
  'مفصول فيها': 'border-r-primary',
};

// لغة ألوان موحّدة لحالات القضية: جارية زمردي، للجدولة كهرماني، مفصول فيها كحلي، مؤرشفة رمادي مزرقّ
const STATUS_BADGE_COLORS: Record<string, string> = {
  'جارية': 'border border-emerald-300/70 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  'للجدولة': 'border border-amber-300/70 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  'مفصول فيها': 'border border-primary/25 bg-primary/10 text-primary dark:border-primary/40 dark:bg-primary/20',
  'مؤرشفة': 'border border-slate-300/70 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400',
};

interface PartyRow {
  id: string;
  role?: string;
  side?: string;
  name?: string;
  phone?: string;
  lawyerName?: string;
  lawyerPhone?: string;
  totalFees?: number;
  paidAmount?: number;
}

interface DelayRow {
  id: string;
  delayDate?: string;
  reason?: string;
  notes?: string;
}

const emptyParty = (): PartyRow => ({
  id: crypto.randomUUID(),
});

const emptyDelay = (): DelayRow => ({
  id: crypto.randomUUID(),
});

function CasesSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24 rounded-full" />
        <Skeleton className="h-9 w-48 rounded-xl" />
      </div>
      <div className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 w-full sm:w-40 rounded-xl" />
        <Skeleton className="h-11 w-full sm:w-40 rounded-xl" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="overflow-hidden border-r-[5px] border-r-gold/40 shadow-card">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-3/4" />
                  <div className="flex gap-3">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <div className="space-y-2 shrink-0">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function Cases({ preset }: { preset?: 'complaints' }) {
  const { selectedCaseId, setSelectedCaseId } = useAppStore();
  const [view, setView] = useState<'list' | 'detail' | 'form'>('list');
  const [editingCase, setEditingCase] = useState<CaseType | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [cumulativeMode, setCumulativeMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState<number | null>(null);
  const [deletePartyConfirm, setDeletePartyConfirm] = useState<number | null>(null);

  // حوار إنشاء هيئة قضائية جديدة
  const [showNewCourtDialog, setShowNewCourtDialog] = useState(false);
  const [newCourtData, setNewCourtData] = useState<Partial<JudicialBodyType>>({});

  // فلاتر
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterNature, setFilterNature] = useState<string>(preset === 'complaints' ? 'شكوى' : 'all');
  const [filterStage, setFilterStage] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'active' | 'archived' | 'pending'>('active');

  // بيانات النموذج
  const [formData, setFormData] = useState<Partial<CaseType>>({});
  const [parties, setParties] = useState<PartyRow[]>([emptyParty()]);
  const [delays, setDelays] = useState<DelayRow[]>([]);
  const [caseDuplicateWarning, setCaseDuplicateWarning] = useState<any[] | null>(null);
  const [forceSaveCase, setForceSaveCase] = useState(false);

  const { cases, isLoading: casesLoading } = useCases();
  const { parties: allParties } = useParties();
  const { delays: allDelays } = useDelays();
  const { judicialBodies, isLoading: bodiesLoading } = useJudicialBodies();
  const { sessions: allSessions } = useSessions();
  const { lawyers } = useLawyers();
  const { tasks: allTasks } = useTasks();

  // قائمة أسماء المحامين للاكمال التراكمي
  const lawyerNameSuggestions = useMemo(() => {
    const names = new Set<string>();
    lawyers?.forEach((l: any) => { if (l.name?.trim()) names.add(l.name.trim()); });
    // إضافة أسماء محامي الأطراف من القضايا
    allParties?.forEach((p: any) => { if (p.lawyerName?.trim()) names.add(p.lawyerName.trim()); });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [lawyers, allParties]);

  // خريطة المحامين حسب الاسم للبحث السريع
  const lawyerByNameMap = useMemo(() => {
    const map: Record<string, any> = {};
    lawyers?.forEach((l: any) => {
      if (l.name?.trim()) {
        map[l.name.trim().toLowerCase()] = l;
      }
    });
    return map;
  }, [lawyers]);

  // خريطة أرقام هواتف محامي الأطراف من القضايا السابقة
  const partyLawyerPhoneMap = useMemo(() => {
    const map: Record<string, string> = {};
    allParties?.forEach((p: any) => {
      if (p.lawyerName?.trim() && p.lawyerPhone?.trim()) {
        map[p.lawyerName.trim().toLowerCase()] = p.lawyerPhone.trim();
      }
    });
    return map;
  }, [allParties]);

  // خريطة هواتف الأطراف من القضايا السابقة
  const partyPhoneMap = useMemo(() => {
    const map: Record<string, string> = {};
    allParties?.forEach((p: any) => {
      if (p.name?.trim() && p.phone?.trim()) {
        map[p.name.trim().toLowerCase()] = p.phone.trim();
      }
    });
    return map;
  }, [allParties]);

  // كشف تكرار رقم القضية أثناء الكتابة
  const caseNumberDuplicates = useMemo(() => {
    if (!formData.caseNumber?.trim() || editingCase?.id) return [];
    return findDuplicateCaseNumbers(formData.caseNumber || '', cases || [], editingCase?.id);
  }, [formData.caseNumber, cases, editingCase]);

  // كشف تكرار أسماء الأطراف داخل نفس القضية
  const partyNameDuplicates = useMemo(() => {
    return findDuplicatePartyNames(parties);
  }, [parties]);

  // الهيئات القضائية المفلترة حسب النوع والولاية
  const filteredBodies = useMemo(() => {
    if (!judicialBodies) return [];
    let bodies = [...judicialBodies];
    if (formData.judiciaryType === 'supreme') {
      bodies = bodies.filter(b => b.type === 'supreme');
    } else if (formData.judiciaryType === 'ordinary') {
      if (formData.courtLevel === 'council') {
        bodies = bodies.filter(b => b.type === 'council');
      } else if (formData.courtLevel === 'court') {
        bodies = bodies.filter(b => b.type === 'court');
      } else {
        bodies = bodies.filter(b => b.type === 'council' || b.type === 'court');
      }
    } else if (formData.judiciaryType === 'admin') {
      if (formData.courtLevel === 'admin_appeal') {
        bodies = bodies.filter(b => b.type === 'admin_appeal');
      } else if (formData.courtLevel === 'admin_first') {
        bodies = bodies.filter(b => b.type === 'admin_first');
      } else {
        bodies = bodies.filter(b => ['admin_appeal', 'admin_first'].includes(b.type));
      }
    } else if (formData.judiciaryType === 'commercial') {
      bodies = bodies.filter(b => b.type === 'commercial');
    }
    if (formData.wilayaId) {
      bodies = bodies.filter(b => b.wilayaId === formData.wilayaId);
    }
    return bodies;
  }, [judicialBodies, formData.judiciaryType, formData.courtLevel, formData.wilayaId]);

  // الغرف المتاحة من الهيئة المختارة
  const availableChambers = useMemo(() => {
    if (!formData.courtId || !judicialBodies) return JUDICIAL_CHAMBERS;
    const body = judicialBodies.find(b => b.id === formData.courtId);
    if (!body || !body.chambers) return JUDICIAL_CHAMBERS;
    try {
      const parsed = JSON.parse(body.chambers) as { name: string; number: number | null }[];
      if (parsed.length > 0) {
        return parsed.map(ch => ch.number && ch.number > 0 ? `${ch.name} رقم ${String(ch.number).padStart(2, '0')}` : ch.name);
      }
    } catch { /* fallback */ }
    return JUDICIAL_CHAMBERS;
  }, [formData.courtId, judicialBodies]);

  // عند اختيار قضية من المتجر
  React.useEffect(() => {
    if (selectedCaseId) {
      setView('detail');
    }
  }, [selectedCaseId]);

  // أنواع القضايا الموجودة فعلياً في قاعدة بيانات المكتب فقط
  const existingCaseNatures = useMemo(() => {
    const values = new Map<string, number>();
    (cases || []).forEach((item) => {
      const nature = typeof item.caseNature === 'string' ? item.caseNature.trim() : '';
      if (nature) values.set(nature, (values.get(nature) || 0) + 1);
    });
    return Array.from(values.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value, 'ar'));
  }, [cases]);

  // مراحل التقاضي المسجلة فعلياً في ملفات المكتب فقط
  const existingLitigationStages = useMemo(() => {
    const values = new Map<string, number>();
    (cases || []).forEach((item) => {
      const stage = typeof item.litigationStage === 'string' ? item.litigationStage.trim() : '';
      if (stage) values.set(stage, (values.get(stage) || 0) + 1);
    });
    return Array.from(values.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value, 'ar'));
  }, [cases]);

  // تصفية القضايا
  const filteredCases = useMemo(() => {
    if (!cases) return [];
    return cases.filter((c) => {
      // فلتر التبويب
      let matchTab = false;
      if (activeTab === 'active')   matchTab = c.status === 'جارية';
      if (activeTab === 'archived') matchTab = c.status === 'مؤرشفة' || c.status === 'مفصول فيها';
      if (activeTab === 'pending')  matchTab = c.status === 'للجدولة' || !c.caseNumber;

      const matchSearch = !searchTerm ||
        c.caseNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.courtName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.councilName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        allParties?.some((p: any) => p.caseId === c.id && p.name?.toLowerCase().includes(searchTerm.toLowerCase()));
      const currentNature = typeof c.caseNature === 'string' ? c.caseNature.trim() : '';
      const matchNature = filterNature === 'all' || currentNature === filterNature;
      const currentStage = typeof c.litigationStage === 'string' ? c.litigationStage.trim() : '';
      const matchStage = filterStage === 'all' || currentStage === filterStage;
      return matchTab && matchSearch && matchNature && matchStage;
    });
  }, [cases, allParties, searchTerm, activeTab, filterNature, filterStage]);

  // أقرب تأجيل قادم لكل قضية (للبطاقة والترتيب)
  const nextDelayByCase = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const map = new Map<number, any>();
    (allDelays || []).forEach((d: any) => {
      if (!d.caseId || !d.delayDate) return;
      const date = new Date(d.delayDate);
      if (Number.isNaN(date.getTime()) || date < today) return;
      const current = map.get(d.caseId);
      if (!current || date.getTime() < new Date(current.delayDate).getTime()) map.set(d.caseId, d);
    });
    return map;
  }, [allDelays]);

  // عدد القضايا لكل حالة (للفلاتر)
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    cases?.forEach((c) => {
      if (c.status) {
        counts[c.status] = (counts[c.status] || 0) + 1;
      }
    });
    return counts;
  }, [cases]);

  const selectedCase = cases?.find((c) => c.id === selectedCaseId);
  const caseParties = selectedCase?.parties?.length
    ? selectedCase.parties
    : allParties?.filter((p) => p.caseId === selectedCaseId);
  const caseDelays = selectedCase?.delays?.length
    ? selectedCase.delays
    : allDelays?.filter((d) => d.caseId === selectedCaseId);
  const caseSessions = selectedCase?.sessions?.length
    ? selectedCase.sessions
    : allSessions?.filter((s) => s.caseId === selectedCaseId);

  function resetForm() {
    setFormData({});
    setParties([emptyParty()]);
    setDelays([]);
    setEditingCase(null);
    setCaseDuplicateWarning(null);
    setForceSaveCase(false);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
    setCumulativeMode(false);
  }

  function openEditForm(c: CaseType) {
    setEditingCase(c);
    setFormData({ ...c });

    // تحميل الأطراف
    const cParties = c.parties?.length
      ? c.parties
      : allParties?.filter((p) => p.caseId === c.id) || [];
    if (cParties.length > 0) {
      setParties(cParties.map((p) => ({
        id: String(p.id),
        role: p.role,
        side: p.side,
        name: p.name,
        phone: p.phone,
        lawyerName: p.lawyerName,
        lawyerPhone: p.lawyerPhone,
        totalFees: (p as any).totalFees || 0,
        paidAmount: (p as any).paidAmount || 0,
      })));
    } else {
      setParties([emptyParty()]);
    }

    // تحميل التأجيلات
    const cDelays = c.delays?.length
      ? c.delays
      : allDelays?.filter((d) => d.caseId === c.id) || [];
    if (cDelays.length > 0) {
      setDelays(cDelays.map((d) => ({
        id: String(d.id),
        delayDate: d.delayDate,
        reason: d.reason,
        notes: d.notes,
      })));
    } else {
      setDelays([]);
    }

    setShowForm(true);
    setCumulativeMode(false);
  }

  async function saveCase(force = false) {
    try {
    // تنظيف البيانات من الحقول العلاقية قبل الإرسال
    const { parties: _p, delays: _d, sessions: _s, payments: _pay, archives: _a, createdAt: _ca, updatedAt: _ua, ...cleanFormData } = formData as any;

    // كشف تكرار رقم القضية (فقط عند الإضافة)
    if (!editingCase?.id && !forceSaveCase && !force) {
      const dupes = findDuplicateCaseNumbers(formData.caseNumber || '', cases || [], editingCase?.id);
      if (dupes.length > 0) {
        setCaseDuplicateWarning(dupes);
        return;
      }
    }

    if (editingCase?.id) {
      // تحديث قضية
      // كشف تغيير نتيجة القضية لإشعار المستخدم بالمهام التلقائية
      const previousResult = editingCase.caseResult;
      const newResult = cleanFormData.caseResult;
      const resultChanged = newResult && newResult !== previousResult && (newResult === 'won' || newResult === 'lost');

      await updateCase(editingCase.id, {
        ...cleanFormData,
        updatedAt: new Date().toISOString(),
      });

      // إشعار المستخدم بإنشاء المهام التلقائية
      if (resultChanged) {
        const resultLabel = newResult === 'won' ? 'ربحت' : 'خسرت';
        const taskCount = newResult === 'won' ? 2 : 5; // سحب الحكم + متابعة
        toast.success(`تم إنشاء ${taskCount} مهام تلقائية بعد تحديد نتيجة القضية (${resultLabel})`, {
          description: 'سحب الحكم ومهام المتابعة أُضيفت لنظام المهام المستعجلة',
          duration: 6000,
        });
        // تحديث قائمة المهام
        await mutate('/api/tasks');
      }

      // فرق ذكي للأطراف: تحديث الموجودة، إنشاء الجديدة، حذف المحذوفة
      // Keep existing parties attached to the case being edited, even when the
      // edit dialog was opened from a list card rather than the detail view.
      const existingParties = editingCase.parties?.length
        ? editingCase.parties
        : (allParties || []).filter((party) => party.caseId === editingCase.id);
      // خريطة الأطراف القديمة: id رقمي → PartyType
      const existingById = new Map<number, PartyType>();
      existingParties.forEach((p) => { if (p.id) existingById.set(p.id, p); });

      // تحديد الأطراف المرسلة: لها id رقمي (موجودة) أو UUID فقط (جديدة)
      const isNumericId = (id: string) => /^\d+$/.test(id);

      const partiesToUpdate: { row: PartyRow; existing: PartyType }[] = [];
      const partiesToCreate: PartyRow[] = [];
      const updatedExistingIds = new Set<number>();

      for (const row of parties) {
        if (!row.name && !row.role) continue; // تجاهل الأسطر الفارغة
        if (isNumericId(row.id)) {
          const numericId = parseInt(row.id, 10);
          const existing = existingById.get(numericId);
          if (existing) {
            partiesToUpdate.push({ row, existing });
            updatedExistingIds.add(numericId);
          } else {
            // id رقمي لكن غير موجود → إنشاء جديد
            partiesToCreate.push(row);
          }
        } else {
          // UUID فقط → طرف جديد
          partiesToCreate.push(row);
        }
      }

      // الأطراف المحذوفة: موجودة قديماً ولم تُحدَّث
      const partiesToDelete = existingParties.filter(
        (p) => p.id && !updatedExistingIds.has(p.id)
      );

      // تنفيذ العمليات
      for (const { row, existing } of partiesToUpdate) {
        await apiUpdateParty(existing.id, {
          caseId: editingCase.id,
          role: row.role,
          side: row.side,
          name: row.name,
          phone: row.phone,
          lawyerName: row.lawyerName,
          lawyerPhone: row.lawyerPhone,
          totalFees: (row.side || 'for') === 'for' ? (row.totalFees || 0) : 0,
          paidAmount: (row.side || 'for') === 'for' ? (row.paidAmount || 0) : 0,
          updatedAt: new Date().toISOString(),
        });
      }
      for (const row of partiesToCreate) {
        await createParty({
          caseId: editingCase.id,
          role: row.role,
          side: row.side,
          name: row.name,
          phone: row.phone,
          lawyerName: row.lawyerName,
          lawyerPhone: row.lawyerPhone,
          totalFees: (row.side || 'for') === 'for' ? (row.totalFees || 0) : 0,
          paidAmount: (row.side || 'for') === 'for' ? (row.paidAmount || 0) : 0,
        });
      }
      for (const p of partiesToDelete) {
        await apiDeleteParty(p.id);
      }

      // فرق ذكي للتأجيلات: نفس المنطق
      const existingDelays = caseDelays || [];
      const existingDelaysById = new Map<number, DelayType>();
      existingDelays.forEach((d) => { if (d.id) existingDelaysById.set(d.id, d); });

      const delaysToUpdate: { row: DelayRow; existing: DelayType }[] = [];
      const delaysToCreate: DelayRow[] = [];
      const updatedDelayIds = new Set<number>();
      for (const row of delays) {
        if (!row.delayDate && !row.reason) continue;
        if (isNumericId(row.id)) {
          const numericId = parseInt(row.id, 10);
          const existing = existingDelaysById.get(numericId);
          if (existing) {
            delaysToUpdate.push({ row, existing });
            updatedDelayIds.add(numericId);
          } else {
            delaysToCreate.push(row);
          }
        } else {
          delaysToCreate.push(row);
        }
      }

      const delaysToDelete = existingDelays.filter(
        (d) => d.id && !updatedDelayIds.has(d.id)
      );

      for (const { row, existing } of delaysToUpdate) {
        await apiUpdateDelay(existing.id, {
          caseId: editingCase.id,
          delayDate: row.delayDate,
          reason: row.reason,
          notes: row.notes,
          updatedAt: new Date().toISOString(),
        });
      }
      for (const row of delaysToCreate) {
        await createDelay({
          caseId: editingCase.id,
          delayDate: row.delayDate,
          reason: row.reason,
          notes: row.notes,
        });
      }
      for (const d of delaysToDelete) {
        await apiDeleteDelay(d.id);
      }

      // تحديث cache التأجيلات صراحة لضمان ظهورها في لوحة التحكم
      await mutate('/api/delays');

      toast.success('تم تحديث القضية بنجاح');
      setShowForm(false);
      resetForm();
    } else {
      // إضافة قضية جديدة
      const result = await createCase({
        ...cleanFormData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      const caseId = result.id;

      // إضافة الأطراف المسجلة في القضية
      for (const party of parties) {
        if (party.name || party.role) {
          await createParty({
            caseId,
            role: party.role,
            side: party.side,
            name: party.name,
            phone: party.phone,
            lawyerName: party.lawyerName,
            lawyerPhone: party.lawyerPhone,
            totalFees: (party.side || 'for') === 'for' ? (party.totalFees || 0) : 0,
            paidAmount: (party.side || 'for') === 'for' ? (party.paidAmount || 0) : 0,
          });
        }
      }

      // إضافة التأجيلات
      for (const delay of delays) {
        if (delay.delayDate || delay.reason) {
          await createDelay({
            caseId,
            delayDate: delay.delayDate,
            reason: delay.reason,
            notes: delay.notes,
          });
        }
      }

      // تحديث cache التأجيلات صراحة لضمان ظهورها في لوحة التحكم
      await mutate('/api/delays');

      toast.success('تم إضافة القضية بنجاح');

      if (cumulativeMode) {
        // الادخال التراكمي - إبقاء النموذج مفتوح
        resetForm();
      } else {
        setShowForm(false);
        resetForm();
      }
    }
    } catch (error) {
      console.error('Save case error:', error);
      toast.error('فشل في حفظ القضية');
    }
  }

  async function handleDeleteParty(id: number) {
    try {
      await apiDeleteParty(id);
      setDeletePartyConfirm(null);
      toast.success('تم حذف الطرف');
    } catch (error) {
      console.error('Delete party error:', error);
      toast.error('فشل في حذف الطرف');
    }
  }

  async function saveNewCourt() {
    if (!newCourtData.name) {
      toast.error('اسم الهيئة مطلوب');
      return;
    }
    try {
      const result = await createJudicialBody({
        name: newCourtData.name!,
        type: newCourtData.type || formData.courtLevel || '',
        wilayaId: newCourtData.wilayaId,
      });
      const bodyType = newCourtData.type || formData.courtLevel || '';
      setFormData({
        ...formData,
        courtId: result.id,
        courtName: newCourtData.name!,
        councilName: bodyType === 'council' ? newCourtData.name! : formData.councilName,
        chamber: '',
      });
      setNewCourtData({});
      setShowNewCourtDialog(false);
      toast.success('تم إضافة الهيئة القضائية بنجاح');
    } catch (error) {
      console.error('Save new court error:', error);
      toast.error('فشل في إضافة الهيئة القضائية');
    }
  }

  async function handleDeleteCase(id: number) {
    try {
      await apiDeleteCase(id);
      if (selectedCaseId === id) {
        setSelectedCaseId(null);
        setView('list');
      }
      setDeleteConfirm(null);
      toast.success('تم حذف القضية');
    } catch (error) {
      console.error('Delete case error:', error);
      toast.error('فشل في حذف القضية');
    }
  }

  async function archiveCase(id: number) {
    try {
      const c = cases?.find((ca) => ca.id === id);
      if (!c) return;

      const cParties = c.parties?.length
        ? c.parties
        : allParties?.filter((p) => p.caseId === id) || [];
      const cDelays = c.delays?.length
        ? c.delays
        : allDelays?.filter((d) => d.caseId === id) || [];

      await createArchive({
        caseId: id,
        caseData: JSON.stringify({ ...c, parties: cParties, delays: cDelays }),
        archiveDate: new Date().toISOString(),
        reason: 'أرشفة',
      });

      await updateCase(id, { status: 'مؤرشفة', updatedAt: new Date().toISOString() });
      setArchiveConfirm(null);
      toast.success('تم أرشفة القضية');
    } catch (error) {
      console.error('Archive case error:', error);
      toast.error('فشل في أرشفة القضية');
    }
  }

  // Loading state
  if (casesLoading || bodiesLoading) {
    return <CasesSkeleton />;
  }

  const remaining = (selectedCase?.totalFees || 0) - (selectedCase?.paidAmount || 0);

  return (
    <>
      {/* ========================================================================
          عرض التفاصيل
          ======================================================================== */}
      {view === 'detail' && selectedCase ? (
        <div className="space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Button variant="ghost" size="sm" onClick={() => { setView('list'); setSelectedCaseId(null); }} className="touch-target rounded-xl text-muted-foreground hover:bg-gold/10 hover:text-foreground">
            <ChevronRight className="w-4 h-4 ml-1" />
            العودة للقائمة
          </Button>
        </div>

        <Card className="relative overflow-hidden border-gold/30 shadow-card before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-gold before:content-['']">
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-gold"><span className="h-px w-6 bg-gold" aria-hidden="true" />بطاقة ملف القضية</p>
                <h2 className="mt-1.5 break-words font-display text-2xl font-bold leading-snug tracking-tight text-foreground tabular-nums sm:text-3xl">{selectedCase.caseNumber || 'قضية دون رقم'}</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{selectedCase.subject || 'لم يُسجل موضوع القضية بعد'}</p>
              </div>
              <Badge className={STATUS_BADGE_COLORS[selectedCase.status || ''] || ''}>{selectedCase.status || 'الحالة غير محددة'}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3 shadow-soft">
                <p className="text-xs text-muted-foreground">طبيعة القضية</p>
                <p className="mt-1 text-sm font-semibold">{selectedCase.caseNature || '—'}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3 shadow-soft">
                <p className="text-xs text-muted-foreground">مرحلة التقاضي</p>
                <p className="mt-1 text-sm font-semibold">{selectedCase.litigationStage || '—'}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3 shadow-soft">
                <p className="text-xs text-muted-foreground">الأطراف المسجلة</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">{(caseParties || []).length.toLocaleString('ar-DZ')}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3 shadow-soft">
                <p className="text-xs text-muted-foreground">الجلسات المسجلة</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">{(caseSessions || []).length.toLocaleString('ar-DZ')}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3 text-sm">
              <span className="text-muted-foreground">الجهة القضائية: <strong className="font-semibold text-foreground">{[selectedCase.councilName, selectedCase.courtName].filter(Boolean).join(' — ') || 'غير محددة'}</strong></span>
              <span className="text-muted-foreground">المتبقي من الأتعاب: <strong className="font-semibold tabular-nums text-foreground">{formatCurrency(remaining)}</strong></span>
            </div>
            {(selectedCase.judgment?.trim() || selectedCase.caseResult) &&
              (selectedCase.status === 'جارية' || selectedCase.status === 'للجدولة') && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 shadow-soft dark:border-amber-800 dark:bg-amber-950/30">
                  <p className="text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200">
                    تم تسجيل منطوق حكم أو نتيجة لهذه القضية بينما حالتها ما زالت «{selectedCase.status}».
                  </p>
                  <Button
                    size="sm"
                    className="h-8 bg-amber-600 hover:bg-amber-700 text-white text-xs"
                    onClick={async () => {
                      try {
                        await updateCase(selectedCase.id, { status: 'مفصول فيها' });
                        toast.success('تم تحديث حالة القضية إلى «مفصول فيها»');
                      } catch {
                        toast.error('فشل في تحديث حالة القضية');
                      }
                    }}
                  >
                    تحديث الحالة إلى «مفصول فيها»
                  </Button>
                </div>
              )}
          </CardContent>
        </Card>

        {/* أطراف النزاع */}
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2.5 font-display text-lg font-bold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-inset ring-gold/25"><UserPlus className="h-4 w-4" /></span>
              أطراف النزاع
            </CardTitle>
          </CardHeader>
          <CardContent>
            {caseParties && caseParties.length > 0 ? (
              <div className="space-y-2">
                {caseParties.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border border-border/70 bg-card p-3 shadow-soft transition duration-200 hover:border-gold/50 hover:shadow-card motion-safe:hover:-translate-y-px">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold">{p.name || '—'}</span>
                        <Badge variant="outline" className="text-xs">{p.role || 'الصفة غير محددة'}</Badge>
                        {p.side && (
                          <Badge className={`text-xs ${
                            p.side === 'for'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          }`}>
                            {p.side === 'for' ? 'في حقه' : 'ضده'}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                        {p.phone && <span>هاتف: {p.phone}</span>}
                        {p.phone2 && <span>هاتف إضافي: {p.phone2}</span>}
                        {p.address && <span>العنوان: {p.address}</span>}
                        {p.lawyerName && <span>محامي: {p.lawyerName}</span>}
                        {p.lawyerPhone && <span>هاتف المحامي: {p.lawyerPhone}</span>}
                      </div>
                    </div>
                    {caseParties.length > 1 && p.id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeletePartyConfirm(p.id!)}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-gold/30 bg-gold/5 px-4 py-6 text-center text-sm text-muted-foreground">لا توجد أطراف مسجلة</p>
            )}
          </CardContent>
        </Card>

        {/* المعلومات الأساسية */}
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="inline-flex items-center rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-1 font-mono text-base font-bold tabular-nums text-foreground">{selectedCase.caseNumber || '—'}</CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className={`${STATUS_BADGE_COLORS[selectedCase.status || ''] || ''}`}>
                  {selectedCase.status}
                </Badge>
                <CasePrintButton
                  caseData={selectedCase}
                  parties={caseParties || []}
                  delays={caseDelays || []}
                  sessions={caseSessions || []}
                  courtPhones={judicialBodies?.find(b => b.id === selectedCase.courtId)?.phones}
                />
                
                <CaseAnnouncementButton
                  caseData={selectedCase}
                  parties={caseParties || []}
                />
                <CaseMarkdownExportButton caseId={selectedCase.id} tasks={allTasks || []} />
                <Button variant="outline" size="sm" onClick={() => openEditForm(selectedCase)} className="touch-target">
                  <Pencil className="w-3 h-3 ml-1" />
                  تعديل
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm font-semibold">{selectedCase.subject || '—'}</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
              <DetailField label="طبيعة القضية" value={selectedCase.caseNature} />
              <DetailField label="مرحلة التقاضي" value={selectedCase.litigationStage} />
              <DetailField label="رقم القضية الأصلية" value={selectedCase.origCaseNumber} />
              <DetailField label="الحالة الإجرائية" value={selectedCase.status} />
              <div className="col-span-2 md:col-span-3 mt-1">
                <Separator />
                <p className="mb-1 mt-3 flex items-center gap-2 font-display text-base font-bold text-primary"><span className="h-4 w-1 rounded-full bg-gold" aria-hidden="true" />الجهة القضائية المختصة</p>
              </div>
              <DetailField label="نوع القضاء" value={selectedCase.judiciaryType} />
              <DetailField label="مستوى / درجة التقاضي" value={selectedCase.courtLevel} />
              <DetailField label="الولاية" value={WILAYAS.find(w => w.code === selectedCase.wilayaId)?.name} />
              <DetailField label="المجلس" value={selectedCase.councilName} />
              <DetailField label="المحكمة" value={selectedCase.courtName} />
              <DetailField label="الغرفة/القسم" value={selectedCase.chamber} />
              {(() => {
                const courtBody = judicialBodies?.find(b => b.id === selectedCase.courtId);
                const courtPhones = courtBody?.phones ? (() => { try { const p = JSON.parse(courtBody.phones); return Array.isArray(p) ? p.filter((x: string) => x.trim()) : []; } catch { return []; } })() : [];
                return courtPhones.length > 0 ? <DetailField label="هاتف المحكمة" value={courtPhones.join(' / ')} /> : null;
              })()}
              <DetailField label="هاتف قاعة المحامين" value={selectedCase.barPhone} />
              {selectedCase.caseResult && (
                <div className="col-span-2 md:col-span-3">
                  {selectedCase.caseResult === 'won' ? (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-900/20">
                      <Trophy className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">ربحت القضية</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-900/20">
                      <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                      <span className="text-sm font-bold text-red-700 dark:text-red-400">خسرت القضية</span>
                    </div>
                  )}
                  {/* مؤشر المهام التلقائية */}
                  {(() => {
                    const autoTasks = (allTasks || []).filter((t: any) => t.relatedCaseId === selectedCase.id && t.sourceType === 'judgment');
                    const pendingTasks = autoTasks.filter((t: any) => t.status !== 'completed');
                    if (pendingTasks.length > 0) {
                      return (
                        <div className="mt-2 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-900/20">
                          <ListChecks className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          <span className="text-sm text-amber-700 dark:text-amber-400">
                            {pendingTasks.length} مهام تلقائية قيد الإنجاز (سحب الحكم ومهام المتابعة)
                          </span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              )}
              <DetailField label="تاريخ التسجيل" value={<DateDisplay value={selectedCase.registrationDate as any} />} />
              <DetailField label="أول جلسة" value={<DateDisplay value={selectedCase.firstSessionDate as any} />} />
              <DetailField label="تاريخ المداولة" value={<DateDisplay value={selectedCase.delibDate as any} />} />
              {(() => {
                const candidates = [
                  ...(selectedCase.firstSessionDate ? [{ date: selectedCase.firstSessionDate, label: 'أول جلسة' }] : []),
                  ...(selectedCase.delibDate ? [{ date: selectedCase.delibDate, label: 'المداولة' }] : []),
                  ...(selectedCase.judgmentDate ? [{ date: selectedCase.judgmentDate, label: 'الحكم' }] : []),
                  ...(allDelays || []).filter((item: any) => item.caseId === selectedCase.id && item.delayDate).map((item: any) => ({ date: item.delayDate, label: 'التأجيل' })),
                  ...(allSessions || []).filter((item: any) => item.caseId === selectedCase.id && item.date).map((item: any) => ({ date: item.date, label: 'الجلسة' })),
                ];
                const latest = candidates.filter((item) => !Number.isNaN(new Date(item.date).getTime())).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
                return latest ? <div className="col-span-2 md:col-span-3 mt-2 rounded-2xl border border-red-200 bg-red-50 p-4 shadow-soft text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><div className="text-xs font-bold">أحدث تاريخ في القضية — {latest.label}</div><div className="mt-1 font-display text-2xl font-bold tabular-nums"><DateDisplay value={latest.date as any} /></div></div> : null;
              })()}
            </div>

            {/* منطوق الحكم */}
            {selectedCase.judgment && (
              <>
                <Separator />
                <div>
                  <Label className="text-xs text-muted-foreground">منطوق الحكم</Label>
                  <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-border/60 bg-muted/40 p-3.5 text-sm leading-relaxed">{selectedCase.judgment}</p>
                </div>
              </>
            )}

            {/* ملاحظات */}
            {selectedCase.notes && (
              <div>
                <Label className="text-xs text-muted-foreground">ملاحظات</Label>
                <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-border/60 bg-muted/40 p-3.5 text-sm leading-relaxed">{selectedCase.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* الخط الزمني الموحد للقضية والآجال */}
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2.5 font-display text-lg font-bold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-inset ring-gold/25"><Clock className="h-4 w-4" /></span>
              الخط الزمني والإجراءات والآجال
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const relatedTasks = (allTasks || []).filter((task: any) => task.relatedCaseId === selectedCase.id);
              const events: Array<{ id: string; date: string; title: string; detail?: string; kind: 'case' | 'session' | 'delay' | 'deadline' | 'task'; status?: string }> = [];
              const add = (id: string, date: any, title: string, detail?: string, kind: 'case' | 'session' | 'delay' | 'deadline' | 'task' = 'case', status?: string) => {
                if (date && !Number.isNaN(new Date(date).getTime())) events.push({ id, date, title, detail, kind, status });
              };

              add('registration', selectedCase.registrationDate, 'تسجيل القضية', undefined, 'case');
              add('first-session', selectedCase.firstSessionDate, 'أول جلسة', undefined, 'session');
              add('deliberation', selectedCase.delibDate, 'المداولة', undefined, 'case');
              add('judgment', selectedCase.judgmentDate, 'صدور الحكم', selectedCase.judgment || undefined, 'case');
              (caseSessions || []).forEach((item: any) => add(`session-${item.id}`, item.date, 'جلسة', [item.time, item.court, item.chamber, item.result, item.notes].filter(Boolean).join(' — '), 'session', item.status));
              (caseDelays || []).forEach((item: any) => add(`delay-${item.id}`, item.delayDate, 'تأجيل', [item.reason, item.notes].filter(Boolean).join(' — '), 'delay'));
              relatedTasks.forEach((task: any) => {
                add(`task-start-${task.id}`, task.startDate, `بداية الإجراء: ${task.title}`, task.description || task.notes, 'task', task.status);
                if (task.legalDeadline) add(`legal-deadline-${task.id}`, task.legalDeadline, `آخر أجل قانوني: ${task.title}`, task.notes || task.description, 'deadline', task.status);
                else add(`task-due-${task.id}`, task.dueDate, `موعد متابعة: ${task.title}`, task.notes || task.description, 'task', task.status);
              });

              const ordered = events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const openDeadlines = relatedTasks.filter((task: any) => task.status !== 'completed' && (task.legalDeadline || task.dueDate));
              const overdueCount = openDeadlines.filter((task: any) => {
                const target = new Date(task.legalDeadline || task.dueDate);
                target.setHours(0, 0, 0, 0);
                return !Number.isNaN(target.getTime()) && target < today;
              }).length;

              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl border border-border/60 bg-muted/40 p-3 shadow-soft">
                      <p className="text-xs text-muted-foreground">الآجال المفتوحة</p>
                      <p className="mt-1 font-display text-2xl font-bold tabular-nums">{openDeadlines.length.toLocaleString('ar-DZ')}</p>
                    </div>
                    <div className={`rounded-xl border p-3 ${overdueCount ? 'border-red-300 bg-red-50 text-red-800 shadow-soft dark:border-red-900 dark:bg-red-950/30 dark:text-red-300' : 'border-border/60 bg-muted/40 shadow-soft'}`}>
                      <p className="text-xs">الآجال المتجاوزة</p>
                      <p className="mt-1 font-display text-2xl font-bold tabular-nums">{overdueCount.toLocaleString('ar-DZ')}</p>
                    </div>
                  </div>
                  {ordered.length ? (
                    <ol className="relative ms-2 space-y-0 border-s-2 border-gold/30 ps-5">
                      {ordered.map((event) => (
                        <li key={event.id} className="relative pb-5 last:pb-0">
                          <span className={`absolute -start-[27px] top-1 h-3 w-3 rounded-full shadow-soft ring-2 ring-background ${event.kind === 'deadline' ? 'bg-red-600' : event.kind === 'delay' ? 'bg-amber-500' : event.kind === 'session' ? 'bg-primary' : 'bg-gold'}`} />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold">{event.title}</p>
                            <DateDisplay value={event.date as any} />
                          </div>
                          {event.detail && <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{event.detail}</p>}
                          {event.kind === 'deadline' && (
                            <Badge variant="destructive" className="mt-2">أجل قانوني مسجل</Badge>
                          )}
                          {event.status && <Badge variant="outline" className="mt-2 mr-2">{event.status === 'completed' ? 'منجزة' : event.status === 'in_progress' ? 'قيد التنفيذ' : event.status === 'pending' ? 'قيد الإنجاز' : event.status}</Badge>}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="rounded-xl border border-dashed border-gold/30 bg-gold/5 px-4 py-6 text-center text-sm text-muted-foreground">لا توجد إجراءات أو تواريخ مسجلة في الخط الزمني لهذه القضية</p>
                  )}
                  <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">
                    الآجال المعروضة هي الآجال التي أدخلها المكتب يدوياً في المهام المرتبطة بالقضية. لا يُحتسب أي أجل قانوني تلقائياً قبل تحديد نوع الإجراء وواقعة بدء الأجل والسند القانوني المعتمد.
                  </p>
                </div>
              );
            })()}
          </CardContent>
        </Card>

        {/* التأجيلات */}
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2.5 font-display text-lg font-bold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-inset ring-gold/25"><Clock className="h-4 w-4" /></span>
              التأجيلات
            </CardTitle>
          </CardHeader>
          <CardContent>
            {caseDelays && caseDelays.length > 0 ? (
              <div className="space-y-2">
                {[...caseDelays].sort((a, b) => (a.delayDate || '').localeCompare(b.delayDate || '')).map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-border/70 bg-card p-3 shadow-soft transition duration-200 hover:border-gold/50 hover:shadow-card motion-safe:hover:-translate-y-px">
                    <div>
                      <p className="text-sm font-medium">{d.reason || '—'}</p>
                      {d.notes && <p className="text-xs text-muted-foreground">{d.notes}</p>}
                    </div>
                    <Badge variant="outline" className="text-xs"><DateDisplay value={d.delayDate as any} /></Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-gold/30 bg-gold/5 px-4 py-6 text-center text-sm text-muted-foreground">لا توجد تأجيلات</p>
            )}
          </CardContent>
        </Card>

        {/* المهام المرتبطة بالقضية */}
        {selectedCase.id && (
          <CaseTasksCard
            caseId={selectedCase.id}
            allTasks={allTasks}
          />
        )}

        {/* الجلسات */}
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2.5 font-display text-lg font-bold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-inset ring-gold/25"><CalendarIcon className="h-4 w-4" /></span>
              الجلسات
              {caseSessions && caseSessions.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {caseSessions.length.toLocaleString('en-US')}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {caseSessions && caseSessions.length > 0 ? (
              <div className="space-y-2">
                {[...caseSessions]
                  .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
                  .map((s) => (
                  <div key={s.id} className="space-y-1 rounded-xl border border-border/70 bg-card p-3 shadow-soft transition duration-200 hover:border-gold/50 hover:shadow-card motion-safe:hover:-translate-y-px">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={`text-xs ${
                          s.status === 'completed' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                          s.status === 'postponed' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                          s.status === 'cancelled' ? 'bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400' :
                          'bg-primary/10 text-primary dark:bg-primary/20'
                        }`}>
                          {s.status === 'completed' ? 'مكتملة' :
                           s.status === 'postponed' ? 'مؤجلة' :
                           s.status === 'cancelled' ? 'ملغاة' : 'مجدولة'}
                        </Badge>
                        <span className="text-sm font-semibold tabular-nums"><DateDisplay value={s.date as any} /></span>
                        {s.time && <span className="text-xs text-muted-foreground">{s.time}</span>}
                      </div>
                    </div>
                    {(s.chamber || s.roomNumber || s.notes) && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        {s.chamber && <span>{s.chamber}</span>}
                        {s.roomNumber && <span>• قاعة {s.roomNumber}</span>}
                        {s.notes && <span className="truncate">• {s.notes}</span>}
                      </div>
                    )}
                    {s.result && (
                      <p className="text-xs font-medium text-primary">النتيجة: {s.result}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-gold/30 bg-gold/5 px-4 py-6 text-center text-sm text-muted-foreground">لا توجد جلسات مسجلة</p>
            )}
          </CardContent>
        </Card>

            {/* المالية - تفصيل الأتعاب للأطراف الذين نمثلهم */}
            <Separator />
            <div>
              <h4 className="mb-3 flex items-center gap-2.5 font-display text-base font-bold">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-inset ring-gold/25"><Wallet className="h-4 w-4" /></span>
                الأتعاب
              </h4>
              {/* أتعاب الأطراف الذين نمثلهم */}
              {caseParties && caseParties.filter(p => (p.side || 'for') === 'for').length > 0 ? (
                <div className="space-y-2 mb-3">
                  {caseParties.filter(p => (p.side || 'for') === 'for').map((p) => {
                    const pFees = (p as any).totalFees || 0;
                    const pPaid = (p as any).paidAmount || 0;
                    const pRemaining = pFees - pPaid;
                    return (
                      <div key={p.id} className="rounded-2xl border border-border/70 bg-card p-3 shadow-soft">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold">{p.name || '—'}</span>
                          {pFees > 0 && (
                            <span className={`text-xs font-bold tabular-nums ${pRemaining > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                              {pRemaining > 0 ? `متبقي: ${formatCurrency(pRemaining)}` : 'مسدد بالكامل'}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="rounded-xl border border-gold/25 bg-gold/10 p-2 text-center">
                            <p className="text-[10px] text-muted-foreground">الأتعاب</p>
                            <p className="text-xs font-extrabold text-primary tabular-nums">{formatCurrency(pFees)}</p>
                          </div>
                          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50 p-2 text-center dark:border-emerald-900 dark:bg-emerald-900/20">
                            <p className="text-[10px] text-muted-foreground">المدفوع</p>
                            <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(pPaid)}</p>
                          </div>
                          <div className={`rounded-xl border p-2 text-center ${pRemaining > 0 ? 'border-amber-200/70 bg-amber-50 dark:border-amber-900 dark:bg-amber-900/20' : 'border-emerald-200/70 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-900/20'}`}>
                            <p className="text-[10px] text-muted-foreground">المتبقي</p>
                            <p className={`text-xs font-extrabold tabular-nums ${pRemaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{formatCurrency(pRemaining)}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              {/* الإجمالي */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                <div className="rounded-2xl border border-gold/25 bg-gold/10 p-3.5 text-center shadow-soft">
                  <p className="text-xs text-muted-foreground">إجمالي الأتعاب</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-foreground tabular-nums">{formatCurrency(selectedCase.totalFees)}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50 p-3.5 text-center shadow-soft dark:border-emerald-900 dark:bg-emerald-900/20">
                  <p className="text-xs text-muted-foreground">إجمالي المدفوع</p>
                  <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(selectedCase.paidAmount)}</p>
                </div>
                <div className={`rounded-2xl border p-3.5 text-center shadow-soft ${remaining > 0 ? 'border-amber-200/70 bg-amber-50 dark:border-amber-900 dark:bg-amber-900/20' : 'border-emerald-200/70 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-900/20'}`}>
                  <p className="text-xs text-muted-foreground">إجمالي المتبقي</p>
                  <p className={`text-sm font-extrabold tabular-nums ${remaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{formatCurrency(remaining)}</p>
                </div>
              </div>
            </div>

        {/* أزرار الإجراءات */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-card p-3 shadow-card">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => selectedCase.id && setDeleteConfirm(selectedCase.id)}
            className="touch-target"
          >
            <Trash2 className="w-3 h-3 ml-1" />
            حذف
          </Button>
          {selectedCase.status !== 'مؤرشفة' && selectedCase.id && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setArchiveConfirm(selectedCase.id!)}
              className="touch-target"
            >
              <Archive className="w-3 h-3 ml-1" />
              أرشفة
            </Button>
          )}
        </div>

        </div>
      ) : (
        <div className="space-y-4">
      {/* ترويسة الصفحة */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-gold">
            <span className="h-px w-6 bg-gold" aria-hidden="true" />
            ملفات المكتب
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">القضايا</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            متابعة القضايا الجارية والمؤرشفة والتي في انتظار الجدولة
            {cases ? <> — <span className="font-semibold tabular-nums text-foreground">{filteredCases.length.toLocaleString('ar-DZ')}</span> ملف معروض</> : null}
          </p>
        </div>
        <Button onClick={openAddForm} className="h-11 shrink-0 px-5 shadow-soft transition hover:shadow-card touch-target motion-safe:hover:-translate-y-px">
          <Plus className="w-4 h-4 ml-1" />
          إضافة قضية
        </Button>
      </div>
      {/* شريط البحث والفلاتر */}
      {/* إحصائيات نتائج القضايا */}
      {(() => {
        const wonCases = filteredCases.filter(c => c.caseResult === 'won').length;
        const lostCases = filteredCases.filter(c => c.caseResult === 'lost').length;
        if (wonCases === 0 && lostCases === 0) return null;
        return (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-center shadow-card dark:border-emerald-800 dark:bg-emerald-900/20">
              <div className="flex items-center justify-center gap-1.5">
                <Trophy className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <p className="text-xs text-muted-foreground">القضايا الرابحة</p>
              </div>
              <p className="mt-0.5 font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{wonCases}</p>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-center shadow-card dark:border-red-800 dark:bg-red-900/20">
              <div className="flex items-center justify-center gap-1.5">
                <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                <p className="text-xs text-muted-foreground">القضايا الخاسرة</p>
              </div>
              <p className="mt-0.5 font-display text-2xl font-bold text-red-700 dark:text-red-400 tabular-nums">{lostCases}</p>
            </div>
          </div>
        );
      })()}
      <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-card sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gold" />
          <Input
            type="search"
            aria-label="البحث في القضايا برقم القضية أو الموضوع أو المحكمة أو الطرف"
            placeholder="بحث برقم القضية، الموضوع، المحكمة..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-11 rounded-xl border-border/70 bg-background ps-9 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
          />
        </div>
        <Select value={filterNature} onValueChange={setFilterNature}>
          <SelectTrigger className="h-11 w-full min-w-[150px] rounded-xl border-border/70 bg-background shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30 sm:w-auto">
            <SelectValue placeholder="طبيعة القضية" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الطبائع المسجلة</SelectItem>
            {existingCaseNatures.length > 0 ? existingCaseNatures.map(({ value, count }) => (
              <SelectItem key={value} value={value}>
                {value} ({count.toLocaleString('ar-DZ')})
              </SelectItem>
            )) : (
              <SelectItem value="__no_case_natures__" disabled>لا توجد طبيعة مسجلة</SelectItem>
            )}
          </SelectContent>
        </Select>
        <Select value={filterStage} onValueChange={setFilterStage}>
          <SelectTrigger className="h-11 w-full min-w-[150px] rounded-xl border-border/70 bg-background shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30 sm:w-auto">
            <SelectValue placeholder="مرحلة التقاضي" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل المراحل المسجلة</SelectItem>
            {existingLitigationStages.length > 0 ? existingLitigationStages.map(({ value, count }) => (
              <SelectItem key={value} value={value}>
                {value} ({count.toLocaleString('ar-DZ')})
              </SelectItem>
            )) : (
              <SelectItem value="__no_litigation_stages__" disabled>لا توجد مرحلة مسجلة</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>
      {(searchTerm || filterNature !== 'all' || filterStage !== 'all') && (
        <div className="flex flex-wrap items-center gap-2" aria-label="الفلاتر النشطة">
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm('')} className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-semibold text-foreground transition hover:bg-gold/20">
              البحث: {searchTerm}
              <X className="h-3.5 w-3.5 text-gold" />
            </button>
          )}
          {filterNature !== 'all' && (
            <button type="button" onClick={() => setFilterNature('all')} className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-semibold text-foreground transition hover:bg-gold/20">
              الطبيعة: {filterNature}
              <X className="h-3.5 w-3.5 text-gold" />
            </button>
          )}
          {filterStage !== 'all' && (
            <button type="button" onClick={() => setFilterStage('all')} className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-semibold text-foreground transition hover:bg-gold/20">
              المرحلة: {filterStage}
              <X className="h-3.5 w-3.5 text-gold" />
            </button>
          )}
        </div>
      )}

      {/* تبويبات الفلترة */}
      <div role="tablist" aria-label="تصفية القضايا حسب الحالة" className="flex gap-1.5 rounded-2xl border border-border/60 bg-card p-1.5 shadow-card">        {[
          { id: 'active' as const,   label: 'الجارية',            filter: (c: CaseType) => c.status === 'جارية' },
          { id: 'archived' as const, label: 'مؤرشفة / مفصول فيها', filter: (c: CaseType) => c.status === 'مؤرشفة' || c.status === 'مفصول فيها' },
          { id: 'pending' as const,  label: 'للجدولة',             filter: (c: CaseType) => c.status === 'للجدولة' || !c.caseNumber },
        ].map((tab) => {
          const count = cases?.filter(tab.filter).length || 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-all ${
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground shadow-soft'
                  : 'text-muted-foreground hover:bg-gold/10 hover:text-foreground'
              }`}
            >
              {tab.label}
              <Badge variant="secondary" className={`h-4 px-1.5 text-[10px] tabular-nums ${activeTab === tab.id ? 'bg-gold/25 text-primary-foreground' : ''}`}>
                {count.toLocaleString('en-US')}
              </Badge>
            </button>
          );
        })}
      </div>

      {/* قائمة القضايا */}
      <div className="space-y-2">
        {filteredCases.length > 0 ? (
          [...filteredCases]
            .sort((a, b) => {
              // الجارية مرتبة بأقرب تأجيل قادم، ومن لا تأجيل له في الأخير
              if (activeTab === 'active') {
                const da = a.id ? nextDelayByCase.get(a.id) : undefined;
                const db = b.id ? nextDelayByCase.get(b.id) : undefined;
                if (da && !db) return -1;
                if (!da && db) return 1;
                if (da && db) return new Date(da.delayDate).getTime() - new Date(db.delayDate).getTime();
              }
              return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            })
            .map((c, index) => {
              const casePartiesForCard = c.parties || allParties?.filter((p: any) => p.caseId === c.id) || [];
              const caseDelaysForCard = c.delays || allDelays?.filter((d: any) => d.caseId === c.id) || [];
              const caseSessionsForCard = c.sessions || allSessions?.filter((session: any) => session.caseId === c.id) || [];
              const dateCandidates = [
                ...(c.firstSessionDate ? [{ date: c.firstSessionDate, label: 'أول جلسة' }] : []),
                ...(c.delibDate ? [{ date: c.delibDate, label: 'المداولة' }] : []),
                ...(c.judgmentDate ? [{ date: c.judgmentDate, label: 'الحكم' }] : []),
                ...caseDelaysForCard.filter((d: any) => d.delayDate).map((d: any) => ({ date: d.delayDate, label: 'التأجيل' })),
                ...caseSessionsForCard.filter((session: any) => session.date).map((session: any) => ({ date: session.date, label: 'الجلسة' })),
              ];
              const latestCaseDate = dateCandidates.filter((item) => !Number.isNaN(new Date(item.date).getTime())).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
              const courtHierarchy = [c.councilName, c.courtName, c.chamber]
                .filter((value): value is string => Boolean(value))
                .filter((value, index, values) => values.indexOf(value) === index);
              return (
                <Card
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`فتح ملف القضية ${c.caseNumber || 'دون رقم'}`}
                  className={`group cursor-pointer overflow-hidden border border-border/70 border-r-[5px] bg-card shadow-card transition-all duration-200 ${STATUS_BORDER_COLORS[c.status || ''] || 'border-r-slate-400'} hover:border-gold/50 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 motion-safe:hover:-translate-y-0.5`}
                  onClick={() => {
                    setSelectedCaseId(c.id ?? null);
                    setView('detail');
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedCaseId(c.id ?? null);
                      setView('detail');
                    }
                  }}
                >
                  <CardContent className="space-y-3 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex flex-wrap items-center gap-2 text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                        رقم القضية:
                        <span className="inline-flex items-center rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums sm:text-base">{c.caseNumber || 'غير محدد'}</span>
                      </p>
                      <span className="text-xs font-extrabold text-gold transition group-hover:text-gold/80">فتح الملف ←</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-sm font-black text-foreground">
                        طبيعة القضية: {c.caseNature || 'غير محددة'}
                      </span>
                      {c.litigationStage && (
                        <span className="inline-flex items-center rounded-full border border-slate-300/70 bg-slate-100 px-3 py-1 text-sm font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                          المرحلة: {c.litigationStage}
                        </span>
                      )}
                      {c.status && (
                        <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ${STATUS_BADGE_COLORS[c.status] || 'border border-border bg-muted text-foreground'}`}>
                          الحالة: {c.status}
                        </span>
                      )}
                      {(c.judgment?.trim() || c.caseResult) && (c.status === 'جارية' || c.status === 'للجدولة') && (
                        <span className="inline-flex items-center rounded-full border border-amber-400 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200">
                          حكم مسجّل — الحالة لم تُحدّث
                        </span>
                      )}
                    </div>

                    {c.status === 'جارية' && (() => {
                      const nextDelay = c.id ? nextDelayByCase.get(c.id) : undefined;
                      return nextDelay ? (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-base font-extrabold tabular-nums text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300 sm:text-lg">
                          التأجيل القادم: <DateDisplay value={nextDelay.delayDate} />
                          {courtHierarchy.length ? <span>— {courtHierarchy.join(' / ')}</span> : null}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border px-3 py-2 text-sm font-bold text-muted-foreground">
                          التأجيل القادم: لا تأجيل مسجل
                        </div>
                      );
                    })()}

                    {c.subject?.trim() && (
                      <p className="line-clamp-2 text-sm font-semibold leading-relaxed text-foreground/85">
                        الموضوع: {c.subject}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-1.5 text-sm font-extrabold leading-relaxed text-foreground sm:text-base">
                      <Building2 className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                      <span>الجهة القضائية: </span>
                      {courtHierarchy.length ? courtHierarchy.map((name: string, i: number) => (
                        <React.Fragment key={`${name}-${i}`}>
                          {i > 0 ? <span className="mx-1">/</span> : null}
                          <span>{name}</span>
                        </React.Fragment>
                      )) : 'غير محددة'}
                    </div>

                    <div className="space-y-2">
                      {casePartiesForCard.length ? casePartiesForCard.map((p: any) => (
                        <p key={p.id} className="break-words rounded-xl bg-muted/40 px-3 py-2 text-sm font-bold leading-relaxed text-foreground sm:text-base">
                          <span>{p.side === 'against' ? 'الخصم' : 'اسم الموكل'}: </span>
                          <span>{p.name || 'غير محدد'}</span>
                          <span> — مركزه القانوني: </span>
                          <span>{p.role || 'غير محدد'}</span>
                          <span> — المحامي: </span>
                          <span>{p.lawyerName || 'غير محدد'}</span>
                        </p>
                      )) : (
                        <p className="rounded-xl border border-dashed border-gold/30 bg-gold/5 px-3 py-2 text-sm font-bold text-muted-foreground">لا توجد أطراف مسجلة</p>
                      )}
                    </div>

                    {latestCaseDate && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-200/80 bg-red-50 px-3 py-2 text-base font-extrabold tabular-nums text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400 sm:text-lg">
                        آخر إجراء: {latestCaseDate.label} — <DateDisplay value={latestCaseDate.date as any} />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
        ) : (
          <Card className="border-dashed border-gold/30 shadow-card">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold/10 text-gold ring-1 ring-inset ring-gold/25">
                <GavelIcon className="h-7 w-7" />
              </span>
              <p className="font-display text-lg font-bold text-foreground">لا توجد قضايا مطابقة</p>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">جرّب تعديل البحث أو الفلاتر، أو أضف قضية جديدة إلى ملفات المكتب.</p>
            </CardContent>
          </Card>
        )}
        </div>
        </div>
      )}

      {/* نافذة إضافة/تعديل القضية */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-1rem)] overflow-y-auto rounded-2xl p-4 shadow-card smooth-scroll sm:max-w-3xl sm:p-6" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 border-b border-gold/25 pb-3 font-display text-xl font-bold before:h-5 before:w-1 before:rounded-full before:bg-gold before:content-['']">{editingCase ? 'تعديل القضية' : 'إضافة قضية جديدة'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* أطراف النزاع */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">أطراف النزاع</h3>
                <Button variant="outline" size="sm" onClick={() => setParties([...parties, emptyParty()])} className="touch-target">
                  <Plus className="w-3 h-3 ml-1" />
                  إضافة طرف
                </Button>
              </div>
              <div className="space-y-3">
                {parties.map((party, idx) => (
                  <div key={party.id} className="space-y-2 rounded-2xl border border-border/70 bg-muted/30 p-3.5 shadow-soft">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">الطرف {(idx + 1).toLocaleString('en-US')}</span>
                      {parties.length > 1 && (
                        <Button variant="ghost" size="sm" onClick={() => setParties(parties.filter((p) => p.id !== party.id))} className="touch-target">
                          <X className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      <div>
                        <Label className="text-xs">الاسم</Label>
                        <div className="flex gap-1">
                          <ComboboxInput
                            value={party.name || ''}
                            onChange={(v) => {
                              const updated = [...parties];
                              updated[idx] = { ...updated[idx], name: v };
                              // ملء الهاتف تلقائياً عند اختيار اسم من القائمة
                              if (v) {
                                const nameKey = v.trim().toLowerCase();
                                // ثانياً: البحث في أطراف القضايا السابقة
                                if (partyPhoneMap[nameKey] && !updated[idx].phone) {
                                  updated[idx] = { ...updated[idx], phone: partyPhoneMap[nameKey] };
                                }
                              }
                              setParties(updated);
                            }}
                            suggestions={Array.from(new Set((allParties || []).map((p: any) => p.name?.trim()).filter(Boolean)))}
                            placeholder="ابدأ بكتابة الاسم..."
                            addLabel="كطرف"
                            className="h-10 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-10 w-10 shrink-0 rounded-xl border-gold/40 text-gold hover:bg-gold/10 hover:text-gold"
                            onClick={() => {
                              const current = parties[idx];
                              if (!current?.name?.trim()) {
                                toast.error('أدخل اسم الطرف أولاً قبل تأكيده');
                                return;
                              }
                              const updated = [...parties];
                              updated[idx] = { ...updated[idx], name: current.name.trim(), side: current.side || 'for' };
                              setParties(updated);
                              toast.success('تم اعتماد الطرف في نموذج القضية؛ سيُحفظ عند حفظ القضية');
                            }}
                            title="تأكيد بيانات الطرف"
                          >
                            <UserPlus className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs">اسم المحامي</Label>
                        <ComboboxInput
                          value={party.lawyerName || ''}
                          onChange={(v) => {
                            const updated = [...parties];
                            updated[idx] = { ...updated[idx], lawyerName: v };
                            // ملء هاتف المحامي تلقائياً عند اختيار اسم من القائمة
                            if (v) {
                              const nameKey = v.trim().toLowerCase();
                              // أولاً: البحث في جدول المحامين
                              if (lawyerByNameMap[nameKey]) {
                                const existingLawyer = lawyerByNameMap[nameKey];
                                if (existingLawyer.phone && !updated[idx].lawyerPhone) {
                                  updated[idx] = { ...updated[idx], lawyerPhone: existingLawyer.phone };
                                } else if (existingLawyer.phone2 && !updated[idx].lawyerPhone) {
                                  updated[idx] = { ...updated[idx], lawyerPhone: existingLawyer.phone2 };
                                }
                              }
                              // ثانياً: البحث في أطراف القضايا السابقة
                              if (partyLawyerPhoneMap[nameKey] && !updated[idx].lawyerPhone) {
                                updated[idx] = { ...updated[idx], lawyerPhone: partyLawyerPhoneMap[nameKey] };
                              }
                            }
                            setParties(updated);
                          }}
                          suggestions={lawyerNameSuggestions}
                          placeholder="ابدأ بكتابة اسم المحامي..."
                          addLabel="كاسم محامي"
                          className="h-10 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">الهاتف</Label>
                        <Input
                          value={party.phone || ''}
                          onChange={(e) => {
                            const updated = [...parties];
                            updated[idx] = { ...updated[idx], phone: e.target.value };
                            setParties(updated);
                          }}
                          placeholder="رقم الهاتف"
                          className="h-10 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">هاتف المحامي</Label>
                        <Input
                          value={party.lawyerPhone || ''}
                          onChange={(e) => {
                            const updated = [...parties];
                            updated[idx] = { ...updated[idx], lawyerPhone: e.target.value };
                            setParties(updated);
                          }}
                          placeholder="هاتف المحامي"
                          className="h-10 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                        />
                      </div><div>
                        <Label className="text-xs">الصفة الإجرائية</Label>
                        <SelectWithCustom
                          field="partyRole"
                          value={party.role || ''}
                          onChange={v => {
                            const updated = [...parties];
                            updated[idx] = { ...updated[idx], role: v };
                            setParties(updated);
                          }}
                          staticOptions={PARTY_ROLES.map(r => ({ value: r, label: r }))}
                          placeholder="اختر المركز القانوني..."
                        />
                        <div className="flex gap-1 mt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...parties];
                              updated[idx] = { ...updated[idx], side: 'for' };
                              setParties(updated);
                            }}
                            className={`h-8 flex-1 rounded-lg border text-xs font-bold transition-colors ${(party.side || 'for') === 'for' ? 'border-emerald-600 bg-emerald-600 text-white shadow-soft' : 'border-border text-muted-foreground hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-400'}`}
                          >
                            في حقه
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...parties];
                              updated[idx] = { ...updated[idx], side: 'against' };
                              setParties(updated);
                            }}
                            className={`h-8 flex-1 rounded-lg border text-xs font-bold transition-colors ${party.side === 'against' ? 'border-red-600 bg-red-600 text-white shadow-soft' : 'border-border text-muted-foreground hover:border-red-400 hover:text-red-700 dark:hover:text-red-400'}`}
                          >
                            ضده
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            </div>


            {/* المعلومات الأساسية */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">المعلومات الأساسية</h3>
              {/* تنبيه تكرار رقم القضية */}
              {(caseDuplicateWarning && caseDuplicateWarning.length > 0) ? (
                <DuplicateAlert
                  duplicates={caseDuplicateWarning}
                  entityType="قضية"
                  onForceProceed={() => { setForceSaveCase(true); saveCase(true); }}
                  onDismiss={() => setCaseDuplicateWarning(null)}
                />
              ) : caseNumberDuplicates.length > 0 && !editingCase?.id ? (
                <DuplicateAlert
                  duplicates={caseNumberDuplicates}
                  entityType="قضية"
                  onForceProceed={() => { setForceSaveCase(true); saveCase(true); }}
                  onDismiss={() => setCaseDuplicateWarning(null)}
                  extraInfo="يوجد قضية بنفس الرقم:"
                />
              ) : null}
              {/* تنبيه تكرار أسماء الأطراف */}
              {partyNameDuplicates.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 dark:border-amber-700 dark:bg-amber-900/20">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    أسماء مكررة في الأطراف: {partyNameDuplicates.map(d => d.name).join('، ')}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">رقم القضية</Label>
                  <Input
                    value={formData.caseNumber || ''}
                    onChange={(e) => { setFormData({ ...formData, caseNumber: e.target.value }); setCaseDuplicateWarning(null); setForceSaveCase(false); }}
                    placeholder="رقم القضية"
                    className={`h-11 rounded-xl shadow-soft ${caseNumberDuplicates.length > 0 && !editingCase?.id ? 'border-amber-400 focus-visible:ring-amber-400' : 'border-border/70 focus-visible:border-gold/60 focus-visible:ring-gold/30'}`}
                  />
                </div>
                <div>
                  <Label className="text-xs">الموضوع</Label>
                  <Input
                    value={formData.subject || ''}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="موضوع القضية"
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
                <div>
                  <Label className="text-xs">طبيعة القضية</Label>
                  <SelectWithCustom
                    field="caseNature"
                    value={formData.caseNature || ''}
                    onChange={v => setFormData({ ...formData, caseNature: v })}
                    staticOptions={CASE_NATURES.map(n => ({ value: n, label: n }))}
                    placeholder="اختر طبيعة القضية..."
                  />
                </div>
                <div>
                  <Label className="text-xs">حالة القضية</Label>
                  <SelectWithCustom
                    field="caseStatus"
                    value={formData.status || ''}
                    onChange={v => setFormData({ ...formData, status: v })}
                    staticOptions={CASE_STATUSES.map(s => ({ value: s, label: s }))}
                    placeholder="اختر الحالة..."
                  />
                </div>
                <div>
                  <Label className="text-xs">مرحلة التقاضي</Label>
                  <SelectWithCustom
                    field="litigationStage"
                    value={formData.litigationStage || ''}
                    onChange={v => setFormData({ ...formData, litigationStage: v })}
                    staticOptions={LITIGATION_STAGES.map(s => ({ value: s, label: s }))}
                    placeholder="اختر مرحلة التقاضي..."
                  />
                </div>
                <div>
                  <Label className="text-xs">رقم القضية الأصلية</Label>
                  <Input
                    value={formData.origCaseNumber || ''}
                    onChange={(e) => setFormData({ ...formData, origCaseNumber: e.target.value })}
                    placeholder="للاستئناف/المعارضة"
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>

              </div>
            </div>


            {/* التواريخ */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">التواريخ</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">تاريخ التسجيل</Label>
                  <Input
                    type="date"
                    dir="ltr"
                    value={toDateInputValue(formData.registrationDate as any)}
                    onChange={(e) => setFormData({ ...formData, registrationDate: e.target.value })}
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
                <div>
                  <Label className="text-xs">أول جلسة</Label>
                  <Input
                    type="date"
                    dir="ltr"
                    value={toDateInputValue(formData.firstSessionDate as any)}
                    onChange={(e) => setFormData({ ...formData, firstSessionDate: e.target.value })}
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
                <div>
                  <Label className="text-xs">تاريخ المداولة</Label>
                  <Input
                    type="date"
                    dir="ltr"
                    value={toDateInputValue(formData.delibDate as any)}
                    onChange={(e) => setFormData({ ...formData, delibDate: e.target.value })}
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
              </div>
            </div>


            {/* التسلسل القضائي */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">التسلسل القضائي</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* نوع القضاء */}
                <div>
                  <Label className="text-xs">نوع القضاء</Label>
                  <Select value={formData.judiciaryType || ''} onValueChange={(v) => {
                    const newData: Partial<CaseType> = { ...formData, judiciaryType: v, courtLevel: undefined, courtId: undefined, wilayaId: undefined, chamber: '', councilName: '', courtName: '' };
                    if (v === 'supreme') {
                      newData.courtLevel = 'supreme';
                      newData.councilName = 'المحكمة العليا';
                      newData.courtName = 'المحكمة العليا';
                      const supreme = judicialBodies?.find(b => b.type === 'supreme');
                      if (supreme?.id) newData.courtId = supreme.id;
                    } else if (v === 'commercial') {
                      newData.courtLevel = 'commercial';
                      newData.courtName = 'المحكمة التجارية المتخصصة';
                    }
                    setFormData(newData);
                  }}>
                    <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر نوع القضاء" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_empty">—</SelectItem>
                      {JUDICIARY_TYPES.map((jt) => (
                        <SelectItem key={jt.value} value={jt.value}>{jt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* مستوى المحكمة - يظهر فقط للقضاء العادي أو الإداري */}
                {formData.judiciaryType === 'ordinary' && (
                  <div>
                    <Label className="text-xs">مستوى المحكمة</Label>
                    <Select value={formData.courtLevel || ''} onValueChange={(v) => {
                      setFormData({ ...formData, courtLevel: v, courtId: undefined, chamber: '', councilName: '', courtName: '' });
                    }}>
                      <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر المستوى" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_empty">—</SelectItem>
                        {ORDINARY_COURT_LEVELS.map((cl) => (
                          <SelectItem key={cl.value} value={cl.value}>{cl.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {formData.judiciaryType === 'admin' && (
                  <div>
                    <Label className="text-xs">نوع المحكمة الإدارية</Label>
                    <Select value={formData.courtLevel || ''} onValueChange={(v) => {
                      setFormData({ ...formData, courtLevel: v, courtId: undefined, chamber: '', councilName: '', courtName: '' });
                    }}>
                      <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر النوع" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_empty">—</SelectItem>
                        {ADMIN_COURT_LEVELS.map((cl) => (
                          <SelectItem key={cl.value} value={cl.value}>{cl.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* الولاية */}
                {formData.judiciaryType && formData.judiciaryType !== 'supreme' && (
                  <div>
                    <Label className="text-xs">الولاية</Label>
                    <Select value={formData.wilayaId?.toString() || ''} onValueChange={(v) => {
                      setFormData({ ...formData, wilayaId: v ? Number(v) : undefined, courtId: undefined, chamber: '', councilName: '', courtName: '' });
                    }}>
                      <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر الولاية" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_empty">—</SelectItem>
                        {WILAYAS.map((w) => (
                          <SelectItem key={w.code} value={w.code.toString()}>{w.code} - {w.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* الهيئة القضائية */}
                {filteredBodies.length > 0 && formData.judiciaryType !== 'supreme' && (
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">الهيئة القضائية</Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs text-gold hover:text-gold/80 px-1"
                        onClick={() => {
                          setNewCourtData({
                            type: formData.courtLevel || '',
                            wilayaId: formData.wilayaId,
                          });
                          setShowNewCourtDialog(true);
                        }}
                      >
                        <Building2 className="w-3 h-3 ml-0.5" />
                        هيئة جديدة
                      </Button>
                    </div>
                    <Select value={formData.courtId?.toString() || ''} onValueChange={(v) => {
                      const body = judicialBodies?.find(b => b.id === Number(v));
                      // استخراج أول رقم هاتف من الهيئة القضائية لملء هاتف قاعة المحامين تلقائياً
                      let autoBarPhone = '';
                      if (body?.phones) {
                        try {
                          const p = JSON.parse(body.phones);
                          if (Array.isArray(p) && p.length > 0) {
                            autoBarPhone = p.filter((x: string) => x.trim())[0] || '';
                          }
                        } catch {}
                      }
                      setFormData({
                        ...formData,
                        courtId: Number(v),
                        courtName: body?.name || '',
                        councilName: body?.type === 'council' ? body.name : formData.councilName,
                        chamber: '',
                        barPhone: autoBarPhone || formData.barPhone,
                      });
                    }}>
                      <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر الهيئة" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_empty">—</SelectItem>
                        {filteredBodies.map((b) => (
                          <SelectItem key={b.id} value={b.id!.toString()}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {formData.courtId && (() => {
                      const selectedBody = judicialBodies?.find(b => b.id === formData.courtId);
                      const bodyPhones = selectedBody?.phones ? (() => { try { const p = JSON.parse(selectedBody.phones); return Array.isArray(p) ? p.filter((x: string) => x.trim()) : []; } catch { return []; } })() : [];
                      return bodyPhones.length > 0 ? (
                        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">                          <Phone className="w-3 h-3 text-gold" />
                          {bodyPhones.map((ph: string, i: number) => (
                            <span key={i} className="text-xs font-mono text-primary dir-ltr">{ph}{i < bodyPhones.length - 1 ? ' /' : ''}</span>
                          ))}
                        </div>
                      ) : null;
                    })()}
                  </div>
                )}

                {/* الغرفة/القسم */}
                <div>
                  <Label className="text-xs">الغرفة/القسم</Label>
                  <SelectWithCustom
                    field="chamber"
                    value={formData.chamber || ''}
                    onChange={v => setFormData({ ...formData, chamber: v })}
                    staticOptions={availableChambers.map(c => ({ value: c, label: c }))}
                    placeholder="اختر الغرفة..."
                  />
                </div>

                {/* المجلس - يدوياً أو من الهيئة */}
                <div>
                  <Label className="text-xs">المجلس</Label>
                  <Input
                    value={formData.councilName || ''}
                    onChange={(e) => setFormData({ ...formData, councilName: e.target.value })}
                    placeholder="اسم المجلس"
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>

                {/* المحكمة - يدوياً أو من الهيئة */}
                <div>
                  <Label className="text-xs">المحكمة</Label>
                  <Input
                    value={formData.courtName || ''}
                    onChange={(e) => setFormData({ ...formData, courtName: e.target.value })}
                    placeholder="اسم المحكمة"
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>

                <div>
                  <Label className="text-xs">هاتف قاعة المحامين</Label>
                  <Input
                    value={formData.barPhone || ''}
                    onChange={(e) => setFormData({ ...formData, barPhone: e.target.value })}
                    placeholder="رقم الهاتف"
                    className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
              </div>
            </div>


            {/* التأجيلات */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">التأجيلات</h3>
                <Button variant="outline" size="sm" onClick={() => setDelays([...delays, emptyDelay()])} className="touch-target">
                  <Plus className="w-3 h-3 ml-1" />
                  إضافة تأجيل
                </Button>
              </div>
              {delays.length > 0 && (
                <div className="space-y-2">
                  {delays.map((delay, idx) => (
                    <div key={delay.id} className="flex items-end gap-2 rounded-2xl border border-border/70 bg-muted/30 p-2.5 shadow-soft">
                      <div className="flex-1 grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs">تاريخ التأجيل</Label>
                          <Input
                            type="date"
                            dir="ltr"
                            value={toDateInputValue(delay.delayDate as any)}
                            onChange={(e) => {
                              const updated = [...delays];
                              updated[idx] = { ...updated[idx], delayDate: e.target.value };
                              setDelays(updated);
                            }}
                            className="h-10 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">السبب</Label>
                          <Input
                            value={delay.reason || ''}
                            onChange={(e) => {
                              const updated = [...delays];
                              updated[idx] = { ...updated[idx], reason: e.target.value };
                              setDelays(updated);
                            }}
                            placeholder="سبب التأجيل"
                            className="h-10 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                          />
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setDelays(delays.filter((d) => d.id !== delay.id))} className="shrink-0 touch-target">
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>


            {/* منطوق الحكم وملاحظات */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">معلومات إضافية</h3>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs">منطوق الحكم</Label>
                  <Textarea
                    value={formData.judgment || ''}
                    onChange={(e) => setFormData({ ...formData, judgment: e.target.value })}
                    placeholder="منطوق الحكم"
                    rows={3}
                    className="rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
                {/* نتيجة القضية */}
                <div>
                  <Label className="text-xs">نتيجة القضية</Label>
                  <Select
                    value={formData.caseResult || '_none'}
                    onValueChange={(v) => setFormData({ ...formData, caseResult: v === '_none' ? null : v })}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30">
                      <SelectValue placeholder="اختر نتيجة القضية" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">— بدون تحديد —</SelectItem>
                      <SelectItem value="won">
                        <span className="flex items-center gap-2">
                          <Trophy className="w-3.5 h-3.5 text-emerald-600" />
                          ربحت القضية
                        </span>
                      </SelectItem>
                      <SelectItem value="lost">
                        <span className="flex items-center gap-2">
                          <XCircle className="w-3.5 h-3.5 text-red-600" />
                          خسرت القضية
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(formData.judgment?.trim() || formData.caseResult) &&
                  (formData.status === 'جارية' || formData.status === 'للجدولة') && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 dark:border-amber-800 dark:bg-amber-950/30">
                      <span className="text-xs text-amber-900 dark:text-amber-200">
                        أدخلت منطوق حكم/نتيجة بينما الحالة «{formData.status}». هل تريد تغييرها إلى «مفصول فيها»؟
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs border-amber-400 text-amber-900 hover:bg-amber-100 dark:text-amber-200"
                        onClick={() => setFormData({ ...formData, status: 'مفصول فيها' })}
                      >
                        تغيير إلى «مفصول فيها»
                      </Button>
                    </div>
                  )}
                <div>
                  <Label className="text-xs">ملاحظات</Label>
                  <Textarea
                    value={formData.notes || ''}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="ملاحظات إضافية"
                    rows={2}
                    className="rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
                  />
                </div>
              </div>
            </div>
            {/* الأتعاب والوضع المالي — مستقلة عن سجلات الأطراف */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary before:h-4 before:w-1 before:rounded-full before:bg-gold before:content-['']">الأتعاب والوضع المالي</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">إجمالي الأتعاب للقضية (د.ج)</Label>
                  <Input type="number" min="0" value={Number(formData.totalFees || 0)} onChange={(e) => setFormData({ ...formData, totalFees: e.target.value ? Number(e.target.value) : 0 })} className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30" />
                </div>
                <div>
                  <Label className="text-xs">المبلغ المدفوع (د.ج)</Label>
                  <Input type="number" min="0" value={Number(formData.paidAmount || 0)} onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value ? Number(e.target.value) : 0 })} className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30" />
                </div>
                <div>
                  <Label className="text-xs">المبلغ المتبقي (د.ج)</Label>
                  <Input type="number" value={Math.max(0, Number(formData.totalFees || 0) - Number(formData.paidAmount || 0))} disabled className="h-11 rounded-xl border-border/70 bg-muted tabular-nums" />
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">تُسجل أتعاب القضية على مستوى القضية، ولا تُجمع تلقائياً من بيانات الأطراف.</p>
            </div>


          </div>

          <DialogFooter className="flex flex-wrap gap-2 border-t border-gold/20 pt-4">
            {!editingCase && (
              <Button
                variant="outline"
                onClick={() => setCumulativeMode(!cumulativeMode)}
                className={cumulativeMode ? 'border-gold bg-gold/10 text-foreground' : ''}
              >
                {cumulativeMode ? '✓ الادخال التراكمي مفعل' : 'الادخال التراكمي'}
              </Button>
            )}
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>
              إلغاء
            </Button>
            <Button onClick={() => saveCase()} className="shadow-soft hover:shadow-card">
              {editingCase ? 'تحديث' : 'حفظ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* حوار إنشاء هيئة قضائية جديدة */}
      <Dialog open={showNewCourtDialog} onOpenChange={setShowNewCourtDialog}>
        <DialogContent className="max-w-sm rounded-2xl shadow-card" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 border-b border-gold/25 pb-3 font-display text-lg font-bold before:h-5 before:w-1 before:rounded-full before:bg-gold before:content-['']">هيئة قضائية جديدة</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">الاسم <span className="text-destructive">*</span></Label>
              <Input
                value={newCourtData.name || ''}
                onChange={(e) => setNewCourtData({ ...newCourtData, name: e.target.value })}
                placeholder="اسم الهيئة القضائية"
                className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"
              />
            </div>
            <div>
              <Label className="text-xs">النوع</Label>
              <Select value={newCourtData.type || ''} onValueChange={(v) => setNewCourtData({ ...newCourtData, type: v })}>
                <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر النوع" /></SelectTrigger>
                <SelectContent>
                  {[...ORDINARY_COURT_LEVELS, ...ADMIN_COURT_LEVELS, { value: 'supreme', label: 'المحكمة العليا' }].map((cl) => (
                    <SelectItem key={cl.value} value={cl.value}>{cl.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">الولاية</Label>
              <Select value={newCourtData.wilayaId?.toString() || ''} onValueChange={(v) => setNewCourtData({ ...newCourtData, wilayaId: v ? Number(v) : undefined })}>
                <SelectTrigger className="h-11 rounded-xl border-border/70 shadow-soft focus-visible:border-gold/60 focus-visible:ring-gold/30"><SelectValue placeholder="اختر الولاية" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_empty">—</SelectItem>
                  {WILAYAS.map((w) => (
                    <SelectItem key={w.code} value={w.code.toString()}>{w.code} - {w.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewCourtDialog(false)}>إلغاء</Button>
            <Button onClick={saveNewCourt} className="shadow-soft hover:shadow-card">حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تأكيد حذف الطرف */}
      <AlertDialog open={deletePartyConfirm !== null} onOpenChange={() => setDeletePartyConfirm(null)}>
        <AlertDialogContent dir="rtl" className="rounded-2xl shadow-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-lg font-bold">تأكيد حذف الطرف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذا الطرف من أطراف النزاع؟
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletePartyConfirm && handleDeleteParty(deletePartyConfirm)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* تأكيد الحذف */}
      <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent dir="rtl" className="rounded-2xl shadow-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-lg font-bold">تأكيد الحذف</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogDescription>
            هل أنت متأكد من حذف هذه القضية؟ لا يمكن التراجع عن هذا الإجراء.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && handleDeleteCase(deleteConfirm)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* تأكيد الأرشفة */}
      <AlertDialog open={archiveConfirm !== null} onOpenChange={() => setArchiveConfirm(null)}>
        <AlertDialogContent dir="rtl" className="rounded-2xl shadow-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-lg font-bold">تأكيد الأرشفة</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم أرشفة هذه القضية ويمكن استرجاعها من قسم الأرشيف.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={() => archiveConfirm && archiveCase(archiveConfirm)}>
              أرشفة
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DetailField({ label, value }: { label: string; value?: React.ReactNode | string | null }) {
  const display = value === null || value === undefined || value === '' ? '—' : value;
  return (
    <div className="rounded-xl border border-border/50 bg-muted/40 px-3 py-2.5">
      <dt className="text-[11px] font-semibold tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-semibold tabular-nums text-foreground">{display}</dd>
    </div>
  );
}

// ============================================================================
// بطاقة المهام المرتبطة بقضية — تُعرض داخل تفاصيل القضية
// ============================================================================
function CaseTasksCard({ caseId, allTasks }: {
  caseId: number;
  allTasks: any[];
}) {
  const { setActiveSection, setSelectedTaskId } = useAppStore();
  const [showQuickAdd, setShowQuickAdd] = React.useState(false);
  const [quickTitle, setQuickTitle] = React.useState('');

  const caseTasks = React.useMemo(() =>
    allTasks.filter((t) => t.relatedCaseId === caseId),
    [allTasks, caseId]
  );

  const pending = caseTasks.filter((t) => t.status !== 'completed');
  const completed = caseTasks.filter((t) => t.status === 'completed');

  async function handleQuickAdd() {
    if (!quickTitle.trim()) return;
    try {
      await createTask({
        title: quickTitle.trim(),
        taskType: 'other',
        priority: 'medium',
        status: 'pending',
        relatedCaseId: caseId,
        reminderOffsets: [7, 1, 0],
      });
      setQuickTitle('');
      setShowQuickAdd(false);
    } catch {
      // swallow
    }
  }

  async function handleToggleStatus(task: any) {
    try {
      await updateTask(task.id, {
        status: task.status === 'completed' ? 'pending' : 'completed',
      });
    } catch {
      // swallow
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('حذف هذه المهمة؟')) return;
    try {
      await deleteTask(id);
    } catch {
      // swallow
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-inset ring-gold/25"><ListChecks className="h-4 w-4" /></span>
            المهام المرتبطة
            {caseTasks.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {caseTasks.length.toLocaleString('en-US')}
              </Badge>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => setShowQuickAdd(!showQuickAdd)}
          >
            <Plus className="w-4 h-4" />
            مهمة
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* إضافة سريعة */}
        {showQuickAdd && (
          <div className="flex gap-2 rounded-xl border border-gold/30 bg-gold/5 p-2.5 shadow-soft">
            <Input
              autoFocus
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="عنوان المهمة..."
              onKeyDown={(e) => { if (e.key === 'Enter') handleQuickAdd(); }}
            />
            <Button size="sm" onClick={handleQuickAdd} className="shadow-soft">
              حفظ
            </Button>
          </div>
        )}

        {/* قائمة المهام */}
        {caseTasks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gold/30 bg-gold/5 px-4 py-6 text-center text-sm text-muted-foreground">لا توجد مهام مرتبطة بهذه القضية</p>
        ) : (
          <div className="space-y-2">
            {/* المهام غير المنجزة */}
            {pending.map((task) => {
              const urgency = getTaskUrgency(task);
              const days = daysRemaining(task.dueDate, task.legalDeadline);
              return (
                <div
                  key={task.id}
                  className={`flex items-start gap-2 rounded-xl border p-3 shadow-soft transition duration-200 hover:shadow-card motion-safe:hover:-translate-y-px ${URGENCY_COLORS[urgency]}`}
                >
                  <button
                    onClick={() => handleToggleStatus(task)}
                    className="mt-0.5 w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 shrink-0"
                    aria-label="إكمال"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold">
                      {task.title}
                      {task.taskType === 'legal_procedure' && (
                        <GavelIcon className="inline w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <Badge variant="outline" className={`text-[11px] ${TASK_TYPE_COLORS[task.taskType] || ''}`}>
                        {TASK_TYPE_LABELS[task.taskType] || task.taskType}
                      </Badge>
                      <Badge variant="outline" className={`text-[11px] ${PRIORITY_COLORS[task.priority] || ''}`}>
                        {PRIORITY_LABELS[task.priority]}
                      </Badge>
                      {(task.legalDeadline || task.dueDate) && (
                        <span className="text-[12px] tabular-nums text-muted-foreground">
                          <DateDisplay value={task.legalDeadline || task.dueDate} />
                        </span>
                      )}
                      {days !== null && (
                        <span className={`text-[12px] font-bold ${
                          days < 0 ? 'text-red-600 dark:text-red-400'
                          : days === 0 ? 'text-orange-600 dark:text-orange-400'
                          : days <= 7 ? 'text-amber-600 dark:text-amber-400'
                          : 'text-muted-foreground'
                        }`}>
                          {days < 0 ? `متأخرة ${Math.abs(days)}ي` : days === 0 ? 'اليوم' : days === 1 ? 'غداً' : `${days}ي`}
                        </span>
                      )}
                      
                    </div>
                  </div>
                  <Button
                    variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0"
                    onClick={() => handleDelete(task.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              );
            })}

            {/* المهام المنجزة */}
            {completed.length > 0 && (
              <>
                <div className="text-[12px] text-muted-foreground pt-2">منجزة ({completed.length})</div>
                {completed.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 p-2.5 opacity-60"
                  >
                    <button
                      onClick={() => handleToggleStatus(task)}
                      className="w-5 h-5 rounded-full bg-emerald-500 border-2 border-emerald-500 text-white flex items-center justify-center shrink-0"
                    >
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                    <p className="text-sm line-through flex-1">{task.title}</p>
                    <Button
                      variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                      onClick={() => handleDelete(task.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* رابط لصفحة المهام الكاملة */}
        <button
          onClick={() => setActiveSection('tasks')}
          className="w-full rounded-xl py-1.5 text-center text-sm font-semibold text-primary transition hover:bg-gold/10 hover:underline"
        >
          عرض كل المهام ←
        </button>
      </CardContent>
    </Card>
  );
}