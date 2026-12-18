'use client';

import React, { useState, useMemo } from 'react';
import { usePayments, createPayment, updatePayment, deletePayment } from '@/lib/api';
import { formatCurrency, PAYMENT_CATEGORIES, formatDate } from '@/lib/constants';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import {
  Plus,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Pencil,
  Trash2,
} from 'lucide-react';

interface Payment {
  id?: number;
  type?: string;
  category?: string;
  amount?: number;
  caseNumber?: string;
  date?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export function PaymentsManager() {
  const [showForm, setShowForm] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [formData, setFormData] = useState<Partial<Payment>>({});
  const [filterType, setFilterType] = useState<string>('all');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');

  const { payments } = usePayments();

  const filteredPayments = useMemo(() => {
    let filtered = [...payments];
    if (filterType !== 'all') {
      filtered = filtered.filter((p) => p.type === filterType);
    }
    if (filterDateFrom) {
      const fromTime = new Date(filterDateFrom).getTime();
      filtered = filtered.filter((p) => {
        if (!p.date) return false;
        const d = new Date(p.date as any).getTime();
        return !isNaN(d) && d >= fromTime;
      });
    }
    if (filterDateTo) {
      const toTime = new Date(filterDateTo).getTime() + 24 * 60 * 60 * 1000 - 1; // include end of day
      filtered = filtered.filter((p) => {
        if (!p.date) return false;
        const d = new Date(p.date as any).getTime();
        return !isNaN(d) && d <= toTime;
      });
    }
    return filtered.sort((a, b) => {
      const da = a.date ? new Date(a.date as any).getTime() : 0;
      const db = b.date ? new Date(b.date as any).getTime() : 0;
      return db - da;
    });
  }, [payments, filterType, filterDateFrom, filterDateTo]);

  const totalIncome = filteredPayments
    .filter((p) => p.type === 'income')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  const totalExpense = filteredPayments
    .filter((p) => p.type === 'expense')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  const netAmount = totalIncome - totalExpense;

  function resetForm() {
    setFormData({});
    setEditingPayment(null);
  }

  function openAddForm(type?: string) {
    resetForm();
    if (type) setFormData({ type });
    setShowForm(true);
  }

  function openEditForm(payment: Payment) {
    setEditingPayment(payment);
    setFormData({ ...payment });
    setShowForm(true);
  }

  async function savePayment() {
    const amt = Number(formData.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error('يرجى إدخال مبلغ صحيح أكبر من الصفر');
      return;
    }
    try {
      const now = new Date();
      if (editingPayment?.id) {
        await updatePayment(editingPayment.id, { ...formData, updatedAt: now });
        toast.success('تم تحديث الدفعة بنجاح');
      } else {
        await createPayment({ ...formData, createdAt: now, updatedAt: now });
        toast.success('تم إضافة الدفعة بنجاح');
      }
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error('Save payment error:', error);
      toast.error('فشل في حفظ الدفعة');
    }
  }

  async function handleDeletePayment(id: number) {
    try {
      await deletePayment(id);
      toast.success('تم حذف الدفعة');
    } catch (error) {
      console.error('Delete payment error:', error);
      toast.error('فشل في حذف الدفعة');
    }
  }

  return (
    <div className="space-y-4">
      {/* بطاقات الملخص */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">الإيرادات</p>
                <p className="font-display text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(totalIncome)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <TrendingDown className="w-4 h-4 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">المصروفات</p>
                <p className="font-display text-xl font-bold tabular-nums text-red-700 dark:text-red-400">{formatCurrency(totalExpense)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gold/40 transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary">
                <DollarSign className="h-5 w-5 text-gold" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">الصافي</p>
                <p className={`font-display text-xl font-bold tabular-nums ${netAmount >= 0 ? 'text-primary' : 'text-red-700 dark:text-red-400'}`}>{formatCurrency(netAmount)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* أزرار وفلاتر */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Button onClick={() => openAddForm('income')} className="shrink-0 bg-emerald-600 shadow-soft hover:bg-emerald-700">
          <Plus className="w-4 h-4 me-1" />
          إيراد
        </Button>
        <Button variant="outline" onClick={() => openAddForm('expense')} className="shrink-0 border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20">
          <Plus className="w-4 h-4 me-1" />
          مصروف
        </Button>
        <div className="flex-1" />
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-32 rounded-xl">
            <SelectValue placeholder="النوع" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">الكل</SelectItem>
            <SelectItem value="income">إيرادات</SelectItem>
            <SelectItem value="expense">مصروفات</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="w-full rounded-xl tabular-nums sm:w-40" />
        <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="w-40 rounded-xl tabular-nums" />
      </div>

      {/* قائمة المدفوعات */}
      <div className="space-y-2">
        {filteredPayments.length > 0 ? (
          filteredPayments.map((payment) => (
            <Card key={payment.id} className="transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={payment.type === 'income' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'}>
                        {payment.type === 'income' ? 'إيراد' : 'مصروف'}
                      </Badge>
                      <Badge variant="outline" className="border-gold/40 bg-gold/10 text-xs text-primary rounded-full">{payment.category || '—'}</Badge>
                      {payment.caseNumber && <span className="text-xs tabular-nums text-muted-foreground">قضية: {payment.caseNumber}</span>}
                    </div>
                    {payment.notes && <p className="text-xs text-muted-foreground mt-1">{payment.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 ms-2">
                    <span className={`font-display text-lg font-bold tabular-nums ${payment.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                      {payment.type === 'income' ? '+' : '-'}{formatCurrency(payment.amount)}
                    </span>
                    <Badge variant="outline" className="text-xs tabular-nums rounded-full"><DateDisplay value={payment.date} /></Badge>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditForm(payment)}>
                      <Pencil className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => payment.id && handleDeletePayment(payment.id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent className="p-8 text-center">
              <DollarSign className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
              <p className="text-muted-foreground">لا توجد مدفوعات مسجلة</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* نافذة إضافة/تعديل */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />{editingPayment ? 'تعديل الدفعة' : 'إضافة دفعة جديدة'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs font-semibold">النوع</Label>
                <Select value={formData.type || ''} onValueChange={(v) => setFormData({ ...formData, type: v })}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="اختر النوع" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">إيراد</SelectItem>
                    <SelectItem value="expense">مصروف</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold">الفئة</Label>
                <Select value={formData.category || ''} onValueChange={(v) => setFormData({ ...formData, category: v === '_empty' ? '' : v })}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="اختر الفئة" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_empty">—</SelectItem>
                    {PAYMENT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">المبلغ (د.ج)</Label>
              <Input
                className="rounded-xl"
                type="number"
                value={formData.amount ?? ''}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value ? Number(e.target.value) : undefined })}
                placeholder="0"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">رقم القضية</Label>
              <Input
                className="rounded-xl"
                value={formData.caseNumber || ''}
                onChange={(e) => setFormData({ ...formData, caseNumber: e.target.value })}
                placeholder="رقم القضية (اختياري)"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">التاريخ</Label>
              <Input
                className="rounded-xl"
                type="date"
                dir="ltr"
                value={toDateInputValue(formData.date as any)}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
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
            <Button onClick={savePayment} className="shadow-soft">حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
