'use client';

import React, { useState, useMemo } from 'react';
import { useJudicialBodies, useCases, createJudicialBody, updateJudicialBody, deleteJudicialBody } from '@/lib/api';
import { WILAYAS, SUPREME_CHAMBERS, COUNCIL_CHAMBERS, COURT_SECTIONS, CHAMBER_NUMBERS, JUDICIARY_TYPES, ORDINARY_COURT_LEVELS, ADMIN_COURT_LEVELS } from '@/lib/constants';
import { DuplicateAlert, findDuplicateJudicialBodies } from '@/components/ui/duplicate-alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import { toast } from 'sonner';
import {
  Plus,
  Pencil,
  Trash2,
  Building2,
  Landmark,
  Gavel,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  AlertCircle,
  Phone,
  PhoneCall,
  X,
  Search,
  BookOpen,
} from 'lucide-react';

interface JudicialBody {
  id?: number;
  name: string;
  type: string;
  wilayaId?: number;
  parentCouncilId?: number;
  chambers?: string;
  phones?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface ChamberItem {
  name: string;
  number: number | null;
}

const TYPE_LABELS: Record<string, string> = {
  supreme: 'المحكمة العليا',
  council: 'مجلس قضائي',
  court: 'محكمة',
  admin_appeal: 'محكمة إدارية استئنافية',
  admin_first: 'محكمة إدارية ابتدائية',
  commercial: 'محكمة تجارية متخصصة',
};

const TYPE_ICONS: Record<string, React.ElementType> = {
  supreme: Gavel,
  council: Landmark,
  court: Building2,
  admin_appeal: Building2,
  admin_first: Building2,
  commercial: Building2,
};

const TYPE_COLORS: Record<string, string> = {
  supreme: 'bg-primary text-gold',
  council: 'border border-gold/40 bg-gold/10 text-primary dark:bg-gold/15',
  court: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  admin_appeal: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  admin_first: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300',
  commercial: 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300',
};

export function CourtsManager() {
  const [showForm, setShowForm] = useState(false);
  const [editingCourt, setEditingCourt] = useState<JudicialBody | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showPhoneDirectory, setShowPhoneDirectory] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState('');

  // فلاتر
  const [filterType, setFilterType] = useState<string>('all');
  const [filterWilaya, setFilterWilaya] = useState<string>('all');

  // بيانات النموذج - خطوة بخطوة
  const [formStep, setFormStep] = useState(1);
  const [judiciaryGroup, setJudiciaryGroup] = useState<string>(''); // supreme / ordinary / admin
  const [formData, setFormData] = useState<Partial<JudicialBody>>({});
  const [chambers, setChambers] = useState<ChamberItem[]>([]);
  const [phones, setPhones] = useState<string[]>([]);
  const [newPhone, setNewPhone] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<any[] | null>(null);
  const [forceSave, setForceSave] = useState(false);

  const { judicialBodies: courts, isLoading } = useJudicialBodies();
  const { cases } = useCases();

  const filteredCourts = useMemo(() => {
    if (!courts) return [];
    return courts.filter((c) => {
      const matchType = filterType === 'all' || c.type === filterType;
      const matchWilaya = filterWilaya === 'all' || String(c.wilayaId) === filterWilaya;
      return matchType && matchWilaya;
    });
  }, [courts, filterType, filterWilaya]);

  const groupedCourts = useMemo(() => {
    const groups: Record<string, typeof filteredCourts> = {
      supreme: [],
      council: [],
      court: [],
      admin_appeal: [],
      admin_first: [],
      commercial: [],
    };
    for (const court of filteredCourts) {
      if (groups[court.type]) {
        groups[court.type].push(court);
      }
    }
    return groups;
  }, [filteredCourts]);

  const councils = courts?.filter((c) => c.type === 'council') || [];

  function resetForm() {
    setFormData({});
    setChambers([]);
    setPhones([]);
    setNewPhone('');
    setEditingCourt(null);
    setFormStep(1);
    setJudiciaryGroup('');
    setFormErrors({});
    setDuplicateWarning(null);
    setForceSave(false);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(court: JudicialBody) {
    setEditingCourt(court);
    setFormData({ ...court });

    // تحديد مجموعة القضاء
    if (court.type === 'supreme') {
      setJudiciaryGroup('supreme');
    } else if (court.type === 'council' || court.type === 'court') {
      setJudiciaryGroup('ordinary');
    } else {
      setJudiciaryGroup('admin');
    }

    // تحميل الغرف
    try {
      const parsed = court.chambers ? JSON.parse(court.chambers) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        setChambers(parsed);
      } else if (court.type === 'supreme') {
        setChambers(SUPREME_CHAMBERS.map(name => ({ name, number: null })));
      } else if (court.type === 'council') {
        setChambers(COUNCIL_CHAMBERS.map(name => ({ name, number: null })));
      } else if (court.type === 'court') {
        setChambers(COURT_SECTIONS.map(name => ({ name, number: null })));
      } else {
        setChambers([]);
      }
    } catch {
      setChambers([]);
    }

    // تحميل أرقام الهاتف
    try {
      const parsedPhones = court.phones ? JSON.parse(court.phones) : [];
      setPhones(Array.isArray(parsedPhones) ? parsedPhones.filter((p: string) => p.trim()) : []);
    } catch {
      setPhones([]);
    }

    setFormStep(1); // Start from step 1 for full editing
    setShowForm(true);
  }

  // عند اختيار مجموعة القضاء
  function handleJudiciaryGroupChange(group: string) {
    setJudiciaryGroup(group);
    setFormErrors({});

    // إذا كان في وضع التعديل ولم يتغير النوع، نحافظ على البيانات
    if (editingCourt) {
      const currentGroup = editingCourt.type === 'supreme' ? 'supreme'
        : (['council', 'court'].includes(editingCourt.type) ? 'ordinary' : 'admin');
      
      if (group === currentGroup) {
        // نفس المجموعة - لا نعيد تعيين البيانات
        return;
      }
      // مجموعة مختلفة - نعيد تعيين البيانات
      setFormData({ type: undefined, wilayaId: undefined, parentCouncilId: undefined, name: '' });
      setChambers([]);
      if (group === 'supreme') {
        setFormData({ type: 'supreme' });
        setChambers(SUPREME_CHAMBERS.map(name => ({ name, number: null })));
      }
      return;
    }

    // وضع الإضافة الجديدة
    setFormData({ type: undefined, wilayaId: undefined, parentCouncilId: undefined, name: '' });
    setChambers([]);

    if (group === 'supreme') {
      setFormData({ type: 'supreme' });
      setChambers(SUPREME_CHAMBERS.map(name => ({ name, number: null })));
    }
  }

  // عند اختيار نوع الهيئة ضمن المجموعة
  function handleCourtTypeChange(type: string) {
    setFormData(prev => ({ ...prev, type, parentCouncilId: undefined }));
    setFormErrors({});

    // إذا كان النوع لم يتغير، لا نعيد تعيين الغرف
    if (editingCourt && editingCourt.type === type) {
      return;
    }

    if (type === 'council') {
      setChambers(COUNCIL_CHAMBERS.map(name => ({ name, number: null })));
    } else if (type === 'court') {
      setChambers(COURT_SECTIONS.map(name => ({ name, number: null })));
    } else {
      setChambers([]);
    }
  }

  function validateStep2(): boolean {
    const errors: Record<string, string> = {};

    if (!formData.type) {
      errors.type = 'يرجى اختيار نوع الهيئة';
    }

    if (formData.type !== 'supreme' && !formData.wilayaId) {
      errors.wilayaId = 'الولاية مطلوبة';
    }

    if (formData.type === 'court' && !formData.parentCouncilId) {
      errors.parentCouncilId = 'المحكمة يجب أن تكون تابعة لمجلس قضائي';
    }

    if (!formData.name?.trim()) {
      errors.name = 'اسم الهيئة مطلوب';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function goToStep2() {
    if (!judiciaryGroup) {
      setFormErrors({ judiciaryGroup: 'يرجى اختيار نوع القضاء' });
      return;
    }
    setFormErrors({});
    setFormStep(2);
  }

  function goToStep3() {
    if (!validateStep2()) return;
    setFormStep(3);
  }

  // كشف التكرارات أثناء الكتابة
  const liveDuplicates = useMemo(() => {
    if (!formData.name?.trim() || !formData.type || editingCourt?.id) return [];
    return findDuplicateJudicialBodies(formData.name || '', formData.type || '', formData.wilayaId, courts || [], editingCourt?.id);
  }, [formData.name, formData.type, formData.wilayaId, courts, editingCourt]);

  async function saveCourt() {
    const now = new Date();
    const chambersJson = chambers.length > 0 ? JSON.stringify(chambers) : '';
    const phonesJson = phones.length > 0 ? JSON.stringify(phones) : '';

    // كشف التكرارات قبل الحفظ (فقط عند الإضافة)
    if (!editingCourt?.id && !forceSave) {
      const dupes = findDuplicateJudicialBodies(formData.name || '', formData.type || '', formData.wilayaId, courts || []);
      if (dupes.length > 0) {
        setDuplicateWarning(dupes);
        return;
      }
    }

    try {
      if (editingCourt?.id) {
        await updateJudicialBody(editingCourt.id, {
          ...formData,
          chambers: chambersJson,
          phones: phonesJson,
          updatedAt: now,
        });
        toast.success('تم تحديث الهيئة القضائية بنجاح');
      } else {
        await createJudicialBody({
          name: formData.name || '',
          type: formData.type || 'council',
          wilayaId: formData.wilayaId,
          parentCouncilId: formData.parentCouncilId,
          chambers: chambersJson,
          phones: phonesJson,
          createdAt: now,
          updatedAt: now,
        });
        toast.success('تم إضافة الهيئة القضائية بنجاح');
      }
      setForceSave(false);
      setDuplicateWarning(null);
      setShowForm(false);
      resetForm();
    } catch (error: any) {
      // التعامل مع خطأ 409 من الخادم (تكرار)
      if (error?.message?.includes('هيئة قضائية بنفس') || error?.message?.includes('بنفس الاسم')) {
        toast.error('هيئة قضائية بنفس الاسم والنوع والولاية موجودة بالفعل!');
        return;
      }
      console.error('Save court error:', error);
      toast.error('فشل في حفظ الهيئة القضائية');
    }
  }

  function addPhone() {
    const trimmed = newPhone.trim();
    if (!trimmed) return;
    if (phones.includes(trimmed)) {
      toast.error('هذا الرقم موجود بالفعل');
      return;
    }
    setPhones([...phones, trimmed]);
    setNewPhone('');
  }

  function removePhone(index: number) {
    setPhones(phones.filter((_, i) => i !== index));
  }

  function updatePhone(index: number, value: string) {
    const updated = [...phones];
    updated[index] = value;
    setPhones(updated);
  }

  async function handleDeleteCourt(id: number) {
    const linkedCases = cases.filter((c) => c.courtId === id).length;
    if (linkedCases > 0) {
      toast.error(`لا يمكن حذف هذه الهيئة لأنها مرتبطة بـ ${linkedCases.toLocaleString('en-US')} قضية`);
      setDeleteConfirm(null);
      return;
    }

    await deleteJudicialBody(id);
    setDeleteConfirm(null);
    toast.success('تم حذف الهيئة القضائية');
  }

  function updateChamberNumber(index: number, number: number | null) {
    const updated = [...chambers];
    updated[index] = { ...updated[index], number };
    setChambers(updated);
  }

  // تحليل أرقام الهاتف من JSON
  function parsePhones(phonesJson?: string): string[] {
    try {
      const parsed = phonesJson ? JSON.parse(phonesJson) : [];
      return Array.isArray(parsed) ? parsed.filter((p: string) => p.trim()) : [];
    } catch {
      return [];
    }
  }

  // عرض رقم الهاتف الرئيسي بجانب الاسم
  function renderPhoneInline(phoneList: string[], size: 'sm' | 'xs' = 'sm', courtId?: number) {
    const sizeClasses = size === 'xs'
      ? 'text-[10px] gap-0.5'
      : 'text-xs gap-1';
    const iconSize = size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3';

    if (phoneList.length === 0) {
      // عرض مؤشر "بدون رقم" مع زر إضافة
      const court = courts?.find(c => c.id === courtId);
      return (
        <button
          className={`inline-flex items-center rounded-md bg-muted/50 text-muted-foreground hover:bg-gold/10 hover:text-primary transition-colors px-1.5 py-0.5 ${sizeClasses} cursor-pointer`}
          onClick={(e) => { e.stopPropagation(); if (court) openEditForm(court); }}
          title="اضغط لإضافة رقم هاتف"
        >
          <Phone className={iconSize} />
          <span>أضف رقم</span>
        </button>
      );
    }

    return (
      <div className="flex items-center gap-1 flex-wrap">
        {phoneList.map((phone, i) => (
          <a
            key={i}
            href={`tel:${phone.replace(/\s/g, '')}`}
            className={`inline-flex items-center rounded-full bg-gold/10 text-primary font-mono tabular-nums dir-ltr hover:bg-gold/20 transition-colors px-1.5 py-0.5 ${sizeClasses}`}
            onClick={(e) => e.stopPropagation()}
          >
            <PhoneCall className={iconSize} />
            {phone}
          </a>
        ))}
      </div>
    );
  }

  // عرض أرقام الهاتف في القسم الموسّع (مع عنوان)
  function renderPhoneSection(phoneList: string[]) {
    if (phoneList.length === 0) return null;
    return (
      <div>
        <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1">
          <Phone className="w-3 h-3" /> أرقام الهاتف
        </p>
        <div className="flex flex-wrap gap-2">
          {phoneList.map((phone, i) => (
            <a
              key={i}
              href={`tel:${phone.replace(/\s/g, '')}`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-mono tabular-nums dir-ltr hover:bg-gold/10 hover:border-gold/50 transition-colors"
            >
              <PhoneCall className="h-3 w-3 text-gold" />
              {phone}
            </a>
          ))}
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* شريط الأدوات */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-full sm:w-48 h-11 rounded-xl">
            <SelectValue placeholder="نوع الهيئة" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الأنواع</SelectItem>
            <SelectItem value="supreme">المحكمة العليا</SelectItem>
            <SelectItem value="council">مجالس قضائية</SelectItem>
            <SelectItem value="court">محاكم</SelectItem>
            <SelectItem value="admin_appeal">إدارية استئنافية</SelectItem>
            <SelectItem value="admin_first">إدارية ابتدائية</SelectItem>
            <SelectItem value="commercial">تجارية متخصصة</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterWilaya} onValueChange={setFilterWilaya}>
          <SelectTrigger className="w-full sm:w-48 h-11 rounded-xl">
            <SelectValue placeholder="الولاية" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الولايات</SelectItem>
            {WILAYAS.map((w) => (
              <SelectItem key={w.code} value={w.code.toString()}>
                {w.code} - {w.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex-1" />
        <Button
          variant="outline"
          onClick={() => setShowPhoneDirectory(true)}
          className="h-11 shrink-0 touch-target border-gold/50 text-primary hover:bg-gold/10"
        >
          <BookOpen className="w-4 h-4 me-1" />
          دليل الهاتف
        </Button>
        <Button onClick={openAddForm} className="shadow-soft shrink-0 h-11 touch-target">
          <Plus className="w-4 h-4 me-1" />
          إضافة هيئة قضائية
        </Button>
      </div>

      {/* المحكمة العليا */}
      {groupedCourts.supreme.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary">
            <Gavel className="h-8 w-8 shrink-0 rounded-lg bg-primary p-1.5 text-gold" />
            المحكمة العليا
          </h3>
          <div className="space-y-2">
            {groupedCourts.supreme.map((court) => {
              const Icon = TYPE_ICONS[court.type] || Building2;
              const isExpanded = expandedId === court.id;
              const parsedChambers = court.chambers ? JSON.parse(court.chambers) as ChamberItem[] : [];
              const courtPhones = parsePhones(court.phones);
              const linkedCasesCount = cases.filter((c) => c.courtId === court.id).length;
              return (
                <Card key={court.id} className="overflow-hidden transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
                  <CardContent className="p-4">
                    <div
                      className="flex items-center justify-between cursor-pointer"
                      onClick={() => setExpandedId(isExpanded ? null : court.id!)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary shadow-soft">
                          <Icon className="h-5 w-5 text-gold" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-display text-base font-bold">{court.name}</p>
                            {renderPhoneInline(courtPhones, 'sm', court.id)}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <Badge className={`rounded-full ${TYPE_COLORS[court.type]} text-xs`}>
                              {TYPE_LABELS[court.type]}
                            </Badge>
                            {linkedCasesCount > 0 && (
                              <Badge variant="outline" className="text-xs rounded-full">
                                {linkedCasesCount.toLocaleString('en-US')} قضية
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); openEditForm(court); }}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : court.id!); }}>
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t space-y-3">
                        {parsedChambers.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-muted-foreground mb-2">الغرف</p>
                            <div className="flex flex-wrap gap-2">
                              {parsedChambers.map((ch, i) => (
                                <Badge key={i} variant="secondary" className="border border-gold/40 bg-gold/10 text-xs text-primary rounded-full">
                                  {ch.name}
                                  {ch.number && ch.number > 0 && ` رقم ${String(ch.number).padStart(2, '0')}`}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {renderPhoneSection(courtPhones)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* المجالس القضائية */}
      {groupedCourts.council.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary">
            <Landmark className="h-8 w-8 shrink-0 rounded-lg bg-primary p-1.5 text-gold" />
            المجالس القضائية
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {groupedCourts.council.map((court) => {
              const isExpanded = expandedId === court.id;
              const parsedChambers = court.chambers ? JSON.parse(court.chambers) as ChamberItem[] : [];
              const courtPhones = parsePhones(court.phones);
              const wilayaName = WILAYAS.find((w) => w.code === court.wilayaId)?.name;
              const linkedCasesCount = cases.filter((c) => c.courtId === court.id).length;
              return (
                <Card key={court.id} className="overflow-hidden transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
                  <CardContent className="p-4">
                    <div
                      className="flex items-center justify-between cursor-pointer"
                      onClick={() => setExpandedId(isExpanded ? null : court.id!)}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="truncate font-display text-base font-bold">{court.name}</p>
                          {renderPhoneInline(courtPhones, 'sm', court.id)}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {wilayaName && (
                            <Badge variant="outline" className="text-xs rounded-full">{wilayaName}</Badge>
                          )}
                          {linkedCasesCount > 0 && (
                            <Badge variant="outline" className="text-xs rounded-full">
                              {linkedCasesCount.toLocaleString('en-US')} قضية
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); openEditForm(court); }}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={(e) => { e.stopPropagation(); if (court.id) setDeleteConfirm(court.id); }}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t space-y-3">
                        {parsedChambers.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-muted-foreground mb-2">الغرف</p>
                            <div className="flex flex-wrap gap-2">
                              {parsedChambers.map((ch, i) => (
                                <Badge key={i} variant="secondary" className="border border-gold/40 bg-gold/10 text-xs text-primary rounded-full">
                                  {ch.name}
                                  {ch.number && ch.number > 0 && ` رقم ${String(ch.number).padStart(2, '0')}`}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {renderPhoneSection(courtPhones)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* المحاكم */}
      {groupedCourts.court.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary">
            <Building2 className="h-8 w-8 shrink-0 rounded-lg bg-primary p-1.5 text-gold" />
            المحاكم
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {groupedCourts.court.map((court) => {
              const isExpanded = expandedId === court.id;
              const parsedChambers = court.chambers ? JSON.parse(court.chambers) as ChamberItem[] : [];
              const courtPhones = parsePhones(court.phones);
              const wilayaName = WILAYAS.find((w) => w.code === court.wilayaId)?.name;
              const parentCouncil = courts.find((c) => c.id === court.parentCouncilId);
              const linkedCasesCount = cases.filter((c) => c.courtId === court.id).length;
              return (
                <Card key={court.id} className="overflow-hidden transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
                  <CardContent className="p-3">
                    <div
                      className="cursor-pointer"
                      onClick={() => setExpandedId(isExpanded ? null : court.id!)}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="truncate font-display text-base font-bold">{court.name}</p>
                        {renderPhoneInline(courtPhones, 'xs', court.id)}
                      </div>
                      <div className="flex items-center gap-1 mt-1 flex-wrap">
                        {wilayaName && (
                          <Badge variant="outline" className="text-[10px] rounded-full">{wilayaName}</Badge>
                        )}
                        {parentCouncil && (
                          <Badge variant="outline" className="text-[10px] rounded-full">تابع لـ {parentCouncil.name}</Badge>
                        )}
                        {linkedCasesCount > 0 && (
                          <Badge variant="outline" className="text-[10px] rounded-full">
                            {linkedCasesCount.toLocaleString('en-US')} قضية
                          </Badge>
                        )}
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t space-y-2">
                        {parsedChambers.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {parsedChambers.map((ch, i) => (
                              <Badge key={i} variant="secondary" className="border border-gold/40 bg-gold/10 text-[10px] text-primary rounded-full">
                                {ch.name}
                                {ch.number && ch.number > 0 && ` ${String(ch.number).padStart(2, '0')}`}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {renderPhoneSection(courtPhones)}
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" className="h-7 text-xs touch-target" onClick={() => openEditForm(court)}>
                            <Pencil className="w-3 h-3 me-1" /> تعديل
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive touch-target" onClick={() => court.id && setDeleteConfirm(court.id)}>
                            <Trash2 className="w-3 h-3 me-1" /> حذف
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* المحاكم الإدارية */}
      {(groupedCourts.admin_appeal.length > 0 || groupedCourts.admin_first.length > 0) && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary">
            <Building2 className="h-8 w-8 shrink-0 rounded-lg bg-primary p-1.5 text-gold" />
            القضاء الإداري
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {[...groupedCourts.admin_appeal, ...groupedCourts.admin_first].map((court) => {
              const wilayaName = WILAYAS.find((w) => w.code === court.wilayaId)?.name;
              const courtPhones = parsePhones(court.phones);
              return (
                <Card key={court.id} className="overflow-hidden transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="truncate font-display text-base font-bold">{court.name}</p>
                          {renderPhoneInline(courtPhones, 'xs', court.id)}
                        </div>
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          <Badge className={`rounded-full ${TYPE_COLORS[court.type]} text-[10px]`}>
                            {TYPE_LABELS[court.type]}
                          </Badge>
                          {wilayaName && (
                            <Badge variant="outline" className="text-[10px] rounded-full">{wilayaName}</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditForm(court)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => court.id && setDeleteConfirm(court.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* المحكمة التجارية المتخصصة */}
      {groupedCourts.commercial.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary">
            <Building2 className="h-8 w-8 shrink-0 rounded-lg bg-primary p-1.5 text-gold" />
            المحكمة التجارية المتخصصة
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {groupedCourts.commercial.map((court) => {
              const wilayaName = WILAYAS.find((w) => w.code === court.wilayaId)?.name;
              const courtPhones = parsePhones(court.phones);
              return (
                <Card key={court.id} className="overflow-hidden transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="truncate font-display text-base font-bold">{court.name}</p>
                          {renderPhoneInline(courtPhones, 'xs', court.id)}
                        </div>
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          <Badge className={`rounded-full ${TYPE_COLORS[court.type]} text-[10px]`}>
                            {TYPE_LABELS[court.type]}
                          </Badge>
                          {wilayaName && (
                            <Badge variant="outline" className="text-[10px] rounded-full">{wilayaName}</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditForm(court)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => court.id && setDeleteConfirm(court.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {filteredCourts.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <Building2 className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
            <p className="text-muted-foreground">لا توجد هيئات قضائية مسجلة</p>
          </CardContent>
        </Card>
      )}

      {/* نافذة إضافة/تعديل - خطوة بخطوة */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto smooth-scroll" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />
              {editingCourt ? 'تعديل الهيئة القضائية' : 'إضافة هيئة قضائية جديدة'}
            </DialogTitle>
          </DialogHeader>

          {/* مؤشر الخطوات */}
          <div className="flex items-center gap-2 mb-4">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
              formStep >= 1 ? 'bg-primary text-gold shadow-soft' : 'bg-muted text-muted-foreground'
            }`}>
              <span className="w-5 h-5 rounded-full bg-current text-white flex items-center justify-center text-[10px]">1</span>
              نوع القضاء
            </div>
            <ChevronLeft className="w-4 h-4 text-muted-foreground" />
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
              formStep >= 2 ? 'bg-primary text-gold shadow-soft' : 'bg-muted text-muted-foreground'
            }`}>
              <span className="w-5 h-5 rounded-full bg-current text-white flex items-center justify-center text-[10px]">2</span>
              بيانات الهيئة
            </div>
            <ChevronLeft className="w-4 h-4 text-muted-foreground" />
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
              formStep >= 3 ? 'bg-primary text-gold shadow-soft' : 'bg-muted text-muted-foreground'
            }`}>
              <span className="w-5 h-5 rounded-full bg-current text-white flex items-center justify-center text-[10px]">3</span>
              الغرف/الأقسام
            </div>
          </div>

          {/* الخطوة 1: اختيار نوع القضاء */}
          {formStep === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">اختر نوع القضاء الذي تنتمي إليه الهيئة</p>
              {formErrors.judiciaryGroup && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="w-4 h-4" />
                  {formErrors.judiciaryGroup}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {JUDICIARY_TYPES.map((jt) => {
                  const isActive = judiciaryGroup === jt.value;
                  let icon = Building2;
                  if (jt.value === 'supreme') icon = Gavel;
                  else if (jt.value === 'ordinary') icon = Landmark;
                  const Icon = icon;
                  return (
                    <Card
                      key={jt.value}
                      className={`cursor-pointer transition-all duration-200 ${
                        isActive ? 'border-gold ring-2 ring-gold/30 shadow-card' : 'hover:shadow-card hover:border-gold/50'
                      }`}
                      onClick={() => handleJudiciaryGroupChange(jt.value)}
                    >
                      <CardContent className="p-4 text-center">
                        <div className={`w-12 h-12 mx-auto rounded-xl flex items-center justify-center mb-2 ${
                          isActive ? 'bg-primary' : 'bg-muted'
                        }`}>
                          <Icon className={`w-6 h-6 ${isActive ? 'text-gold' : 'text-muted-foreground'}`} />
                        </div>
                        <h3 className="font-display text-base font-bold">{jt.label}</h3>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* معاينة النوع المختار */}
              {judiciaryGroup && (
                <div className="rounded-xl border border-gold/30 bg-gold/10 p-3">
                  <p className="mb-2 text-xs font-semibold text-primary">الأنواع المتاحة:</p>
                  <div className="flex flex-wrap gap-2">
                    {judiciaryGroup === 'supreme' && (
                      <Badge className="bg-primary text-xs text-gold rounded-full">المحكمة العليا</Badge>
                    )}
                    {judiciaryGroup === 'ordinary' && ORDINARY_COURT_LEVELS.map((cl) => (
                      <Badge key={cl.value} className="border border-gold/40 bg-gold/10 text-xs text-primary rounded-full">{cl.label}</Badge>
                    ))}
                    {judiciaryGroup === 'admin' && ADMIN_COURT_LEVELS.map((cl) => (
                      <Badge key={cl.value} className="bg-amber-100 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 rounded-full">{cl.label}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* الخطوة 2: بيانات الهيئة */}
          {formStep === 2 && (
            <div className="space-y-4">
              {/* اختيار نوع الهيئة ضمن المجموعة */}
              {judiciaryGroup !== 'supreme' && (
                <div>
                  <Label className="text-xs font-semibold">نوع الهيئة</Label>
                  <Select
                    value={formData.type || ''}
                    onValueChange={handleCourtTypeChange}
                  >
                    <SelectTrigger className="h-11 rounded-xl">
                      <SelectValue placeholder="اختر نوع الهيئة" />
                    </SelectTrigger>
                    <SelectContent>
                      {judiciaryGroup === 'ordinary' && ORDINARY_COURT_LEVELS.map((cl) => (
                        <SelectItem key={cl.value} value={cl.value}>{cl.label}</SelectItem>
                      ))}
                      {judiciaryGroup === 'admin' && ADMIN_COURT_LEVELS.map((cl) => (
                        <SelectItem key={cl.value} value={cl.value}>{cl.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formErrors.type && (
                    <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {formErrors.type}
                    </p>
                  )}
                </div>
              )}

              {/* اسم الهيئة */}
              <div>
                <Label className="text-xs font-semibold">اسم الهيئة القضائية</Label>
                <Input
                  value={formData.name || ''}
                  onChange={(e) => { setFormData({ ...formData, name: e.target.value }); setDuplicateWarning(null); setForceSave(false); }}
                  placeholder="اسم الهيئة"
                  className={`h-11 ${liveDuplicates.length > 0 && !editingCourt?.id ? 'border-amber-400 focus-visible:ring-amber-400' : ''}`}
                />
                {formErrors.name && (
                  <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {formErrors.name}
                  </p>
                )}
              </div>
              {/* تنبيه التكرارات */}
              {(duplicateWarning && duplicateWarning.length > 0) ? (
                <DuplicateAlert
                  duplicates={duplicateWarning}
                  entityType="هيئة قضائية"
                  onForceProceed={() => { setForceSave(true); saveCourt(); }}
                  onDismiss={() => setDuplicateWarning(null)}
                />
              ) : liveDuplicates.length > 0 && !editingCourt?.id ? (
                <DuplicateAlert
                  duplicates={liveDuplicates}
                  entityType="هيئة قضائية"
                  onForceProceed={() => { setForceSave(true); saveCourt(); }}
                  onDismiss={() => setDuplicateWarning(null)}
                  extraInfo="يوجد هيئة قضائية بنفس الاسم والنوع والولاية:"
                />
              ) : null}

              {/* الولاية */}
              {formData.type !== 'supreme' && (
                <div>
                  <Label className="text-xs font-semibold">الولاية</Label>
                  <Select
                    value={formData.wilayaId?.toString() || ''}
                    onValueChange={(v) => setFormData({ ...formData, wilayaId: v && v !== '0' ? Number(v) : undefined })}
                  >
                    <SelectTrigger className="h-11 rounded-xl">
                      <SelectValue placeholder="اختر الولاية" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">—</SelectItem>
                      {WILAYAS.map((w) => (
                        <SelectItem key={w.code} value={w.code.toString()}>
                          {w.code} - {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formErrors.wilayaId && (
                    <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {formErrors.wilayaId}
                    </p>
                  )}
                </div>
              )}

              {/* المحكمة تابعة لمجلس - مطلوب */}
              {formData.type === 'court' && (
                <div>
                  <Label className="text-xs font-semibold">تابعة للمجلس القضائي <span className="text-destructive">*</span></Label>
                  <Select
                    value={formData.parentCouncilId?.toString() || ''}
                    onValueChange={(v) => setFormData({ ...formData, parentCouncilId: v && v !== '0' ? Number(v) : undefined })}
                  >
                    <SelectTrigger className={`h-11 ${formErrors.parentCouncilId ? 'border-destructive' : ''}`}>
                      <SelectValue placeholder="اختر المجلس القضائي" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">—</SelectItem>
                      {councils.map((c) => (
                        <SelectItem key={c.id} value={c.id!.toString()}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formErrors.parentCouncilId && (
                    <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {formErrors.parentCouncilId}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* الخطوة 3: الغرف/الأقسام */}
          {formStep === 3 && (
            <div className="space-y-4">
              {(formData.type === 'supreme' || formData.type === 'council' || formData.type === 'court') && chambers.length > 0 ? (
                <div>
                  <Label className="text-xs font-semibold mb-2 block">
                    {formData.type === 'court' ? 'الأقسام وأرقامها' : 'الغرف وأرقامها'}
                  </Label>
                  <p className="text-xs text-muted-foreground mb-3">
                    حدد أرقام الغرف/الأقسام المتاحة في هذه الهيئة. اختر &quot;بدون رقم&quot; إذا لم يكن لها رقم.
                  </p>
                  <div className="space-y-2 max-h-64 overflow-y-auto smooth-scroll">
                    {chambers.map((ch, idx) => (
                      <div key={idx} className="flex items-center gap-2 rounded-xl border p-2 transition-colors hover:border-gold/40">
                        <span className="text-sm flex-1 min-w-0 truncate">{ch.name}</span>
                        <Select
                          value={ch.number === null ? 'none' : ch.number?.toString() || 'none'}
                          onValueChange={(v) => updateChamberNumber(idx, v === 'none' ? null : Number(v))}
                        >
                          <SelectTrigger className="w-28 h-8 text-xs rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">بدون رقم</SelectItem>
                            {CHAMBER_NUMBERS.filter(n => n.value > 0).map((n) => (
                              <SelectItem key={n.value} value={n.value.toString()}>
                                رقم {n.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 text-center text-muted-foreground">
                  <p className="text-sm">لا توجد غرف/أقسام محددة لهذا النوع من الهيئات</p>
                </div>
              )}

              {/* أرقام الهاتف */}
              <div>
                <Label className="text-xs font-semibold mb-2 block flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  أرقام الهاتف
                </Label>
                <p className="text-xs text-muted-foreground mb-2">
                  أضف أرقام الهاتف الخاصة بالهيئة القضائية
                </p>
                {/* إضافة رقم جديد */}
                <div className="flex gap-2 mb-3">
                  <Input
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="أدخل رقم الهاتف..."
                    className="h-9 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPhone();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 px-3 shrink-0"
                    onClick={addPhone}
                    disabled={!newPhone.trim()}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
                {/* قائمة الأرقام */}
                {phones.length > 0 ? (
                  <div className="space-y-1.5">
                    {phones.map((phone, idx) => (
                      <div key={idx} className="flex items-center gap-2 rounded-xl border bg-muted/30 p-2 transition-colors hover:border-gold/40">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-gold" />
                        <Input
                          value={phone}
                          onChange={(e) => updatePhone(idx, e.target.value)}
                          className="h-7 text-sm border-0 bg-transparent p-0 focus-visible:ring-0 flex-1"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => removePhone(idx)}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-2">لا توجد أرقام هاتف مسجلة</p>
                )}
              </div>

              {/* ملخص */}
              <div className="space-y-1 rounded-xl border border-gold/30 bg-muted/50 p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-2">ملخص الهيئة:</p>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <span className="text-muted-foreground">النوع:</span>
                  <span className="font-medium">{TYPE_LABELS[formData.type || ''] || '—'}</span>
                  <span className="text-muted-foreground">الاسم:</span>
                  <span className="font-medium">{formData.name || '—'}</span>
                  {formData.wilayaId && (
                    <>
                      <span className="text-muted-foreground">الولاية:</span>
                      <span className="font-medium">{WILAYAS.find(w => w.code === formData.wilayaId)?.name || '—'}</span>
                    </>
                  )}
                  {formData.parentCouncilId && (
                    <>
                      <span className="text-muted-foreground">المجلس:</span>
                      <span className="font-medium">{councils.find(c => c.id === formData.parentCouncilId)?.name || '—'}</span>
                    </>
                  )}
                  <span className="text-muted-foreground">عدد الغرف:</span>
                  <span className="font-medium">{chambers.length.toLocaleString('en-US')}</span>
                  <span className="text-muted-foreground">أرقام الهاتف:</span>
                  <span className="font-medium">{phones.length > 0 ? phones.length.toLocaleString('en-US') : 'لا يوجد'}</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            {formStep > 1 && (
              <Button variant="outline" onClick={() => setFormStep(formStep - 1)}>
                السابق
              </Button>
            )}
            {formStep < 3 && (
              <Button
                onClick={formStep === 1 ? goToStep2 : goToStep3}
                className="shadow-soft"
              >
                التالي
              </Button>
            )}
            {formStep === 3 && (
              <Button onClick={saveCourt} className="shadow-soft">
                حفظ
              </Button>
            )}
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>إلغاء</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* دليل الهاتف */}
      <Dialog open={showPhoneDirectory} onOpenChange={setShowPhoneDirectory}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />
              <BookOpen className="h-5 w-5 text-gold" />
              دليل هاتف المحاكم والمجالس
            </DialogTitle>
          </DialogHeader>

          {/* بحث */}
          <div className="relative">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={phoneSearch}
              onChange={(e) => setPhoneSearch(e.target.value)}
              placeholder="بحث بالاسم أو الولاية أو رقم الهاتف..."
              className="h-10 rounded-xl pe-9 shadow-soft"
            />
          </div>

          {/* القائمة */}
          <div className="flex-1 overflow-y-auto smooth-scroll space-y-1 mt-2">
            {(() => {
              const bodiesWithPhones = (courts || [])
                .map((c) => ({
                  ...c,
                  parsedPhones: parsePhones(c.phones),
                  wilayaName: WILAYAS.find((w) => w.code === c.wilayaId)?.name || '',
                }))
                .filter((c) => c.parsedPhones.length > 0)
                .filter((c) => {
                  if (!phoneSearch.trim()) return true;
                  const q = phoneSearch.trim().toLowerCase();
                  return (
                    c.name.toLowerCase().includes(q) ||
                    c.wilayaName.toLowerCase().includes(q) ||
                    c.parsedPhones.some((p: string) => p.includes(q)) ||
                    TYPE_LABELS[c.type]?.toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => {
                  const typeOrder = ['supreme', 'council', 'court', 'admin_appeal', 'admin_first', 'commercial'];
                  const typeDiff = typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type);
                  if (typeDiff !== 0) return typeDiff;
                  return a.name.localeCompare(b.name, 'ar');
                });

              if (bodiesWithPhones.length === 0) {
                return (
                  <div className="text-center py-8">
                    <Phone className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
                    <p className="text-muted-foreground">
                      {phoneSearch ? 'لا توجد نتائج للبحث' : 'لا توجد أرقام هواتف مسجلة'}
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-1">
                      {!phoneSearch && 'يمكنك إضافة أرقام الهاتف عند تعديل أي هيئة قضائية'}
                    </p>
                  </div>
                );
              }

              let currentType = '';
              return bodiesWithPhones.map((c) => {
                const showTypeHeader = c.type !== currentType;
                currentType = c.type;
                return (
                  <React.Fragment key={c.id}>
                    {showTypeHeader && (
                      <div className="flex items-center gap-2 pt-3 pb-1">
                        <Badge className={`rounded-full ${TYPE_COLORS[c.type]} text-xs font-bold`}>
                          {TYPE_LABELS[c.type]}
                        </Badge>
                        <div className="h-px flex-1 bg-gradient-to-l from-gold/60 to-transparent" />
                      </div>
                    )}
                    <div className="flex flex-col gap-2 rounded-xl border p-2.5 transition-all duration-200 hover:border-gold/40 hover:bg-gold/5 hover:shadow-soft sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base font-bold">{c.name}</p>
                        {c.wilayaName && (
                          <p className="text-xs text-muted-foreground">{c.wilayaName}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-start sm:justify-end">
                        {c.parsedPhones.map((phone: string, i: number) => (
                          <a
                            key={i}
                            href={`tel:${phone.replace(/\s/g, '')}`}
                            className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1.5 text-sm font-mono tabular-nums text-primary dir-ltr transition-colors hover:bg-gold/20"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            {phone}
                          </a>
                        ))}
                      </div>
                    </div>
                  </React.Fragment>
                );
              });
            })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* تأكيد الحذف */}
      <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 font-display text-lg font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذه الهيئة القضائية؟ لا يمكن الحذف إذا كانت هناك قضايا مرتبطة.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirm && handleDeleteCourt(deleteConfirm)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
