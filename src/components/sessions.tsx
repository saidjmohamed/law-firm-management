'use client';

import React, { useState, useMemo } from 'react';
import { useSessions, useCases, useDelays, createSession, updateSession, deleteSession } from '@/lib/api';
import { SESSION_STATUSES } from '@/lib/constants';
import { buildGoogleCalendarUrl, exportRowsToCsv } from '@/lib/utils';
import { SelectWithCustom } from '@/components/ui/select-with-custom';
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
import { toast } from 'sonner';
import AdjournDialog from '@/components/adjourn-dialog';
import {
  Plus,
  Calendar,
  Pencil,
  Trash2,
  Filter,
  Download,
  CalendarPlus,
  ExternalLink,
  CalendarClock,
} from 'lucide-react';

interface Session {
  id?: number;
  date?: string;
  time?: string;
  caseNumber?: string;
  court?: string;
  chamber?: string;
  roomNumber?: string;
  status?: string;
  result?: string;
  notes?: string;
  caseId?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

type HearingSource = 'session' | 'first_session' | 'delay' | 'deliberation';

interface UnifiedHearing {
  uid: string;
  source: HearingSource;
  dateKey: string;
  dateValue: string;
  time?: string;
  caseId?: number;
  caseNumber?: string;
  subject?: string;
  court?: string;
  chamber?: string;
  roomNumber?: string;
  status?: string;
  result?: string;
  notes?: string;
  rawSession?: Session;
}

function getCalendarDateKey(value?: string | Date | null): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'مجدولة',
  completed: 'مكتملة',
  postponed: 'مؤجلة',
  cancelled: 'ملغاة',
};

const STATUS_BADGE_CLASSES: Record<string, string> = {
  scheduled: 'bg-primary/10 text-primary dark:bg-primary/20',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  postponed: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  cancelled: 'bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400',
};

const SOURCE_LABELS: Record<HearingSource, string> = {
  session: 'جلسة مسجلة',
  first_session: 'أول جلسة',
  delay: 'تأجيل',
  deliberation: 'مداولة',
};

const SOURCE_BADGE_CLASSES: Record<HearingSource, string> = {
  session: 'bg-primary/10 text-primary border-primary/20 dark:bg-primary/20',
  first_session: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800',
  delay: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  deliberation: 'bg-gold/10 text-primary border-gold/40 dark:bg-gold/15',
};

export function Sessions() {
  const { setSelectedCaseId, setActiveSection } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [formData, setFormData] = useState<Partial<Session>>({});
  const [showAll, setShowAll] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<'all' | HearingSource>('all');
  const [adjourning, setAdjourning] = useState<Session | null>(null);

  const { sessions } = useSessions();
  const { cases } = useCases();
  const { delays } = useDelays();

  const todayStr = getCalendarDateKey(new Date())!;

  // توحيد جميع المواعيد القضائية من: الجلسات المسجلة + أول جلسة + المداولات + التأجيلات المؤرخة
  const unifiedHearings = useMemo<UnifiedHearing[]>(() => {
    const items: UnifiedHearing[] = [];
    const caseById = new Map<number, any>();
    for (const c of cases || []) {
      if (c.id) caseById.set(c.id, c);
    }

    // 1. الجلسات المسجلة يدوياً
    for (const s of sessions || []) {
      const dateKey = getCalendarDateKey(s.date as any) || 'بدون تاريخ';
      const linkedCase = s.caseId ? caseById.get(s.caseId) : null;
      const courtLabel =
        s.court ||
        [linkedCase?.councilName, linkedCase?.courtName].filter(Boolean).join(' / ') ||
        undefined;
      items.push({
        uid: `session-${s.id}`,
        source: 'session',
        dateKey,
        dateValue: (s.date as any) || '',
        time: s.time,
        caseId: s.caseId,
        caseNumber: s.caseNumber || linkedCase?.caseNumber,
        subject: linkedCase?.subject,
        court: courtLabel,
        chamber: s.chamber || linkedCase?.chamber,
        roomNumber: s.roomNumber,
        status: s.status || 'scheduled',
        result: s.result,
        notes: s.notes,
        rawSession: s,
      });
    }

    // 2. أول جلسة والمداولة من بطاقات القضايا غير المؤرشفة
    for (const c of cases || []) {
      const isArchived = c.status === 'مؤرشفة' || c.status === 'مفصول فيها';
      const courtLabel = [c.councilName, c.courtName].filter(Boolean).join(' / ') || undefined;

      const firstKey = getCalendarDateKey(c.firstSessionDate as any);
      if (firstKey && (!isArchived || showAll)) {
        items.push({
          uid: `first-${c.id}-${firstKey}`,
          source: 'first_session',
          dateKey: firstKey,
          dateValue: c.firstSessionDate,
          caseId: c.id,
          caseNumber: c.caseNumber,
          subject: c.subject,
          court: courtLabel,
          chamber: c.chamber,
          status: isArchived ? 'completed' : 'scheduled',
        });
      }

      const delibKey = getCalendarDateKey(c.delibDate as any);
      if (delibKey && (!isArchived || showAll)) {
        items.push({
          uid: `delib-${c.id}-${delibKey}`,
          source: 'deliberation',
          dateKey: delibKey,
          dateValue: c.delibDate,
          caseId: c.id,
          caseNumber: c.caseNumber,
          subject: c.subject,
          court: courtLabel,
          chamber: c.chamber,
          status: isArchived ? 'completed' : 'scheduled',
        });
      }
    }

    // 3. التأجيلات المؤرخة
    for (const d of delays || []) {
      const delayKey = getCalendarDateKey(d.delayDate as any);
      if (!delayKey) continue;
      const linkedCase = d.caseId ? caseById.get(d.caseId) : null;
      const courtLabel = [linkedCase?.councilName, linkedCase?.courtName].filter(Boolean).join(' / ') || undefined;
      items.push({
        uid: `delay-${d.id}`,
        source: 'delay',
        dateKey: delayKey,
        dateValue: d.delayDate,
        caseId: d.caseId,
        caseNumber: linkedCase?.caseNumber || d.case?.caseNumber,
        subject: linkedCase?.subject || d.case?.subject,
        court: courtLabel,
        chamber: linkedCase?.chamber,
        status: 'postponed',
        notes: [d.reason, d.notes].filter(Boolean).join(' — ') || undefined,
      });
    }

    return items;
  }, [sessions, cases, delays, showAll]);

  const filteredBySource = useMemo(() => {
    if (sourceFilter === 'all') return unifiedHearings;
    return unifiedHearings.filter((item) => item.source === sourceFilter);
  }, [unifiedHearings, sourceFilter]);

  const upcomingSessions = useMemo(() => {
    return [...filteredBySource]
      .filter((item) => {
        return (
          item.dateKey !== 'بدون تاريخ' &&
          item.dateKey >= todayStr &&
          item.status !== 'completed' &&
          item.status !== 'cancelled'
        );
      })
      .sort((a, b) => {
        const dateOrder = a.dateKey.localeCompare(b.dateKey);
        return dateOrder || (a.time || '').localeCompare(b.time || '');
      });
  }, [filteredBySource, todayStr]);

  const allSessionsSorted = useMemo(() => {
    return [...filteredBySource].sort((a, b) => {
      if (a.dateKey === 'بدون تاريخ' && b.dateKey !== 'بدون تاريخ') return 1;
      if (b.dateKey === 'بدون تاريخ' && a.dateKey !== 'بدون تاريخ') return -1;
      const dateOrder = b.dateKey.localeCompare(a.dateKey);
      return dateOrder || (a.time || '').localeCompare(b.time || '');
    });
  }, [filteredBySource]);

  const displaySessions = showAll ? allSessionsSorted : upcomingSessions;

  const groupedSessions = useMemo(() => {
    const groups: Record<string, UnifiedHearing[]> = {};
    for (const item of displaySessions) {
      const key = item.dateKey || 'بدون تاريخ';
      (groups[key] ||= []).push(item);
    }
    return groups;
  }, [displaySessions]);

  function resetForm() {
    setFormData({});
    setEditingSession(null);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(session: Session) {
    setEditingSession(session);
    setFormData({ ...session });
    setShowForm(true);
  }

  async function saveSession() {
    try {
      const now = new Date();
      if (editingSession?.id) {
        await updateSession(editingSession.id, { ...formData, updatedAt: now });
        toast.success('تم تحديث الجلسة بنجاح');
      } else {
        await createSession({ ...formData, createdAt: now, updatedAt: now });
        toast.success('تم إضافة الجلسة بنجاح');
      }
      setShowForm(false);
      resetForm();
    } catch (error) {
      console.error('Save session error:', error);
      toast.error('فشل في حفظ الجلسة');
    }
  }

  async function handleDeleteSession(id: number) {
    try {
      await deleteSession(id);
      toast.success('تم حذف الجلسة');
    } catch (error) {
      console.error('Delete session error:', error);
      toast.error('فشل في حذف الجلسة');
    }
  }

  async function handleAdjourn(newDate: string, reason: string) {
    if (!adjourning?.id) return;
    const now = new Date();
    const { id: _oldId, createdAt: _c, updatedAt: _u, ...rest } = adjourning;
    await createSession({
      ...rest,
      date: newDate,
      status: 'scheduled',
      result: '',
      notes: reason ? `أُجّلت من ${adjourning.date?.slice(0, 10) || ''} — ${reason}` : `أُجّلت من ${adjourning.date?.slice(0, 10) || ''}`,
      createdAt: now,
      updatedAt: now,
    });
    await updateSession(adjourning.id, {
      status: 'postponed',
      result: reason ? `أُجّلت إلى ${newDate} — ${reason}` : `أُجّلت إلى ${newDate}`,
      updatedAt: now,
    });
    toast.success(`أُجّلت الجلسة إلى ${newDate}`);
    setAdjourning(null);
  }

  function handleExportCsv() {
    if (displaySessions.length === 0) {
      toast.error('لا توجد جلسات لتصديرها');
      return;
    }
    exportRowsToCsv(
      `جدول-الجلسات-${todayStr}.csv`,
      ['التاريخ', 'الوقت', 'النوع', 'رقم القضية', 'الموضوع', 'الجهة القضائية', 'الغرفة/القسم', 'ملاحظات/سبب التأجيل'],
      displaySessions.map((item) => [
        item.dateKey,
        item.time || '',
        SOURCE_LABELS[item.source],
        item.caseNumber || '',
        item.subject || '',
        item.court || '',
        item.chamber || '',
        item.notes || item.result || '',
      ])
    );
    toast.success('تم تصدير جدول الجلسات (CSV)');
  }

  const todaySessions = upcomingSessions.filter((s) => s.dateKey === todayStr);

  return (
    <div className="space-y-4">
      {/* شريط الأدوات */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex items-center gap-2 flex-wrap">
          <Button onClick={openAddForm} className="shadow-soft shrink-0 h-10">
            <Plus className="w-4 h-4 me-1" />
            إضافة جلسة
          </Button>
          <Button
            variant={showAll ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowAll(!showAll)}
            className="h-10 rounded-full px-3.5 shadow-soft"
          >
            <Filter className="w-3 h-3 me-1" />
            {showAll ? 'القادمة فقط' : 'عرض الكل'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-10 rounded-full px-3.5 shadow-soft"
          >
            <Download className="w-3.5 h-3.5 me-1" />
            تصدير CSV
          </Button>
        </div>
        <div className="flex-1" />
        <div className="rounded-full bg-gold/10 px-3 py-1 text-sm font-medium tabular-nums text-primary">
          {showAll
            ? `${displaySessions.length.toLocaleString('en-US')} موعد قضائي`
            : `${upcomingSessions.length.toLocaleString('en-US')} موعد قادم`}
        </div>
      </div>

      {/* فلاتر مصدر الموعد */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {([
          { id: 'all', label: 'كل المصادر' },
          { id: 'delay', label: 'التأجيلات' },
          { id: 'first_session', label: 'أول جلسة' },
          { id: 'deliberation', label: 'المداولات' },
          { id: 'session', label: 'جلسات مسجلة' },
        ] as const).map((tab) => (
          <Button
            key={tab.id}
            variant={sourceFilter === tab.id ? 'default' : 'outline'}
            size="sm"
            className="h-8 rounded-full px-3.5 text-xs shadow-soft"
            onClick={() => setSourceFilter(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* تنبيه جلسات اليوم */}
      {todaySessions.length > 0 && !showAll && (
        <Card className="border-gold/50 bg-gold/10 shadow-card dark:bg-gold/5">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-8 w-8 shrink-0 rounded-lg bg-primary p-1.5 text-gold" />
              <span className="font-display text-base font-bold tabular-nums text-primary">
                مواعيد اليوم ({todaySessions.length.toLocaleString('en-US')})
              </span>
            </div>
            <div className="space-y-1.5">
              {todaySessions.map((item) => (
                <div
                  key={item.uid}
                  role="button"
                  tabIndex={item.caseId ? 0 : -1}
                  aria-label={`فتح القضية المرتبطة بالموعد ${item.caseNumber || ''}`}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-card p-3 text-start transition-all duration-200 hover:border-gold/50 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  onClick={() => {
                    if (item.caseId) {
                      setSelectedCaseId(item.caseId);
                      setActiveSection('cases');
                    }
                  }}
                  onKeyDown={(event) => {
                    if (item.caseId && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      setSelectedCaseId(item.caseId);
                      setActiveSection('cases');
                    }
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold tabular-nums">{item.caseNumber || '—'}</span>
                      <Badge variant="outline" className={`rounded-full text-[10px] ${SOURCE_BADGE_CLASSES[item.source]}`}>
                        {SOURCE_LABELS[item.source]}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5 flex-wrap">
                      {item.court && <span>{item.court}</span>}
                      {item.chamber && <span>• {item.chamber}</span>}
                      {item.time && <span className="tabular-nums">• {item.time}</span>}
                    </div>
                  </div>
                  <Badge className={`rounded-full ${STATUS_BADGE_CLASSES[item.status || 'scheduled'] || ''} text-xs`}>
                    {STATUS_LABELS[item.status || 'scheduled']}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* المواعيد مجمّعة حسب التاريخ */}
      <div className="space-y-4">
        {Object.entries(groupedSessions).map(([date, dateHearings]) => {
          const sessionDate = date === 'بدون تاريخ' ? null : new Date(`${date}T12:00:00`);
          const isToday = date === todayStr;
          const isPast = date !== 'بدون تاريخ' && date < todayStr;
          return (
            <div key={date}>
              <h3 className={`mb-2 flex items-center gap-2 font-display text-base font-bold tabular-nums ${isToday ? 'text-primary' : isPast ? 'text-muted-foreground' : 'text-foreground'}`}>
                <span>{isToday ? 'اليوم' : sessionDate ? <DateDisplay value={sessionDate} /> : 'بدون تاريخ'}</span>
                <Badge variant="outline" className="border-gold/40 bg-gold/10 text-[10px] tabular-nums text-primary rounded-full">{dateHearings.length.toLocaleString('en-US')}</Badge>
              </h3>
              <div className="space-y-2">
                {dateHearings.map((item) => {
                  const gcalUrl = item.dateKey !== 'بدون تاريخ'
                    ? buildGoogleCalendarUrl({
                        title: `${SOURCE_LABELS[item.source]} — قضية ${item.caseNumber || 'بدون رقم'}`,
                        date: item.dateKey,
                        time: item.time,
                        location: [item.court, item.chamber].filter(Boolean).join(' - '),
                        details: [
                          item.subject ? `الموضوع: ${item.subject}` : '',
                          item.notes ? `التفاصيل: ${item.notes}` : '',
                        ]
                          .filter(Boolean)
                          .join('\n'),
                      })
                    : null;

                  return (
                    <Card
                      key={item.uid}
                      className={`transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40 ${isToday ? 'border-gold/60 bg-gold/5' : ''} ${item.caseId ? 'cursor-pointer' : ''}`}
                      onClick={() => {
                        if (item.caseId) {
                          setSelectedCaseId(item.caseId);
                          setActiveSection('cases');
                        }
                      }}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold tabular-nums">{item.caseNumber || '—'}</span>
                              <Badge variant="outline" className={`rounded-full text-[11px] ${SOURCE_BADGE_CLASSES[item.source]}`}>
                                {SOURCE_LABELS[item.source]}
                              </Badge>
                              {item.source === 'session' && (
                                <Badge className={`rounded-full ${STATUS_BADGE_CLASSES[item.status || 'scheduled'] || ''} text-xs`}>
                                  {STATUS_LABELS[item.status || 'scheduled']}
                                </Badge>
                              )}
                            </div>
                            {item.subject && (
                              <p className="text-xs font-medium text-foreground/85 mt-1 truncate">
                                {item.subject}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground flex-wrap">
                              {item.court && <span>{item.court}</span>}
                              {item.chamber && <span>• {item.chamber}</span>}
                              {item.time && <span className="tabular-nums">• {item.time}</span>}
                              {item.roomNumber && <span>• قاعة {item.roomNumber}</span>}
                            </div>
                            {item.notes && (
                              <p className="text-xs mt-1 text-amber-700 dark:text-amber-400">
                                {item.source === 'delay' ? `سبب التأجيل: ${item.notes}` : item.notes}
                              </p>
                            )}
                            {item.result && (
                              <p className="text-xs mt-1 text-muted-foreground">النتيجة: {item.result}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            {gcalUrl && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-[11px] gap-1"
                                asChild
                              >
                                <a href={gcalUrl} target="_blank" rel="noopener noreferrer" title="إضافة إلى تقويم قوقل">
                                  <CalendarPlus className="w-3.5 h-3.5 text-gold" />
                                  <span className="hidden sm:inline">تقويم قوقل</span>
                                </a>
                              </Button>
                            )}
                            {item.caseId && item.source !== 'session' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                title="فتح ملف القضية"
                                onClick={() => {
                                  setSelectedCaseId(item.caseId!);
                                  setActiveSection('cases');
                                }}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {item.rawSession && item.status !== 'completed' && item.status !== 'cancelled' && item.status !== 'postponed' && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-[11px] gap-1"
                                title="تأجيل هذه الجلسة إلى تاريخ جديد"
                                onClick={() => setAdjourning(item.rawSession!)}
                              >
                                <CalendarClock className="w-3.5 h-3.5 text-gold" />
                                <span className="hidden sm:inline">أُجّلت إلى…</span>
                              </Button>
                            )}
                            {item.rawSession && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => openEditForm(item.rawSession!)}
                                >
                                  <Pencil className="w-3 h-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => item.rawSession?.id && handleDeleteSession(item.rawSession.id)}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })}

        {displaySessions.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <Calendar className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />
              <p className="text-muted-foreground">
                {showAll ? 'لا توجد مواعيد قضائية مسجلة' : 'لا توجد مواعيد قادمة'}
              </p>
              {!showAll && (
                <Button variant="link" className="mt-2" onClick={() => setShowAll(true)}>
                  عرض كل المواعيد
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* نافذة إضافة/تعديل جلسة */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />{editingSession ? 'تعديل الجلسة' : 'إضافة جلسة جديدة'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">تاريخ الجلسة</Label>
                <Input
                  className="rounded-xl"
                  type="date"
                  dir="ltr"
                  value={toDateInputValue(formData.date as any)}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">الوقت</Label>
                <Input
                  className="rounded-xl"
                  type="time"
                  value={formData.time || ''}
                  onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">رقم القضية</Label>
              <Input
                className="rounded-xl"
                value={formData.caseNumber || ''}
                onChange={(e) => setFormData({ ...formData, caseNumber: e.target.value })}
                placeholder="رقم القضية"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">المحكمة</Label>
                <SelectWithCustom
                  field="sessionCourt"
                  value={formData.court || ''}
                  onChange={v => setFormData({ ...formData, court: v })}
                  staticOptions={[
                    { value: 'المحكمة العليا', label: 'المحكمة العليا' },
                  ]}
                  placeholder="اسم المحكمة..."
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">الغرفة</Label>
                <SelectWithCustom
                  field="sessionChamber"
                  value={formData.chamber || ''}
                  onChange={v => setFormData({ ...formData, chamber: v })}
                  staticOptions={[
                    { value: 'الغرفة المدنية', label: 'الغرفة المدنية' },
                    { value: 'الغرفة العقارية', label: 'الغرفة العقارية' },
                    { value: 'الغرفة الجنائية', label: 'الغرفة الجنائية' },
                    { value: 'غرفة الجنح والمخالفات', label: 'غرفة الجنح والمخالفات' },
                    { value: 'الغرفة الجزائية', label: 'الغرفة الجزائية' },
                    { value: 'غرفة الاتهام', label: 'غرفة الاتهام' },
                    { value: 'الغرفة الاستعجالية', label: 'الغرفة الاستعجالية' },
                    { value: 'غرفة شؤون الأسرة', label: 'غرفة شؤون الأسرة' },
                    { value: 'غرفة الأحداث', label: 'غرفة الأحداث' },
                    { value: 'الغرفة الاجتماعية', label: 'الغرفة الاجتماعية' },
                    { value: 'الغرفة التجارية', label: 'الغرفة التجارية' },
                    { value: 'الغرفة البحرية', label: 'الغرفة البحرية' },
                    { value: 'القسم المدني', label: 'القسم المدني' },
                    { value: 'قسم الجنح', label: 'قسم الجنح' },
                    { value: 'قسم المخالفات', label: 'قسم المخالفات' },
                    { value: 'القسم الاستعجالي', label: 'القسم الاستعجالي' },
                    { value: 'قسم شؤون الأسرة', label: 'قسم شؤون الأسرة' },
                    { value: 'القسم الاجتماعي', label: 'القسم الاجتماعي' },
                    { value: 'القسم العقاري', label: 'القسم العقاري' },
                    { value: 'القسم التجاري', label: 'القسم التجاري' },
                    { value: 'الإداري العادي', label: 'الإداري العادي' },
                    { value: 'الإداري الاستئنافي', label: 'الإداري الاستئنافي' },
                  ]}
                  placeholder="الغرفة/القسم..."
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">رقم القاعة</Label>
              <Input
                className="rounded-xl"
                value={formData.roomNumber || ''}
                onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                placeholder="رقم القاعة"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">الحالة</Label>
              <SelectWithCustom
                field="sessionStatus"
                value={formData.status || 'scheduled'}
                onChange={v => setFormData({ ...formData, status: v })}
                staticOptions={SESSION_STATUSES.map(s => ({ value: s.value, label: s.label }))}
                placeholder="اختر الحالة..."
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">النتيجة</Label>
              <Input
                className="rounded-xl"
                value={formData.result || ''}
                onChange={(e) => setFormData({ ...formData, result: e.target.value })}
                placeholder="نتيجة الجلسة"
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
            <Button onClick={saveSession} className="shadow-soft">حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AdjournDialog
        open={!!adjourning}
        onOpenChange={(open) => { if (!open) setAdjourning(null); }}
        caseNumber={adjourning?.caseNumber}
        currentDate={adjourning?.date?.slice(0, 10)}
        onConfirm={handleAdjourn}
      />
    </div>
  );
}
