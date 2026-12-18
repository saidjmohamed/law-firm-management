'use client';

import React, { useState, useMemo } from 'react';
import { useLawyers, useCases, useParties, useBarAssociations, createLawyer, updateLawyer, deleteLawyer } from '@/lib/api';
import { WILAYAS, STATUS_COLORS } from '@/lib/constants';
import { useAppStore } from '@/lib/store';
import { DuplicateAlert, findDuplicateLawyers } from '@/components/ui/duplicate-alert';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { ComboboxInput } from '@/components/ui/combobox-input';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Phone,
  Mail,
  MapPin,
  ChevronLeft,
  Scale,
  UserCircle,
  Briefcase,
  Hash,
  Building2,
} from 'lucide-react';

interface Lawyer {
  id?: number;
  name?: string;
  phone?: string;
  phone2?: string;
  email?: string;
  address?: string;
  wilaya?: number | null;
  barNumber?: string;
  barAssociation?: string;
  specialty?: string;
  source?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
  _count?: { parties: number };
}

function LawyersSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 w-40 rounded-xl" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-36" />
                  <div className="flex gap-3">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
                <div className="flex gap-1">
                  <Skeleton className="h-8 w-8 rounded-md" />
                  <Skeleton className="h-8 w-8 rounded-md" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function Lawyers() {
  const [showForm, setShowForm] = useState(false);
  const [editingLawyer, setEditingLawyer] = useState<Lawyer | null>(null);
  const [viewingLawyer, setViewingLawyer] = useState<Lawyer | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState<Partial<Lawyer>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<any[] | null>(null);
  const [forceSave, setForceSave] = useState(false);

  const { selectedLawyerId, setSelectedLawyerId, setSelectedCaseId, setActiveSection } = useAppStore();

  const { lawyers, isLoading } = useLawyers();
  const { cases } = useCases();
  const { parties } = useParties();
  const { barAssociations } = useBarAssociations();

  // استخراج أسماء محامي الأطراف من كل القضايا
  const partiesLawyerNames = useMemo(() => {
    const names = new Set<string>();
    parties?.forEach((p: any) => {
      if (p.lawyerName?.trim()) names.add(p.lawyerName.trim());
    });
    // استبعاد الأسماء الموجودة بالفعل في دفتر المحامين وتطبيق البحث
    const lawyerNames = new Set(lawyers.map((l: Lawyer) => l.name?.trim()).filter(Boolean));
    const q = searchTerm.trim().toLowerCase();
    return Array.from(names)
      .filter(n => !lawyerNames.has(n))
      .filter(n => !q || n.toLowerCase().includes(q));
  }, [parties, lawyers, searchTerm]);

  const filteredLawyers = useMemo(() => {
    return lawyers.filter((l: Lawyer) =>
      !searchTerm ||
      l.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.phone?.includes(searchTerm) ||
      l.barNumber?.includes(searchTerm) ||
      l.barAssociation?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.specialty?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [lawyers, searchTerm]);

  // عند اختيار محامي من البحث الشامل
  React.useEffect(() => {
    if (selectedLawyerId) {
      const lawyer = lawyers.find((l: Lawyer) => l.id === selectedLawyerId);
      if (lawyer) {
        setViewingLawyer(lawyer);
        setSelectedLawyerId(null);
      }
    }
  }, [selectedLawyerId, lawyers, setSelectedLawyerId]);

  // كشف التكرارات أثناء الكتابة — يجب أن يُستدعى قبل أي return
  const liveDuplicates = useMemo(() => {
    if (!formData.name?.trim() || editingLawyer?.id) return [];
    return findDuplicateLawyers(formData.name || '', formData.barNumber || '', lawyers, editingLawyer?.id);
  }, [formData.name, formData.barNumber, lawyers, editingLawyer]);

  if (isLoading) {
    return <LawyersSkeleton />;
  }

  function resetForm() {
    setFormData({});
    setEditingLawyer(null);
    setDuplicateWarning(null);
    setForceSave(false);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(lawyer: Lawyer) {
    setEditingLawyer(lawyer);
    setFormData({ ...lawyer });
    setShowForm(true);
  }

  async function saveLawyer() {
    try {
      const now = new Date();

      // كشف التكرارات قبل الحفظ (فقط عند الإضافة)
      if (!editingLawyer?.id && !forceSave) {
        const dupes = findDuplicateLawyers(formData.name || '', formData.barNumber || '', lawyers);
        if (dupes.length > 0) {
          setDuplicateWarning(dupes);
          return;
        }
      }

      if (editingLawyer?.id) {
        await updateLawyer(editingLawyer.id, { ...formData, updatedAt: now });
        toast.success('تم تحديث المحامي بنجاح');
      } else {
        await createLawyer({
          ...formData,
          barAssociation: formData.barAssociation?.trim() || null,
          source: 'manual',
          createdAt: now,
          updatedAt: now,
        });
        toast.success('تم إضافة المحامي بنجاح');
      }
      setForceSave(false);
      setDuplicateWarning(null);
      setShowForm(false);
      resetForm();
    } catch (error: any) {
      // التعامل مع خطأ 409 من الخادم (تكرار)
      if (error?.message?.includes('محامي بنفس')) {
        toast.error('محامي بنفس الاسم أو رقم القيد موجود بالفعل!');
        return;
      }
      console.error('Save lawyer error:', error);
      toast.error('فشل في حفظ المحامي');
    }
  }

  async function handleDeleteLawyer(id: number) {
    try {
      await deleteLawyer(id);
      setDeleteConfirm(null);
      if (viewingLawyer?.id === id) setViewingLawyer(null);
      toast.success('تم حذف المحامي');
    } catch (error) {
      console.error('Delete lawyer error:', error);
      toast.error('فشل في حذف المحامي');
    }
  }

  // عرض تفاصيل المحامي
  if (viewingLawyer) {
    const lawyerParties = parties.filter((p: any) =>
      p.lawyerName?.trim() && p.lawyerName.trim() === viewingLawyer.name?.trim()
    );
    const wilayaName = WILAYAS.find((w) => w.code === viewingLawyer.wilaya)?.name;

    return (
      <>
      {/* نافذة إضافة/تعديل — موجودة دائماً */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />
              {editingLawyer ? 'تعديل المحامي' : 'إضافة محامي جديد'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label className="text-xs font-semibold">الاسم واللقب *</Label>
              <Input
                value={formData.name || ''}
                onChange={(e) => { setFormData({ ...formData, name: e.target.value }); setDuplicateWarning(null); setForceSave(false); }}
                placeholder="الاسم واللقب"
                className={`h-11 ${liveDuplicates.length > 0 && !editingLawyer?.id ? 'border-amber-400 focus-visible:ring-amber-400' : ''}`}
              />
            </div>
            {/* تنبيه التكرارات */}
            {(duplicateWarning && duplicateWarning.length > 0) ? (
              <DuplicateAlert
                duplicates={duplicateWarning}
                entityType="محامي"
                onForceProceed={() => { setForceSave(true); saveLawyer(); }}
                onDismiss={() => setDuplicateWarning(null)}
              />
            ) : liveDuplicates.length > 0 && !editingLawyer?.id ? (
              <DuplicateAlert
                duplicates={liveDuplicates}
                entityType="محامي"
                onForceProceed={() => { setForceSave(true); saveLawyer(); }}
                onDismiss={() => setDuplicateWarning(null)}
                extraInfo="يوجد محامي بنفس البيانات، قد يكون تكراراً:"
              />
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">الهاتف</Label>
                <Input
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="رقم الهاتف"
                  className="h-11"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">هاتف ثاني</Label>
                <Input
                  value={formData.phone2 || ''}
                  onChange={(e) => setFormData({ ...formData, phone2: e.target.value })}
                  placeholder="رقم هاتف ثاني"
                  className="h-11"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">البريد الإلكتروني</Label>
              <Input
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="البريد الإلكتروني"
                className="h-11"
                type="email"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">رقم القيد في النقابة</Label>
                <Input
                  value={formData.barNumber || ''}
                  onChange={(e) => setFormData({ ...formData, barNumber: e.target.value })}
                  placeholder="رقم القيد"
                  className="h-11"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">التخصص</Label>
                <Select value={formData.specialty || ''} onValueChange={(v) => setFormData({ ...formData, specialty: v })}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="اختر التخصص" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="محام لدى المجلس">محام لدى المجلس</SelectItem>
                    <SelectItem value="محام معتمد">محام معتمد</SelectItem>
                    <SelectItem value="محام مسجل">محام مسجل</SelectItem>
                    <SelectItem value="محام متدرب">محام متدرب</SelectItem>
                    <SelectItem value="أخرى">أخرى</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">النقابة</Label>
              <ComboboxInput
                value={formData.barAssociation || ''}
                onChange={(v) => setFormData({ ...formData, barAssociation: v })}
                suggestions={barAssociations}
                placeholder="مثال: نقابة قسنطينة..."
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">الولاية</Label>
              <Select value={formData.wilaya ? String(formData.wilaya) : '0'} onValueChange={(v) => setFormData({ ...formData, wilaya: v === '0' ? null : Number(v) })}>
                <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="اختر الولاية" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">—</SelectItem>
                  {WILAYAS.map((w) => (
                    <SelectItem key={w.code} value={w.code.toString()}>{w.code.toLocaleString('en-US')} - {w.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">العنوان</Label>
              <Input
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="العنوان"
                className="h-11"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">ملاحظات</Label>
              <Textarea
                className="rounded-xl"
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="ملاحظات إضافية"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>إلغاء</Button>
            <Button onClick={saveLawyer} className="shadow-soft" disabled={!formData.name?.trim()}>
              حفظ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setViewingLawyer(null)} className="touch-target">
            <ChevronLeft className="w-4 h-4 me-1" />
            العودة
          </Button>
        </div>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary shadow-soft">
                  <Scale className="h-6 w-6 text-gold" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold">{viewingLawyer.name || '—'}</h2>
                  {viewingLawyer.specialty && (
                    <Badge variant="secondary" className="mt-0.5 border border-gold/40 bg-gold/10 text-xs text-primary rounded-full">{viewingLawyer.specialty}</Badge>
                  )}
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => openEditForm(viewingLawyer)} className="touch-target">
                <Pencil className="w-3 h-3 me-1" />
                تعديل
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              {viewingLawyer.phone && (
                <div className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors" onClick={() => { navigator.clipboard.writeText(viewingLawyer.phone!); toast.success('تم نسخ رقم الهاتف'); }}>
                  <Phone className="h-4 w-4 shrink-0 text-gold" />
                  <span className="tabular-nums">{viewingLawyer.phone}</span>
                  <span className="text-[10px] text-muted-foreground">(نسخ)</span>
                </div>
              )}
              {viewingLawyer.phone2 && (
                <div className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors" onClick={() => { navigator.clipboard.writeText(viewingLawyer.phone2!); toast.success('تم نسخ رقم الهاتف'); }}>
                  <Phone className="h-4 w-4 shrink-0 text-gold" />
                  <span className="tabular-nums">{viewingLawyer.phone2}</span>
                  <span className="text-[10px] text-muted-foreground">(نسخ)</span>
                </div>
              )}
              {viewingLawyer.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-gold" />
                  <span className="truncate">{viewingLawyer.email}</span>
                </div>
              )}
              {wilayaName && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-gold" />
                  <span>{wilayaName}</span>
                </div>
              )}
              {viewingLawyer.barNumber && (
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 shrink-0 text-gold" />
                  <span>رقم القيد: {viewingLawyer.barNumber}</span>
                </div>
              )}
              {viewingLawyer.barAssociation && (
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 shrink-0 text-gold" />
                  <span>{viewingLawyer.barAssociation}</span>
                </div>
              )}
              {viewingLawyer.address && (
                <div className="col-span-2 text-muted-foreground">{viewingLawyer.address}</div>
              )}
            </div>

            {viewingLawyer.notes && (
              <div className="rounded-xl border-s-4 border-gold bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground mb-1">ملاحظات</p>
                <p className="text-sm leading-relaxed">{viewingLawyer.notes}</p>
              </div>
            )}

            {/* القضايا المرتبطة */}
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground flex items-center gap-1 font-semibold">
                <Briefcase className="w-3 h-3" />
                القضايا المرتبطة ({lawyerParties.length.toLocaleString('en-US')})
              </p>
              {lawyerParties.length > 0 ? (
                lawyerParties.map((p: any) => {
                  const relatedCase = cases?.find((c: any) => c.id === p.caseId);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border p-2.5 transition-colors hover:border-gold/50 hover:bg-gold/5"
                    >
                      <div className="min-w-0 flex-1">
                        {relatedCase ? (
                          <>
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-bold tabular-nums">{relatedCase.caseNumber || '—'}</span>
                              {relatedCase.status && (
                                <Badge className={`rounded-full text-[10px] px-1.5 ${STATUS_COLORS[relatedCase.status] || ''}`}>
                                  {relatedCase.status}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{relatedCase.subject || '—'}</p>
                          </>
                        ) : (
                          <p className="text-sm font-medium truncate">{p.name || '—'}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {p.name && <span>يمثل: {p.name}</span>}
                          {p.name && p.role && <span> — </span>}
                          {p.role === 'plaintiff' ? 'مدعي' : p.role === 'defendant' ? 'مدعى عليه' : p.role || ''}
                        </p>
                      </div>
                      {relatedCase && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs font-medium text-primary hover:underline hover:underline-offset-4 shrink-0"
                          onClick={() => {
                            setSelectedCaseId(relatedCase.id);
                            setActiveSection('cases');
                          }}
                        >
                          عرض القضية
                        </Button>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-3 space-y-1">
                  <p className="text-sm text-muted-foreground">لا توجد قضايا مرتبطة بهذا المحامي</p>
                  <p className="text-[10px] text-muted-foreground/60">يتم الربط تلقائياً عند إضافة اسم المحامي في أطراف القضية</p>
                </div>
              )}
            </div>

            <Button
              variant="destructive"
              size="sm"
              onClick={() => viewingLawyer.id && setDeleteConfirm(viewingLawyer.id)}
              className="touch-target"
            >
              <Trash2 className="w-3 h-3 me-1" />
              حذف
            </Button>
          </CardContent>
        </Card>

        <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 font-display text-lg font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />تأكيد الحذف</AlertDialogTitle>
              <AlertDialogDescription>هل أنت متأكد من حذف هذا المحامي من دفتر المحامين؟</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={() => deleteConfirm && handleDeleteLawyer(deleteConfirm)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                حذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* شريط البحث */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gold" />
          <Input
            placeholder="بحث بالاسم، الهاتف، رقم القيد، التخصص..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-11 rounded-xl pe-9 shadow-soft"
          />
        </div>
        <Button onClick={openAddForm} className="shadow-soft shrink-0 h-11 touch-target">
          <Plus className="w-4 h-4 me-1" />
          إضافة محامي
        </Button>
      </div>

      {/* محامو الأطراف المستخرجون من القضايا */}
      {partiesLawyerNames.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
            <Briefcase className="w-3 h-3" />
            محامو الأطراف المستخرجون من القضايا ({partiesLawyerNames.length.toLocaleString('en-US')})
          </p>
          <div className="space-y-1">
            {partiesLawyerNames.map((name) => {
              const relatedCount = parties?.filter((p: any) => p.lawyerName?.trim() === name).length || 0;
              return (
                <Card key={name} className="border-s-4 border-s-slate-300 transition-all duration-200 hover:shadow-card dark:border-s-slate-600">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{name}</span>
                          <Badge variant="outline" className="text-[10px] text-muted-foreground rounded-full">مستخرج من القضايا</Badge>
                        </div>
                        {relatedCount > 0 && (
                          <span className="text-xs text-muted-foreground">{relatedCount.toLocaleString('en-US')} قضية مرتبطة</span>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs font-medium text-primary hover:underline hover:underline-offset-4"
                        onClick={() => {
                          setFormData({ name, source: 'auto' });
                          setShowForm(true);
                        }}
                      >
                        <Plus className="w-3 h-3 me-1" />
                        إضافة للدفتر
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* قائمة المحامين */}
      <div className="space-y-2">
        {filteredLawyers.length > 0 ? (
          filteredLawyers.map((lawyer: Lawyer) => {
            const wilayaName = WILAYAS.find((w) => w.code === lawyer.wilaya)?.name;
            const partiesCount = lawyer._count?.parties || 0;
            return (
              <Card
                key={lawyer.id}
                className="cursor-pointer border-s-4 border-s-gold transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40"
                onClick={() => setViewingLawyer(lawyer)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary">
                          <Scale className="h-5 w-5 text-gold" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-display text-base font-bold">{lawyer.name || '—'}</p>
                            {lawyer.specialty && (
                              <Badge variant="outline" className="border-gold/40 bg-gold/10 px-1.5 py-0 text-[10px] text-primary rounded-full">{lawyer.specialty}</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                            {lawyer.phone && (
                              <span
                                className="tabular-nums cursor-pointer hover:text-primary transition-colors"
                                onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(lawyer.phone!); toast.success('تم نسخ رقم الهاتف'); }}
                              >
                                <span dir="ltr">{lawyer.phone}</span>
                                <span className="text-[9px] text-muted-foreground/60 ms-0.5">نسخ</span>
                              </span>
                            )}
                            {wilayaName && <span>{wilayaName}</span>}
                            {lawyer.barNumber && <span>قيد: {lawyer.barNumber}</span>}
                            {lawyer.barAssociation && <span className="flex items-center gap-0.5"><Building2 className="w-3 h-3" />{lawyer.barAssociation}</span>}
                            {lawyer.address && (
                              <span className="text-muted-foreground/60 truncate max-w-[120px]">{lawyer.address}</span>
                            )}
                            {partiesCount > 0 && (
                              <span className="font-semibold tabular-nums text-primary">
                                {partiesCount.toLocaleString('en-US')} قضية
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 touch-target"
                        onClick={(e) => { e.stopPropagation(); openEditForm(lawyer); }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 touch-target text-destructive hover:text-destructive"
                        onClick={(e) => { e.stopPropagation(); if (lawyer.id) setDeleteConfirm(lawyer.id); }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
              <div className="flex flex-col items-center gap-2">
                <UserCircle className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
                <p className="text-muted-foreground">لا يوجد محامون في الدفتر</p>
                <p className="text-xs text-muted-foreground">اضغط على "إضافة محامي" لإضافة محامي جديد</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* نافذة إضافة/تعديل */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />
              {editingLawyer ? 'تعديل المحامي' : 'إضافة محامي جديد'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label className="text-xs font-semibold">الاسم واللقب *</Label>
              <Input
                value={formData.name || ''}
                onChange={(e) => { setFormData({ ...formData, name: e.target.value }); setDuplicateWarning(null); setForceSave(false); }}
                placeholder="الاسم واللقب"
                className={`h-11 ${liveDuplicates.length > 0 && !editingLawyer?.id ? 'border-amber-400 focus-visible:ring-amber-400' : ''}`}
              />
            </div>
            {/* تنبيه التكرارات */}
            {(duplicateWarning && duplicateWarning.length > 0) ? (
              <DuplicateAlert
                duplicates={duplicateWarning}
                entityType="محامي"
                onForceProceed={() => { setForceSave(true); saveLawyer(); }}
                onDismiss={() => setDuplicateWarning(null)}
              />
            ) : liveDuplicates.length > 0 && !editingLawyer?.id ? (
              <DuplicateAlert
                duplicates={liveDuplicates}
                entityType="محامي"
                onForceProceed={() => { setForceSave(true); saveLawyer(); }}
                onDismiss={() => setDuplicateWarning(null)}
                extraInfo="يوجد محامي بنفس البيانات، قد يكون تكراراً:"
              />
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">الهاتف</Label>
                <Input
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="رقم الهاتف"
                  className="h-11"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">هاتف ثاني</Label>
                <Input
                  value={formData.phone2 || ''}
                  onChange={(e) => setFormData({ ...formData, phone2: e.target.value })}
                  placeholder="رقم هاتف ثاني"
                  className="h-11"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">البريد الإلكتروني</Label>
              <Input
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="البريد الإلكتروني"
                className="h-11"
                type="email"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">رقم القيد في النقابة</Label>
                <Input
                  value={formData.barNumber || ''}
                  onChange={(e) => setFormData({ ...formData, barNumber: e.target.value })}
                  placeholder="رقم القيد"
                  className="h-11"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">التخصص</Label>
                <Select value={formData.specialty || ''} onValueChange={(v) => setFormData({ ...formData, specialty: v })}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="اختر التخصص" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="محام لدى المجلس">محام لدى المجلس</SelectItem>
                    <SelectItem value="محام معتمد">محام معتمد</SelectItem>
                    <SelectItem value="محام مسجل">محام مسجل</SelectItem>
                    <SelectItem value="محام متدرب">محام متدرب</SelectItem>
                    <SelectItem value="أخرى">أخرى</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">النقابة</Label>
              <ComboboxInput
                value={formData.barAssociation || ''}
                onChange={(v) => setFormData({ ...formData, barAssociation: v })}
                suggestions={barAssociations}
                placeholder="مثال: نقابة قسنطينة..."
              />
              {barAssociations.length === 0 && (
                <p className="text-[10px] text-muted-foreground mt-1">
                  اكتب اسم النقابة — ستُحفظ وتظهر تلقائياً في المرات القادمة
                </p>
              )}
            </div>
            <div>
              <Label className="text-xs font-semibold">الولاية</Label>
              <Select value={formData.wilaya ? String(formData.wilaya) : '0'} onValueChange={(v) => setFormData({ ...formData, wilaya: v === '0' ? null : Number(v) })}>
                <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="اختر الولاية" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">—</SelectItem>
                  {WILAYAS.map((w) => (
                    <SelectItem key={w.code} value={w.code.toString()}>{w.code.toLocaleString('en-US')} - {w.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">العنوان</Label>
              <Input
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="العنوان"
                className="h-11"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">ملاحظات</Label>
              <Textarea
                className="rounded-xl"
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="ملاحظات إضافية"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>إلغاء</Button>
            <Button onClick={saveLawyer} className="shadow-soft" disabled={!formData.name?.trim()}>
              حفظ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تأكيد الحذف */}
      <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 font-display text-lg font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>هل أنت متأكد من حذف هذا المحامي من دفتر المحامين؟</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && handleDeleteLawyer(deleteConfirm)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
