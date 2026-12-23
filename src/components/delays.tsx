'use client';

import React, { useState, useMemo } from 'react';
import { useDelays, useCases, createDelay, updateDelay, deleteDelay } from '@/lib/api';
import { buildGoogleCalendarUrl, exportRowsToCsv } from '@/lib/utils';
import { useAppStore } from '@/lib/store';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { DateDisplay, toDateInputValue } from '@/components/ui/date-display';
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
import { toast } from 'sonner';
import { mutate } from 'swr';
import {
  Plus,
  Clock,
  Pencil,
  Trash2,
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  Download,
} from 'lucide-react';

interface Delay {
  id?: number;
  caseId?: number;
  delayDate?: string | null;
  reason?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

type DelayFilterMode = 'all' | 'upcoming' | 'undated';

export function DelaysManager() {
  const { setSelectedCaseId, setActiveSection } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [editingDelay, setEditingDelay] = useState<Delay | null>(null);
  const [formData, setFormData] = useState<Partial<Delay>>({});
  const [filterMode, setFilterMode] = useState<DelayFilterMode>('upcoming');

  const { delays } = useDelays();
  const { cases } = useCases();

  const startOfToday = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const isValidDate = (date?: string | Date | null) => {
    if (!date) return false;
    const d = new Date(date);
    return !Number.isNaN(d.getTime());
  };

  const isUpcoming = (date?: string | Date | null) => {
    if (!date) return false;
    const d = new Date(date);
    return !Number.isNaN(d.getTime()) && d >= startOfToday;
  };

  const undatedCount = useMemo(
    () => (delays || []).filter((d) => !isValidDate(d.delayDate)).length,
    [delays]
  );

  const upcomingCount = useMemo(
    () => (delays || []).filter((d) => isUpcoming(d.delayDate)).length,
    [delays, startOfToday]
  );

  const filteredDelays = useMemo(() => {
    let filtered = [...(delays || [])];
    if (filterMode === 'upcoming') {
      filtered = filtered.filter((d) => isUpcoming(d.delayDate));
    } else if (filterMode === 'undated') {
      filtered = filtered.filter((d) => !isValidDate(d.delayDate));
    }
    return filtered.sort((a, b) => {
      const aValid = isValidDate(a.delayDate);
      const bValid = isValidDate(b.delayDate);
      if (!aValid && bValid) return 1;
      if (aValid && !bValid) return -1;
      const da = a.delayDate ? new Date(a.delayDate as any).getTime() : 0;
      const db = b.delayDate ? new Date(b.delayDate as any).getTime() : 0;
      const aUpcoming = da >= startOfToday.getTime();
      const bUpcoming = db >= startOfToday.getTime();
      // القادمة أولًا مرتبة بالأقرب، ثم الماضية من الأحدث
      if (aUpcoming && !bUpcoming) return -1;
      if (!aUpcoming && bUpcoming) return 1;
      return aUpcoming ? da - db : db - da;
    });
  }, [delays, filterMode, startOfToday]);

  function resetForm() {
    setFormData({});
    setEditingDelay(null);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(delay: Delay) {
    setEditingDelay(delay);
    setFormData({ ...delay });
    setShowForm(true);
  }

  async function saveDelay() {
    try {
      const nowDate = new Date();
      if (editingDelay?.id) {
        if (!formData.delayDate) {
          toast.error('يرجى تحديد تاريخ التأجيل');
          return;
        }
        await updateDelay(editingDelay.id, {
          caseId: formData.caseId,
          delayDate: formData.delayDate,
          reason: formData.reason,
          notes: formData.notes,
          updatedAt: nowDate,
        });
        toast.success('تم تحديث التأجيل بنجاح');
      } else {
        if (!formData.caseId) {
          toast.error('يرجى اختيار القضية');
          return;
        }
        if (!formData.delayDate) {
          toast.error('يرجى تحديد تاريخ التأجيل');
          return;
        }
        await createDelay({
          caseId: formData.caseId,
          delayDate: formData.delayDate,
          reason: formData.reason,
          notes: formData.notes,
          createdAt: nowDate,
          updatedAt: nowDate,
        });
        toast.success('تم إضافة التأجيل بنجاح');
      }
      await mutate('/api/cases');
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error('Save delay error:', error);
      toast.error(error instanceof Error ? error.message : 'فشل في حفظ التأجيل');
    }
  }

  async function handleDeleteDelay(id: number) {
    try {
      await deleteDelay(id);
      await mutate('/api/cases');
      toast.success('تم حذف التأجيل');
    } catch (error) {
      console.error('Delete delay error:', error);
      toast.error('فشل في حذف التأجيل');
    }
  }

  function handleExportCsv() {
    if (filteredDelays.length === 0) {
      toast.error('لا توجد تأجيلات لتصديرها');
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    exportRowsToCsv(
      `التأجيلات-${todayStr}.csv`,
      ['رقم القضية', 'الموضوع', 'الجهة القضائية', 'تاريخ التأجيل', 'سبب التأجيل', 'ملاحظات'],
      filteredDelays.map((d) => {
        const c = cases.find((item) => item.id === d.caseId);
        const court = [c?.councilName, c?.courtName, c?.chamber].filter(Boolean).join(' / ');
        return [
          c?.caseNumber || '',
          c?.subject || '',
          court,
          d.delayDate ? toDateInputValue(d.delayDate as any) : 'بدون تاريخ',
          d.reason || '',
          d.notes || '',
        ];
      })
    );
    toast.success('تم تصدير التأجيلات (CSV)');
  }

  return (
    <div className="space-y-4">
      {/* شريط الأدوات والفلاتر */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={filterMode === 'all' ? 'default' : 'outline'}
          size="sm"
          className="rounded-full px-3.5 tabular-nums shadow-soft"
          onClick={() => setFilterMode('all')}
        >
          الكل ({(delays || []).length.toLocaleString('en-US')})
        </Button>
        <Button
          variant={filterMode === 'upcoming' ? 'default' : 'outline'}
          size="sm"
          className="rounded-full px-3.5 tabular-nums shadow-soft"
          onClick={() => setFilterMode('upcoming')}
        >
          <Clock className="w-4 h-4 me-1" />
          القادمة فقط ({upcomingCount.toLocaleString('en-US')})
        </Button>
        <Button
          variant={filterMode === 'undated' ? 'default' : 'outline'}
          size="sm"
          className={
            undatedCount > 0 && filterMode !== 'undated'
              ? 'border-amber-400 text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:border-amber-700'
              : ''
          }
          onClick={() => setFilterMode('undated')}
        >
          <AlertTriangle className="w-4 h-4 me-1" />
          بدون تاريخ ({undatedCount.toLocaleString('en-US')})
        </Button>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={handleExportCsv}>
          <Download className="w-3.5 h-3.5 me-1" />
          تصدير CSV
        </Button>
        <Button onClick={openAddForm} className="shadow-soft shrink-0">
          <Plus className="w-4 h-4 me-1" />
          إضافة تأجيل
        </Button>
      </div>

      {/* قائمة التأجيلات */}
      <div className="space-y-2">
        {filteredDelays.length > 0 ? (
          filteredDelays.map((delay) => {
            const caseData = cases.find((c) => c.id === delay.caseId);
            const hasDate = isValidDate(delay.delayDate);
            const upcoming = isUpcoming(delay.delayDate);
            const courtHierarchy = [caseData?.councilName, caseData?.courtName, caseData?.chamber]
              .filter(Boolean)
              .join(' / ');
            const gcalUrl = hasDate
              ? buildGoogleCalendarUrl({
                  title: `تأجيل جلسة — قضية ${caseData?.caseNumber || 'بدون رقم'}`,
                  date: delay.delayDate,
                  location: courtHierarchy,
                  details: [
                    caseData?.subject ? `الموضوع: ${caseData.subject}` : '',
                    delay.reason ? `سبب التأجيل: ${delay.reason}` : '',
                    delay.notes ? `ملاحظات: ${delay.notes}` : '',
                  ]
                    .filter(Boolean)
                    .join('\n'),
                })
              : null;

            return (
              <Card
                key={delay.id}
                className={`cursor-pointer transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40 ${
                  !hasDate
                    ? 'border-red-300 bg-red-50/40 dark:border-red-800 dark:bg-red-950/20'
                    : upcoming
                    ? 'border-amber-300 bg-amber-50/40 dark:border-amber-700 dark:bg-amber-950/20'
                    : ''
                }`}
                onClick={() => {
                  if (delay.caseId) {
                    setSelectedCaseId(delay.caseId);
                    setActiveSection('cases');
                  }
                }}
              >
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {!hasDate ? (
                          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                        ) : upcoming ? (
                          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                        ) : null}
                        <span className="text-sm font-bold tabular-nums">{caseData?.caseNumber || '—'}</span>
                        {caseData?.subject && (
                          <Badge variant="outline" className="border-gold/40 bg-gold/10 text-xs text-primary rounded-full">
                            {caseData.subject.substring(0, 45)}
                          </Badge>
                        )}
                      </div>
                      {courtHierarchy && (
                        <p className="text-xs text-muted-foreground mt-1">{courtHierarchy}</p>
                      )}
                      <div className="mt-1">
                        <p className="text-sm font-medium">{delay.reason || '—'}</p>
                        {delay.notes && <p className="text-xs text-muted-foreground">{delay.notes}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 ms-2 shrink-0 flex-wrap justify-end" onClick={(e) => e.stopPropagation()}>
                      {!hasDate ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs border-red-300 bg-red-100/80 text-red-800 hover:bg-red-200 dark:bg-red-900/40 dark:text-red-300"
                          onClick={() => openEditForm(delay)}
                        >
                          بدون تاريخ — اضغط للتحديد
                        </Button>
                      ) : (
                        <>
                          <Badge
                            variant={upcoming ? 'default' : 'secondary'}
                            className={`rounded-full text-xs tabular-nums ${upcoming ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400'}`}
                          >
                            <DateDisplay value={delay.delayDate} />
                          </Badge>
                          {gcalUrl && (
                            <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] gap-1" asChild>
                              <a href={gcalUrl} target="_blank" rel="noopener noreferrer" title="إضافة إلى تقويم قوقل">
                                <CalendarPlus className="w-3.5 h-3.5 text-gold" />
                                <span className="hidden sm:inline">تقويم قوقل</span>
                              </a>
                            </Button>
                          )}
                        </>
                      )}
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditForm(delay)}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => {
                          if (delay.id) handleDeleteDelay(delay.id);
                        }}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card>
            <CardContent className="p-8 text-center">
              <Clock className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
              <p className="text-muted-foreground">
                {filterMode === 'undated'
                  ? 'ممتاز! جميع التأجيلات تحتوي على تواريخ محددة'
                  : filterMode === 'upcoming'
                  ? 'لا توجد تأجيلات قادمة'
                  : 'لا توجد تأجيلات'}
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* نافذة إضافة/تعديل */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />{editingDelay ? 'تعديل التأجيل' : 'إضافة تأجيل جديد'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label className="text-xs font-semibold">القضية</Label>
              <Select
                value={formData.caseId?.toString() || ''}
                onValueChange={(v) => setFormData({ ...formData, caseId: Number(v) })}
              >
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="اختر القضية" /></SelectTrigger>
                <SelectContent>
                  {cases.map((c) => (
                    <SelectItem key={c.id} value={c.id!.toString()}>
                      {c.caseNumber || '—'} - {c.subject?.substring(0, 30)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">تاريخ التأجيل *</Label>
              <Input
                className="rounded-xl"
                type="date"
                dir="ltr"
                required
                value={toDateInputValue(formData.delayDate as any)}
                onChange={(e) => setFormData({ ...formData, delayDate: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">سبب التأجيل</Label>
              <Input
                className="rounded-xl"
                value={formData.reason || ''}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="سبب التأجيل"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">ملاحظات</Label>
              <Textarea
                className="rounded-xl"
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="ملاحظات"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>إلغاء</Button>
            <Button onClick={saveDelay} className="shadow-soft">حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
