'use client';

import React, { useState, useMemo } from 'react';
import { useDelays, useCases, createDelay, updateDelay, deleteDelay } from '@/lib/api';
import { formatDate } from '@/lib/constants';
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
} from 'lucide-react';

interface Delay {
  id?: number;
  caseId?: number;
  delayDate?: string;
  reason?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export function DelaysManager() {
  const { setSelectedCaseId, setActiveSection } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [editingDelay, setEditingDelay] = useState<Delay | null>(null);
  const [formData, setFormData] = useState<Partial<Delay>>({});
  const [filterUpcoming, setFilterUpcoming] = useState(false);

  const { delays } = useDelays();
  const { cases } = useCases();

  const startOfToday = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);

  const filteredDelays = useMemo(() => {
    let filtered = [...delays];
    if (filterUpcoming) {
      filtered = filtered.filter((d) => d.delayDate && new Date(d.delayDate) >= startOfToday);
    }
    return filtered.sort((a, b) => {
      const da = a.delayDate ? new Date(a.delayDate as any).getTime() : 0;
      const db = b.delayDate ? new Date(b.delayDate as any).getTime() : 0;
      return da - db;
    });
  }, [delays, filterUpcoming]);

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
        // إرسال فقط الحقول المسموح بها (بدون علاقة case)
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
      // تحديث cache القضايا أيضاً لكي تظهر في لوحة التحكم
      await mutate('/api/cases');
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error('Save delay error:', error);
      toast.error('فشل في حفظ التأجيل');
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

  const isUpcoming = (date?: string | Date | null) => {
    if (!date) return false;
    const d = new Date(date);
    return !isNaN(d.getTime()) && d >= startOfToday;
  };

  return (
    <div className="space-y-4">
      {/* شريط الأدوات */}
      <div className="flex items-center gap-3">
        <Button
          variant={filterUpcoming ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilterUpcoming(!filterUpcoming)}
        >
          <Clock className="w-4 h-4 ml-1" />
          القادمة فقط
        </Button>
        <div className="flex-1" />
        <Button onClick={openAddForm} className="bg-teal-600 hover:bg-teal-700 shrink-0">
          <Plus className="w-4 h-4 ml-1" />
          إضافة تأجيل
        </Button>
      </div>

      {/* قائمة التأجيلات */}
      <div className="space-y-2">
        {filteredDelays.length > 0 ? (
          filteredDelays.map((delay) => {
            const caseData = cases.find((c) => c.id === delay.caseId);
            const upcoming = isUpcoming(delay.delayDate);

            return (
              <Card
                key={delay.id}
                className={`cursor-pointer hover:shadow-md transition-shadow ${upcoming ? 'border-amber-300 dark:border-amber-700' : ''}`}
                onClick={() => {
                  if (delay.caseId) {
                    setSelectedCaseId(delay.caseId);
                    setActiveSection('cases');
                  }
                }}
              >
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {upcoming && (
                          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                        <span className="text-sm font-medium">{caseData?.caseNumber || '—'}</span>
                        <Badge variant="outline" className="text-xs">{caseData?.subject?.substring(0, 40) || ''}</Badge>
                      </div>
                      <div className="mt-1">
                        <p className="text-sm">{delay.reason || '—'}</p>
                        {delay.notes && <p className="text-xs text-muted-foreground">{delay.notes}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mr-2">
                      <Badge variant={upcoming ? 'default' : 'secondary'} className={`text-xs ${upcoming ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' : ''}`}>
                        <DateDisplay value={delay.delayDate} />
                      </Badge>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); openEditForm(delay); }}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={(e) => { e.stopPropagation(); if (delay.id) handleDeleteDelay(delay.id); }}>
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
              <Clock className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground">لا توجد تأجيلات</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* نافذة إضافة/تعديل */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingDelay ? 'تعديل التأجيل' : 'إضافة تأجيل جديد'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label className="text-xs">القضية</Label>
              <Select
                value={formData.caseId?.toString() || ''}
                onValueChange={(v) => setFormData({ ...formData, caseId: Number(v) })}
              >
                <SelectTrigger><SelectValue placeholder="اختر القضية" /></SelectTrigger>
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
              <Label className="text-xs">تاريخ التأجيل</Label>
              <Input
                type="date"
                dir="ltr"
                value={toDateInputValue(formData.delayDate as any)}
                onChange={(e) => setFormData({ ...formData, delayDate: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">سبب التأجيل</Label>
              <Input
                value={formData.reason || ''}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="سبب التأجيل"
              />
            </div>
            <div>
              <Label className="text-xs">ملاحظات</Label>
              <Textarea
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="ملاحظات"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>إلغاء</Button>
            <Button onClick={saveDelay} className="bg-teal-600 hover:bg-teal-700">حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
