'use client';

import React, { useState } from 'react';
import { useArchives, useCases, updateCase, deleteArchive } from '@/lib/api';
import { STATUS_COLORS, formatDate } from '@/lib/constants';
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DateDisplay } from '@/components/ui/date-display';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  Archive,
  RotateCcw,
  Eye,
  Trash2,
  ChevronLeft,
} from 'lucide-react';

interface ArchiveItem {
  id?: number;
  caseId?: number;
  caseData: string;
  archiveDate?: string;
  createdAt?: Date;
}

export function ArchivesManager() {
  const { setSelectedCaseId, setActiveSection } = useAppStore();
  const [viewingArchive, setViewingArchive] = useState<number | null>(null);
  const [restoreConfirm, setRestoreConfirm] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const { archives: rawArchives } = useArchives();
  const { cases } = useCases();
  const archives = React.useMemo(() => {
    const archivedCaseIds = new Set(rawArchives.map((a) => a.caseId).filter(Boolean));
    const fallbackArchived = (cases || [])
      .filter((c: any) => c.status === 'مؤرشفة' && !archivedCaseIds.has(c.id))
      .map((c: any) => ({
        id: -(c.id || 0),
        caseId: c.id,
        caseData: JSON.stringify(c),
        archiveDate: c.updatedAt || c.createdAt,
        createdAt: c.createdAt,
        isVirtual: true,
      }));
    return [...rawArchives, ...fallbackArchived];
  }, [rawArchives, cases]);

  const selectedArchive = archives.find((a) => a.id === viewingArchive);
  const archiveData = selectedArchive ? (() => {
    try {
      const parsed = JSON.parse(selectedArchive.caseData);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  })() : null;

  async function restoreFromArchive(archiveId: number) {
    const archive = archives.find((a) => a.id === archiveId);
    if (!archive || !archive.caseId) return;

    // إعادة حالة القضية إلى جارية
    await updateCase(archive.caseId, {
      status: 'جارية',
      updatedAt: new Date(),
    });

    // حذف من الأرشيف إذا كان سجلاً فعلياً
    if (archiveId > 0) await deleteArchive(archiveId);
    setRestoreConfirm(null);
    toast.success('تم استعادة القضية من الأرشيف');
  }

  async function handleDeleteArchive(archiveId: number) {
    if (archiveId > 0) {
      await deleteArchive(archiveId);
    } else {
      const arch = archives.find((a) => a.id === archiveId);
      if (arch?.caseId) await updateCase(arch.caseId, { status: 'جارية', updatedAt: new Date() });
    }
    setDeleteConfirm(null);
    setViewingArchive(null);
    toast.success('تم حذف الأرشيف');
  }

  // عرض تفاصيل الأرشيف
  if (viewingArchive !== null && archiveData) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setViewingArchive(null)}>
            <ChevronLeft className="w-4 h-4 me-1" />
            العودة
          </Button>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 font-display text-xl font-bold tabular-nums"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />{archiveData.caseNumber || '—'}</CardTitle>
              <Badge className="bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400 rounded-full">مؤرشفة</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm font-medium">{archiveData.subject || '—'}</p>

            <div className="grid grid-cols-2 gap-3 text-sm [&>div]:rounded-xl [&>div]:bg-muted/40 [&>div]:p-3">
              {archiveData.caseNature && (
                <div>
                  <p className="text-xs text-muted-foreground">طبيعة القضية</p>
                  <p className="font-medium">{archiveData.caseNature}</p>
                </div>
              )}
              {archiveData.litigationStage && (
                <div>
                  <p className="text-xs text-muted-foreground">مرحلة التقاضي</p>
                  <p className="font-medium">{archiveData.litigationStage}</p>
                </div>
              )}
              {archiveData.courtName && (
                <div>
                  <p className="text-xs text-muted-foreground">المحكمة</p>
                  <p className="font-medium">{archiveData.courtName}</p>
                </div>
              )}
              {archiveData.councilName && (
                <div>
                  <p className="text-xs text-muted-foreground">المجلس</p>
                  <p className="font-medium">{archiveData.councilName}</p>
                </div>
              )}
              {archiveData.chamber && (
                <div>
                  <p className="text-xs text-muted-foreground">الغرفة</p>
                  <p className="font-medium">{archiveData.chamber}</p>
                </div>
              )}
              {archiveData.totalFees != null && (
                <div>
                  <p className="text-xs text-muted-foreground">الأتعاب</p>
                  <p className="font-display text-base font-bold tabular-nums">{(archiveData.totalFees).toLocaleString('en-US')} د.ج</p>
                </div>
              )}
            </div>

            {archiveData.judgment && (
              <div className="rounded-xl border-s-4 border-gold bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground mb-1">منطوق الحكم</p>
                <p className="text-sm whitespace-pre-wrap">{archiveData.judgment}</p>
              </div>
            )}

            {/* أطراف النزاع */}
            {archiveData.parties && archiveData.parties.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-2">أطراف النزاع</p>
                <div className="space-y-1">
                  {archiveData.parties.map((p: { role?: string; name?: string }, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <Badge variant="outline" className="text-xs rounded-full">{p.role || '—'}</Badge>
                      <span>{p.name || '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-3">
              <Button
                variant="outline"
                onClick={() => selectedArchive?.id && setRestoreConfirm(selectedArchive.id)}
                className="border-gold/50 text-primary hover:bg-gold/10"
              >
                <RotateCcw className="w-4 h-4 me-1" />
                استعادة
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => selectedArchive?.id && setDeleteConfirm(selectedArchive.id)}
              >
                <Trash2 className="w-3 h-3 me-1" />
                حذف الأرشيف
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* تأكيد الاستعادة */}
        <AlertDialog open={restoreConfirm !== null} onOpenChange={() => setRestoreConfirm(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 font-display text-lg font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />تأكيد الاستعادة</AlertDialogTitle>
              <AlertDialogDescription>
                سيتم استعادة القضية وتغيير حالتها إلى &quot;جارية&quot;.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={() => restoreConfirm && restoreFromArchive(restoreConfirm)}>
                استعادة
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* تأكيد حذف الأرشيف */}
        <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 font-display text-lg font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />حذف الأرشيف</AlertDialogTitle>
              <AlertDialogDescription>
                سيتم حذف الأرشيف نهائياً. القضية ستبقى في النظام بحالة &quot;مؤرشفة&quot;.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={() => deleteConfirm && handleDeleteArchive(deleteConfirm)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                حذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {archives.length > 0 ? (
        <div className="space-y-2">
          {archives.map((archive) => {
            let data: { caseNumber?: string; subject?: string; councilName?: string; courtName?: string; chamber?: string; caseNature?: string } = {};
            try {
              data = JSON.parse(archive.caseData);
            } catch { /* ignore */ }

            return (
              <Card
                key={archive.id}
                className="cursor-pointer transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40"
                onClick={() => setViewingArchive(archive.id ?? null)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Archive className="h-9 w-9 shrink-0 rounded-full bg-slate-100 p-2 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400" />
                        <span className="text-sm font-bold tabular-nums">{data.caseNumber || '—'}</span>
                        {data.caseNature && (
                          <Badge variant="secondary" className="border border-gold/40 bg-gold/10 text-[10px] text-primary rounded-full">{data.caseNature}</Badge>
                        )}
                      </div>
                      <p className="text-xs font-medium text-foreground/85 mt-1 truncate">الموضوع: {data.subject || 'غير محدد'}</p>
                      {(data.councilName || data.courtName || data.chamber) && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {[data.councilName, data.courtName, data.chamber].filter(Boolean).join(' / ')}
                        </p>
                      )}
                    </div>
                    <div className="text-end ms-3">
                      <Badge variant="outline" className="text-xs tabular-nums rounded-full"><DateDisplay value={archive.archiveDate} /></Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <Archive className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
            <p className="text-muted-foreground">لا توجد قضايا مؤرشفة</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
