'use client';

import React, { useMemo } from 'react';
import { useCases, useDelays, useSessions, useParties, useTasks } from '@/lib/api';
import { formatCurrency, STATUS_COLORS, CASE_NATURES } from '@/lib/constants';
import { DateDisplay } from '@/components/ui/date-display';
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  computeTaskStats,
  getTaskUrgency,
  daysRemaining,
  TASK_TYPE_LABELS,
} from '@/lib/tasks';
import { FlashNotifications } from '@/components/flash-notifications';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Briefcase,
  TrendingUp,
  Wallet,
  Clock,
  Plus,
  Users,
  Calendar,
  AlertTriangle,
  Scale,
  CircleDollarSign,
  ArrowUpLeft,
  ArrowDownLeft,
  ListChecks,
  CheckCircle2,
  Flag,
  BarChart3,
  PieChart as PieChartIcon,
} from 'lucide-react';

const NATURE_HEX: Record<string, string> = {
  'جنحة': '#dc2626',
  'مخالفة': '#ea580c',
  'جناية': '#be123c',
  'أحداث': '#7c3aed',
  'تحقيق / غرفة الاتهام': '#9333ea',
  'مدني': '#0d9488',
  'عقاري': '#0891b2',
  'شؤون الأسرة': '#db2777',
  'عمالي': '#d97706',
  'تجاري': '#059669',
  'بحري': '#0284c7',
  'استعجالي': '#ca8a04',
  'إداري': '#4f46e5',
  'اداري استئنافي': '#2563eb',
  'أمر على عريضة': '#65a30d',
  'أخرى': '#64748b',
};

const NATURE_BG_COLORS: Record<string, string> = {
  'جنحة': 'bg-red-100 dark:bg-red-900/20',
  'مخالفة': 'bg-orange-100 dark:bg-orange-900/20',
  'جناية': 'bg-rose-100 dark:bg-rose-900/20',
  'أحداث': 'bg-violet-100 dark:bg-violet-900/20',
  'تحقيق / غرفة الاتهام': 'bg-purple-100 dark:bg-purple-900/20',
  'مدني': 'bg-teal-100 dark:bg-teal-900/20',
  'عقاري': 'bg-cyan-100 dark:bg-cyan-900/20',
  'شؤون الأسرة': 'bg-pink-100 dark:bg-pink-900/20',
  'عمالي': 'bg-amber-100 dark:bg-amber-900/20',
  'تجاري': 'bg-emerald-100 dark:bg-emerald-900/20',
  'بحري': 'bg-sky-100 dark:bg-sky-900/20',
  'استعجالي': 'bg-yellow-100 dark:bg-yellow-900/20',
  'إداري': 'bg-indigo-100 dark:bg-indigo-900/20',
  'اداري استئنافي': 'bg-blue-100 dark:bg-blue-900/20',
  'أمر على عريضة': 'bg-lime-100 dark:bg-lime-900/20',
  'أخرى': 'bg-gray-100 dark:bg-gray-900/20',
};

const STATUS_HEX: Record<string, string> = {
  'جارية': '#10b981',
  'للجدولة': '#f59e0b',
  'مفصول فيها': '#3b82f6',
  'مؤرشفة': '#94a3b8',
};

function formatDaysLabel(days: number): string {
  if (days === 0) return 'اليوم';
  if (days === 1) return 'غداً';
  if (days === 2) return 'بعد يومين';
  if (days >= 3 && days <= 10) return `بعد ${days} أيام`;
  return `بعد ${days} يوماً`;
}

export function Dashboard() {
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const setSelectedCaseId = useAppStore((s) => s.setSelectedCaseId);

  const { cases, isLoading: casesLoading } = useCases();
  const { delays } = useDelays();
  const { sessions } = useSessions();
  const { parties } = useParties();
  const { tasks } = useTasks();

  const taskStats = useMemo(() => computeTaskStats(tasks), [tasks]);
  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('ar-DZ', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const totalCases = cases.length;
  const representedParties = parties.filter((p: any) => p.side === 'for').length;
  const activeCases = cases.filter((c: any) => c.status === 'جارية').length;
  const archivedCases = cases.filter((c: any) => c.status === 'مؤرشفة').length;
  const totalFees = cases.reduce((sum: number, c: any) => sum + (c.totalFees || 0), 0);
  const totalPaid = cases.reduce((sum: number, c: any) => sum + (c.paidAmount || 0), 0);
  const totalRemaining = totalFees - totalPaid;
  const paymentRate = totalFees > 0 ? Math.round((totalPaid / totalFees) * 100) : 0;

  const casesByNature = useMemo(
    () =>
      CASE_NATURES.map((nature) => ({
        nature,
        count: cases.filter((c: any) => c.caseNature === nature).length,
        fill: NATURE_HEX[nature] || '#1e3a5f',
      }))
        .filter((n) => n.count > 0)
        .sort((a, b) => b.count - a.count),
    [cases]
  );

  const statusDistribution = useMemo(
    () =>
      [
        { status: 'جارية', count: cases.filter((c: any) => c.status === 'جارية').length },
        { status: 'للجدولة', count: cases.filter((c: any) => c.status === 'للجدولة').length },
        { status: 'مفصول فيها', count: cases.filter((c: any) => c.status === 'مفصول فيها').length },
        { status: 'مؤرشفة', count: cases.filter((c: any) => c.status === 'مؤرشفة').length },
      ].filter((s) => s.count > 0),
    [cases]
  );

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const nextWeekDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  nextWeekDate.setHours(23, 59, 59, 999);

  const archivedCaseIds = new Set(
    cases.filter((c: any) => c.status === 'مؤرشفة').map((c: any) => c.id)
  );

  const upcomingDelays = delays
    .filter((d: any) => {
      if (!d.delayDate) return false;
      const dd = new Date(d.delayDate);
      return !isNaN(dd.getTime()) && dd >= todayStart && !archivedCaseIds.has(d.caseId);
    })
    .sort((a: any, b: any) => new Date(a.delayDate).getTime() - new Date(b.delayDate).getTime())
    .slice(0, 10);

  const allUpcoming = (() => {
    const result: any[] = [];
    cases
      .filter((c: any) => c.status !== 'مؤرشفة')
      .forEach((c: any) => {
        const allDates: { date: Date; source: string; label: string; sourceData: any }[] = [];
        delays
          .filter((d: any) => d.caseId === c.id && d.delayDate)
          .forEach((d: any) => {
            const dd = new Date(d.delayDate);
            if (!isNaN(dd.getTime())) allDates.push({ date: dd, source: 'delay', label: d.reason || 'تأجيل', sourceData: d });
          });
        sessions
          .filter((s: any) => s.caseId === c.id && s.date)
          .forEach((s: any) => {
            const sd = new Date(s.date);
            if (!isNaN(sd.getTime())) allDates.push({ date: sd, source: 'session', label: 'جلسة', sourceData: s });
          });
        if (c.delibDate) {
          const dd = new Date(c.delibDate);
          if (!isNaN(dd.getTime())) allDates.push({ date: dd, source: 'delib', label: 'مداولة', sourceData: c });
        }
        // الأقرب القادم لا الأحدث: تأجيل قريب لا يختفي خلف تاريخ أبعد
        const nearest = allDates
          .filter((d) => d.date >= todayStart)
          .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
        if (nearest && nearest.date <= nextWeekDate) {
          result.push({
            id: nearest.sourceData.id,
            caseId: c.id,
            caseData: c,
            delayDate: nearest.date,
            date: nearest.date,
            reason: nearest.label,
            source: nearest.source,
          });
        }
      });
    return result.sort((a, b) => new Date(a.delayDate).getTime() - new Date(b.delayDate).getTime());
  })();

  function daysUntil(dateStr: string | Date) {
    let target: Date;
    if (dateStr instanceof Date) {
      target = new Date(dateStr);
    } else {
      const normalized = dateStr.length > 10 ? dateStr.substring(0, 10) : dateStr;
      target = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
        ? new Date(`${normalized}T00:00:00`)
        : new Date(dateStr);
    }
    if (isNaN(target.getTime())) return 0;
    target.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  if (casesLoading) {
    return (
      <div className="space-y-6 sm:space-y-7">
        {/* هيكل الترويسة */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#101d33] via-primary to-[#1d3357] px-5 py-6 shadow-soft ring-1 ring-white/10 sm:px-7 sm:py-8 dark:from-[#0a1424] dark:via-[#12233f] dark:to-[#16294a]">
          <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-transparent via-gold to-transparent" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-3">
              <Skeleton className="h-4 w-44 bg-white/15" />
              <Skeleton className="h-9 w-64 bg-white/20" />
              <Skeleton className="h-4 w-80 max-w-full bg-white/10" />
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Skeleton className="h-11 w-36 rounded-xl bg-gold/40" />
              <Skeleton className="h-11 w-40 rounded-xl bg-white/15" />
              <Skeleton className="h-11 w-32 rounded-xl bg-white/15" />
            </div>
          </div>
        </div>
        {/* هيكل بطاقات المؤشرات */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="relative overflow-hidden rounded-2xl shadow-card">
              <Skeleton className="absolute inset-x-0 top-0 h-1 rounded-none" />
              <CardContent className="flex items-center gap-4 p-5 pt-6">
                <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-7 w-28" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-48 rounded-2xl shadow-card" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[76px] rounded-2xl shadow-card" />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-80 rounded-2xl shadow-card" />
          <Skeleton className="h-80 rounded-2xl shadow-card" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <FlashNotifications />

      {/* الترويسة السياقية وأزرار الإجراء */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#101d33] via-primary to-[#1d3357] px-5 py-6 shadow-soft ring-1 ring-white/10 sm:px-7 sm:py-8 dark:from-[#0a1424] dark:via-[#12233f] dark:to-[#16294a]">
        {/* زخارف خفيفة */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-transparent via-gold to-transparent" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]"
        />
        <div aria-hidden className="absolute -top-24 -start-24 h-64 w-64 rounded-full bg-gold/15 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 end-10 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl" />
        <Scale aria-hidden className="absolute -bottom-8 start-6 h-40 w-40 rotate-6 text-white/[0.04]" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-px w-8 bg-gold" />
              <p className="text-xs font-bold tracking-wide text-gold">{todayFormatted}</p>
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold leading-snug text-white sm:text-4xl">
              ملخص نشاط المكتب
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/70">
              متابعة القضايا الجارية، المواعيد القادمة، والتحصيل المالي في نظرة واحدة
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={() => {
                setSelectedCaseId(null);
                setActiveSection('cases');
              }}
              className="gap-2 rounded-xl bg-gold px-5 font-bold text-[#101d33] shadow-soft transition-all hover:bg-gold/90 hover:shadow-card motion-safe:hover:-translate-y-0.5"
            >
              <Plus className="h-4 w-4" />
              <span>قضية جديدة</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => setActiveSection('sessions-delays')}
              className="gap-2 rounded-xl border-white/25 bg-white/10 text-white backdrop-blur transition-all hover:border-gold/50 hover:bg-white/20 hover:text-white motion-safe:hover:-translate-y-0.5 dark:border-white/25 dark:bg-white/10 dark:hover:bg-white/20 dark:hover:text-white"
            >
              <Calendar className="h-4 w-4" />
              <span>الجلسات والتأجيلات</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => setActiveSection('payments')}
              className="gap-2 rounded-xl border-white/25 bg-white/10 text-white backdrop-blur transition-all hover:border-gold/50 hover:bg-white/20 hover:text-white motion-safe:hover:-translate-y-0.5 dark:border-white/25 dark:bg-white/10 dark:hover:bg-white/20 dark:hover:text-white"
            >
              <Wallet className="h-4 w-4" />
              <span>المدفوعات</span>
            </Button>
          </div>
        </div>
      </div>

      {/* اليوم وغدوة أولًا: أهم معلومة صباحًا قبل الأرقام والمالية */}
      {(() => {
        const todayItems = allUpcoming.filter((item: any) => daysUntil(item.delayDate) === 0);
        const tomorrowItems = allUpcoming.filter((item: any) => daysUntil(item.delayDate) === 1);
        const weekItems = allUpcoming.filter((item: any) => daysUntil(item.delayDate) > 1);
        const tasbiqat = tomorrowItems.filter((item: any) => item.caseData?.caseNature === 'جنحة');
        const renderItems = (items: any[], empty: string) =>
          items.length ? (
            <div className="space-y-2">
              {items.map((item: any) => (
                <button
                  key={`${item.source}-${item.id}-${item.caseId}`}
                  type="button"
                  onClick={() => { setSelectedCaseId(item.caseId); setActiveSection('cases'); }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/80 bg-card p-3 text-start shadow-xs transition-all hover:border-gold/50 hover:shadow-soft motion-safe:hover:-translate-y-0.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">
                      {item.caseData?.caseNumber || 'بدون رقم'} — {item.reason}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[item.caseData?.councilName, item.caseData?.courtName, item.caseData?.chamber].filter(Boolean).join(' / ') || 'جهة غير محددة'}
                      {item.caseData?.subject ? ` • ${item.caseData.subject}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-gold/10 px-2.5 py-1 text-[13px] font-bold tabular-nums text-foreground ring-1 ring-gold/30">
                    {formatDaysLabel(daysUntil(item.delayDate))} • <DateDisplay value={item.delayDate} />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">{empty}</p>
          );
        return (
          <div className="space-y-4">
            {tasbiqat.length > 0 && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-300/80 bg-red-50 p-4 shadow-card dark:border-red-500/35 dark:bg-red-950/25">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                <div className="text-sm leading-relaxed">
                  <p className="font-extrabold text-red-800 dark:text-red-300">تنبيه التسبيقات: غدًا جلسة جنح</p>
                  <p className="text-red-700 dark:text-red-400">
                    اتصل بالنقابة أو مندوبها اليوم قبل 12:00 لإدراج{' '}
                    {tasbiqat.map((item: any) => item.caseData?.caseNumber || 'الملف').join('، ')}{' '}
                    في قائمة التسبيقات.
                  </p>
                </div>
              </div>
            )}
            <Card className="relative overflow-hidden rounded-2xl border-gold/25 shadow-card">
              <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-primary via-gold to-primary" />
              <CardHeader className="pb-3 pt-6">
                <SectionHeader
                  icon={Calendar}
                  title="اليوم وغدوة"
                  description="الجلسات والتأجيلات الأقرب، مرتبة بالتاريخ"
                  chipClassName="bg-gradient-to-br from-primary to-[#1d3357] text-white ring-gold/40 shadow-soft"
                >
                  <Button variant="outline" size="sm" onClick={() => setActiveSection('sessions-delays')}>
                    كل الجلسات والتأجيلات
                  </Button>
                </SectionHeader>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                <div>
                  <h3 className="mb-2 text-sm font-extrabold">اليوم</h3>
                  {renderItems(todayItems, 'لا جلسات ولا تأجيلات اليوم')}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-extrabold">غدوة</h3>
                  {renderItems(tomorrowItems, 'لا جلسات ولا تأجيلات غدًا')}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-extrabold">باقي الأسبوع</h3>
                  {renderItems(weekItems, 'لا مواعيد أخرى هذا الأسبوع')}
                </div>
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {/* بطاقات المؤشرات الرئيسية */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="إجمالي القضايا"
          value={totalCases.toLocaleString('en-US')}
          subtitle="جميع الملفات المسجلة"
          icon={Scale}
          tone="primary"
          onClick={() => setActiveSection('cases')}
        />
        <StatCard
          title="الأطراف الذين نمثلهم"
          value={representedParties.toLocaleString('en-US')}
          subtitle="موكلون في قضايا المكتب"
          icon={Users}
          tone="blue"
          onClick={() => setActiveSection('represented-parties')}
        />
        <StatCard
          title="قضايا جارية"
          value={activeCases.toLocaleString('en-US')}
          subtitle="ملفات قيد المتابعة"
          icon={TrendingUp}
          tone="emerald"
          onClick={() => setActiveSection('cases')}
        />
        <StatCard
          title="قضايا مؤرشفة"
          value={archivedCases.toLocaleString('en-US')}
          subtitle="ملفات محفوظة بالأرشيف"
          icon={Clock}
          tone="slate"
          onClick={() => setActiveSection('archives')}
        />
        <StatCard
          title="الأتعاب المحصّلة"
          value={formatCurrency(totalPaid)}
          subtitle={`بنسبة تحصيل ${paymentRate}%`}
          icon={Wallet}
          tone="emerald"
          onClick={() => setActiveSection('payments')}
        />
        <StatCard
          title="المتبقي للتحصيل"
          value={formatCurrency(totalRemaining)}
          subtitle={`من إجمالي ${formatCurrency(totalFees)}`}
          icon={AlertTriangle}
          tone={totalRemaining > 0 ? 'amber' : 'emerald'}
          onClick={() => setActiveSection('payments')}
        />
      </div>

      {/* الملخص المالي */}
      <Card className="relative overflow-hidden rounded-2xl border-gold/25 bg-card shadow-card">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-primary via-gold to-primary" />
        <CardContent className="p-5 pt-6 sm:p-6 sm:pt-7">
          <div className="mb-5">
            <SectionHeader
              icon={CircleDollarSign}
              title="الملخص المالي"
              description="تتبع الأتعاب والمبالغ المحصّلة"
              chipClassName="bg-gradient-to-br from-primary to-[#1d3357] text-white ring-gold/40 shadow-soft"
            >
              <Badge variant="secondary" className="border-gold/30 bg-gold/10 font-bold tabular-nums text-foreground">
                نسبة التحصيل: {paymentRate.toLocaleString('en-US')}%
              </Badge>
            </SectionHeader>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-border/70 bg-gradient-to-b from-muted/50 to-muted/20 p-4 text-center shadow-xs">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">إجمالي الأتعاب</p>
              <p className="font-display text-xl font-bold tabular-nums text-foreground">{formatCurrency(totalFees)}</p>
            </div>
            <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-b from-emerald-500/10 to-emerald-500/[0.03] p-4 text-center shadow-xs">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">المبالغ المحصّلة</p>
              <div className="flex items-center justify-center gap-1">
                <ArrowUpLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <p className="font-display text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(totalPaid)}</p>
              </div>
            </div>
            <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-b from-amber-500/10 to-amber-500/[0.03] p-4 text-center shadow-xs">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">المتبقي للتحصيل</p>
              <div className="flex items-center justify-center gap-1">
                <ArrowDownLeft className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <p className={`font-display text-xl font-bold tabular-nums ${totalRemaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {formatCurrency(totalRemaining)}
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-gold/25 bg-gradient-to-b from-gold/10 to-gold/[0.02] p-4 shadow-xs">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-muted-foreground">مؤشر التحصيل</span>
                <span className="font-display text-base font-bold tabular-nums text-primary dark:text-gold">{paymentRate.toLocaleString('en-US')}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-primary/10 ring-1 ring-inset ring-border/50 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-gold via-amber-400 to-emerald-500 transition-all duration-700 ease-out motion-reduce:transition-none"
                  style={{ width: `${Math.min(paymentRate, 100)}%` }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* مؤشرات المهام (شبكة متوازنة على الجوال والحاسوب) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        <TaskStatBox
          label="مهام متأخرة" value={taskStats.overdue}
          icon={AlertTriangle} color="red"
          onClick={() => setActiveSection('tasks')}
        />
        <TaskStatBox
          label="مهام اليوم" value={taskStats.today}
          icon={Clock} color="orange"
          onClick={() => setActiveSection('tasks')}
        />
        <TaskStatBox
          label="مهام الأسبوع" value={taskStats.thisWeek}
          icon={Calendar} color="amber"
          onClick={() => setActiveSection('tasks')}
        />
        <TaskStatBox
          label="مهام مستعجلة" value={taskStats.urgent}
          icon={Flag} color="rose"
          onClick={() => setActiveSection('tasks')}
        />
        <div className="col-span-2 sm:col-span-1">
          <TaskStatBox
            label="مهام منجزة" value={taskStats.completed}
            icon={CheckCircle2} color="emerald"
            onClick={() => setActiveSection('tasks')}
          />
        </div>
      </div>

      {/* قائمة المهام العاجلة */}
      {tasks.length > 0 && (() => {
        const urgentTasks = tasks
          .filter((t: any) => t.status !== 'completed')
          .map((t: any) => ({ t, urgency: getTaskUrgency(t), days: daysRemaining(t.dueDate, t.legalDeadline) }))
          .filter((x) => x.urgency === 'overdue' || x.urgency === 'today' || x.urgency === 'week' || x.urgency === 'urgent')
          .sort((a, b) => {
            if (a.urgency === 'overdue' && b.urgency !== 'overdue') return -1;
            if (b.urgency === 'overdue' && a.urgency !== 'overdue') return 1;
            return (a.days ?? 999) - (b.days ?? 999);
          })
          .slice(0, 5);

        if (urgentTasks.length === 0) return null;

        return (
          <Card className="relative overflow-hidden rounded-2xl border-amber-300/60 bg-gradient-to-b from-amber-50/70 to-card shadow-card dark:border-amber-500/25 dark:from-amber-950/25 dark:to-card">
            <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-amber-500 via-gold to-amber-500" />
            <CardHeader className="pb-3 pt-6">
              <SectionHeader
                icon={ListChecks}
                title={`مهام تحتاج اهتمامك (${urgentTasks.length})`}
                chipClassName="bg-amber-500/15 text-amber-600 ring-amber-500/30 dark:text-amber-400"
              />
            </CardHeader>
            <CardContent className="space-y-2">
              {urgentTasks.map(({ t, urgency, days }) => (
                <button
                  key={t.id}
                  onClick={() => { setSelectedCaseId(t.relatedCaseId || null); setActiveSection('tasks'); }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border border-s-4 bg-card p-3 text-start shadow-xs transition-all duration-200 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold motion-safe:hover:-translate-y-0.5 ${
                    urgency === 'overdue' ? 'border-red-200 border-s-red-500 bg-red-50/60 hover:border-red-300 dark:border-red-500/25 dark:border-s-red-500 dark:bg-red-950/20 dark:hover:border-red-500/45'
                    : urgency === 'today' ? 'border-orange-200 border-s-orange-500 bg-orange-50/60 hover:border-orange-300 dark:border-orange-500/25 dark:border-s-orange-500 dark:bg-orange-950/20 dark:hover:border-orange-500/45'
                    : urgency === 'urgent' ? 'border-rose-200 border-s-rose-500 bg-rose-50/60 hover:border-rose-300 dark:border-rose-500/25 dark:border-s-rose-500 dark:bg-rose-950/20 dark:hover:border-rose-500/45'
                    : 'border-amber-200 border-s-amber-500 bg-amber-50/50 hover:border-amber-300 dark:border-amber-500/25 dark:border-s-amber-500 dark:bg-amber-950/15 dark:hover:border-amber-500/45'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{t.title}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                      {t.relatedCase?.caseNumber && <span>{t.relatedCase.caseNumber}</span>}
                      {TASK_TYPE_LABELS[t.taskType] && <span>• {TASK_TYPE_LABELS[t.taskType]}</span>}
                    </div>
                  </div>
                  <div className="shrink-0 text-left">
                    {days !== null && (
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-bold tabular-nums ring-1 ${
                        days < 0 ? 'bg-red-500/10 text-red-600 ring-red-500/30 dark:text-red-400'
                        : days === 0 ? 'bg-orange-500/10 text-orange-600 ring-orange-500/30 dark:text-orange-400'
                        : 'bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400'
                      }`}>
                        {days < 0 ? `متأخرة ${Math.abs(days)} ي` : days === 0 ? 'اليوم' : days === 1 ? 'غداً' : `${days} ي`}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        );
      })()}

      {/* الرسوم البيانية التفاعلية (Recharts) */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="rounded-2xl shadow-card">
          <CardHeader className="pb-2">
            <SectionHeader
              icon={BarChart3}
              title="القضايا حسب الطبيعة"
              description="توزيع الملفات القضائية وفق التصنيف القانوني"
            />
          </CardHeader>
          <CardContent>
            {casesByNature.length > 0 ? (
              <div className="h-[260px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={casesByNature.slice(0, 8)}
                    layout="vertical"
                    margin={{ top: 6, right: 8, left: 0, bottom: 6 }}
                  >
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <YAxis
                      type="category"
                      dataKey="nature"
                      width={86}
                      tick={{ fontSize: 12 }}
                    />
                    <RechartsTooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                      formatter={(value: any) => [`${value} قضية`, 'العدد']}
                      contentStyle={{
                        borderRadius: '0.75rem',
                        border: '1px solid var(--border)',
                        backgroundColor: 'var(--card)',
                        color: 'var(--card-foreground)',
                        direction: 'rtl',
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={20}>
                      {casesByNature.slice(0, 8).map((entry) => (
                        <Cell key={entry.nature} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                icon={Briefcase}
                title="لا توجد قضايا مسجلة بعد"
                description="أضف أول قضية لتظهر إحصائيات التوزيع هنا"
                actionLabel="إضافة قضية"
                onAction={() => {
                  setSelectedCaseId(null);
                  setActiveSection('cases');
                }}
              />
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-card">
          <CardHeader className="pb-2">
            <SectionHeader
              icon={PieChartIcon}
              title="توزيع حالات القضايا"
              description="نسبة القضايا الجارية والمؤرشفة والمفصول فيها"
            />
          </CardHeader>
          <CardContent>
            {statusDistribution.length > 0 ? (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative h-[220px] w-full sm:w-56 shrink-0" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {statusDistribution.map((entry) => (
                          <Cell key={entry.status} fill={STATUS_HEX[entry.status] || '#64748b'} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(value: any, name: any) => [`${value} قضية`, name]}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          border: '1px solid var(--border)',
                          backgroundColor: 'var(--card)',
                          color: 'var(--card-foreground)',
                          direction: 'rtl',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-3xl font-bold tabular-nums text-foreground">
                      {totalCases.toLocaleString('en-US')}
                    </span>
                    <span className="text-[11px] text-muted-foreground">قضية</span>
                  </div>
                </div>
                <div className="flex flex-1 flex-wrap gap-2 w-full">
                  {statusDistribution.map((item) => {
                    const pct = totalCases > 0 ? Math.round((item.count / totalCases) * 100) : 0;
                    return (
                      <div
                        key={item.status}
                        className="flex w-full items-center justify-between rounded-xl border border-border/80 px-3 py-2.5 text-sm shadow-xs transition-colors hover:border-gold/40 hover:bg-gold/[0.04]"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-border/40 ring-offset-1 ring-offset-card"
                            style={{ backgroundColor: STATUS_HEX[item.status] || '#64748b' }}
                          />
                          <span className="font-medium">{item.status}</span>
                        </div>
                        <span className="font-display text-base font-bold tabular-nums">
                          {item.count.toLocaleString('en-US')}{' '}
                          <span className="text-xs font-normal text-muted-foreground">({pct}%)</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Scale}
                title="لا توجد بيانات حالات"
                description="ستظهر نسب القضايا تلقائياً عند تسجيل أول ملف"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* القضايا القادمة في 7 أيام */}
      {allUpcoming.length > 0 ? (
        <Card className="relative overflow-hidden rounded-2xl border-gold/25 shadow-card">
          <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-primary via-gold to-primary" />
          <CardHeader className="pb-3 pt-6">
            <SectionHeader
              icon={Calendar}
              title="القضايا القادمة (7 أيام)"
              chipClassName="bg-gradient-to-br from-primary to-[#1d3357] text-white ring-gold/40 shadow-soft"
            >
              <Badge variant="secondary" className="border-gold/30 bg-gold/10 font-bold tabular-nums text-foreground">
                {allUpcoming.length.toLocaleString('en-US')}
              </Badge>
            </SectionHeader>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {allUpcoming.map((item: any) => {
                const dateStr = item.delayDate || item.date;
                const days = daysUntil(dateStr instanceof Date ? dateStr : dateStr);
                const caseData = item.caseData;
                const isToday = days === 0;
                const isTomorrow = days === 1;
                return (
                  <div
                    key={`${item.source}-${item.id}`}
                    className={`relative cursor-pointer overflow-hidden rounded-2xl border p-5 pt-6 shadow-card transition-all duration-300 hover:shadow-soft motion-safe:hover:-translate-y-1 ${
                      isToday
                        ? 'border-red-300/70 bg-gradient-to-b from-red-50/80 to-card hover:border-red-400 dark:border-red-500/35 dark:from-red-950/25 dark:to-card dark:hover:border-red-500/60'
                        : isTomorrow
                          ? 'border-amber-300/70 bg-gradient-to-b from-amber-50/80 to-card hover:border-amber-400 dark:border-amber-500/35 dark:from-amber-950/25 dark:to-card dark:hover:border-amber-500/60'
                          : 'border-border bg-card hover:border-gold/50'
                    }`}
                    onClick={() => {
                      if (item.caseId) {
                        setSelectedCaseId(item.caseId);
                        setActiveSection('cases');
                      }
                    }}
                  >
                    <div
                      aria-hidden
                      className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-l ${
                        isToday
                          ? 'from-red-600 via-rose-400 to-red-600'
                          : isTomorrow
                            ? 'from-amber-500 via-gold to-amber-500'
                            : 'from-primary via-gold to-primary'
                      }`}
                    />
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <Badge
                        className={`border-transparent px-3 py-1 text-xs font-bold shadow-soft ${
                          isToday
                            ? 'bg-gradient-to-l from-red-600 to-rose-500 text-white'
                            : isTomorrow
                              ? 'bg-gradient-to-l from-amber-500 to-orange-500 text-white'
                              : 'bg-gradient-to-l from-primary to-[#1d3357] text-white ring-1 ring-gold/40'
                        }`}
                      >
                        {formatDaysLabel(days)}
                      </Badge>
                      <span className="rounded-full bg-muted/60 px-2.5 py-1 text-[13px] font-bold tabular-nums text-muted-foreground ring-1 ring-border/60">
                        <DateDisplay value={dateStr} />
                      </span>
                    </div>
                    <p className="mb-1 truncate font-display text-xl font-bold leading-snug text-foreground">
                      {caseData?.caseNumber || '—'}
                    </p>
                    <p className="mb-3 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-muted-foreground">
                      {caseData?.subject || '—'}
                    </p>
                    {caseData?.caseNature && (
                      <div className="mb-2">
                        <Badge variant="outline" className={`border-border/60 text-xs font-semibold ${NATURE_BG_COLORS[caseData.caseNature] || ''}`}>
                          {caseData.caseNature}
                        </Badge>
                      </div>
                    )}
                    {(item.reason || item.court) && (
                      <div className="flex items-center gap-1.5 text-sm mb-1">
                        <Clock className="h-4 w-4 shrink-0 text-gold" />
                        <span className="truncate font-semibold">{item.reason || item.court || '—'}</span>
                      </div>
                    )}
                    {caseData?.courtName && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Scale className="h-4 w-4 shrink-0 text-primary/70 dark:text-gold/80" />
                        <span className="truncate">{caseData.courtName}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl border-dashed border-gold/35 bg-gold/[0.03] shadow-card">
          <CardContent className="p-0">
            <EmptyState
              icon={Calendar}
              title="لا توجد قضايا قادمة خلال 7 أيام"
              description="ستظهر هنا القضايا المؤجلة والجلسات والمداولات القريبة"
              actionLabel="فتح التقويم"
              onAction={() => setActiveSection('calendar')}
            />
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* التأجيلات القادمة */}
        <Card className="rounded-2xl shadow-card">
          <CardHeader className="pb-3">
            <SectionHeader
              icon={Clock}
              title="التأجيلات القادمة"
              chipClassName="bg-amber-500/15 text-amber-600 ring-amber-500/30 dark:text-amber-400"
            />
          </CardHeader>
          <CardContent>
            {upcomingDelays.length > 0 ? (
              <div className="space-y-2 md:max-h-72 md:overflow-y-auto smooth-scroll">
                {upcomingDelays.map((delay: any) => {
                  const caseData = cases.find((c: any) => c.id === delay.caseId);
                  return (
                    <div
                      key={delay.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-amber-200/70 bg-gradient-to-l from-amber-50/80 to-transparent p-3 shadow-xs transition-all duration-200 hover:border-amber-300 hover:shadow-soft motion-safe:hover:-translate-y-0.5 dark:border-amber-500/20 dark:from-amber-500/10 dark:hover:border-amber-500/40"
                      onClick={() => {
                        if (delay.caseId) {
                          setSelectedCaseId(delay.caseId);
                          setActiveSection('cases');
                        }
                      }}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/25 dark:text-amber-400">
                        <Clock className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{caseData?.subject || '—'}</p>
                        <p className="text-xs text-muted-foreground truncate">{delay.reason}</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 border-amber-300/70 bg-amber-100/70 font-bold tabular-nums text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                        <DateDisplay value={delay.delayDate} />
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={Clock}
                title="لا توجد تأجيلات قادمة"
                description="عند تسجيل تأجيل مستقبلي سيظهر هنا تلقائياً"
              />
            )}
          </CardContent>
        </Card>

        {/* آخر القضايا */}
        <Card className="rounded-2xl shadow-card">
          <CardHeader className="pb-3">
            <SectionHeader icon={Briefcase} title="آخر القضايا المضافة" />
          </CardHeader>
          <CardContent>
            {cases.length > 0 ? (
              <div className="space-y-2 md:max-h-72 md:overflow-y-auto smooth-scroll">
                {[...cases]
                  .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .slice(0, 8)
                  .map((c: any) => (
                    <div
                      key={c.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-xs transition-all duration-200 hover:border-gold/45 hover:bg-gold/[0.04] hover:shadow-soft motion-safe:hover:-translate-y-0.5"
                      onClick={() => {
                        if (c.id) {
                          setSelectedCaseId(c.id);
                          setActiveSection('cases');
                        }
                      }}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-gold/25 dark:bg-primary/20">
                        <Briefcase className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold truncate">{c.caseNumber || '—'}</span>
                          <Badge variant="secondary" className={`${STATUS_COLORS[c.status || ''] || ''} text-xs`}>
                            {c.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{c.subject || '—'}</p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="text-xs font-medium text-muted-foreground">{c.courtName || ''}</p>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <EmptyState
                icon={Briefcase}
                title="لا توجد قضايا بعد"
                description="ابدأ بإضافة أول قضية في المكتب"
                actionLabel="إضافة قضية"
                onAction={() => {
                  setSelectedCaseId(null);
                  setActiveSection('cases');
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
  chipClassName = 'bg-primary/10 text-primary ring-gold/25 dark:bg-primary/20',
  children,
}: {
  icon: React.ElementType;
  title: React.ReactNode;
  description?: string;
  chipClassName?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${chipClassName}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <CardTitle className="font-display text-lg font-bold leading-snug text-foreground">
            {title}
          </CardTitle>
          <span
            aria-hidden
            className="mt-1 block h-0.5 w-10 rounded-full bg-gradient-to-l from-gold to-gold/20"
          />
          {description && (
            <CardDescription className="mt-1.5 text-xs leading-relaxed">{description}</CardDescription>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-gold/40 bg-gold/[0.06] p-1.5">
        <div className="flex h-full w-full items-center justify-center rounded-full bg-gold/10 text-primary ring-1 ring-gold/25 dark:text-gold">
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <p className="font-display text-base font-bold text-foreground">{title}</p>
      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">{description}</p>
      {actionLabel && onAction && (
        <Button
          variant="outline"
          size="sm"
          onClick={onAction}
          className="mt-5 rounded-xl transition-all hover:border-gold/50 hover:bg-gold/[0.06] motion-safe:hover:-translate-y-0.5"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone,
  onClick,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  tone: 'primary' | 'blue' | 'emerald' | 'amber' | 'slate';
  onClick?: () => void;
}) {
  const tones: Record<
    string,
    { chip: string; accent: string; glow: string }
  > = {
    primary: {
      chip: 'bg-gradient-to-br from-primary to-[#1d3357] text-white ring-gold/40',
      accent: 'from-primary via-gold to-primary',
      glow: 'bg-gold/15',
    },
    blue: {
      chip: 'bg-gradient-to-br from-blue-500 to-blue-700 text-white ring-blue-500/30 dark:from-blue-600 dark:to-blue-800',
      accent: 'from-blue-500 via-sky-400 to-blue-600',
      glow: 'bg-blue-500/10',
    },
    emerald: {
      chip: 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white ring-emerald-500/30 dark:from-emerald-600 dark:to-teal-800',
      accent: 'from-emerald-500 via-emerald-300 to-teal-600',
      glow: 'bg-emerald-500/10',
    },
    amber: {
      chip: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white ring-amber-500/30 dark:from-amber-600 dark:to-orange-700',
      accent: 'from-amber-500 via-gold to-orange-500',
      glow: 'bg-amber-500/10',
    },
    slate: {
      chip: 'bg-gradient-to-br from-slate-500 to-slate-700 text-white ring-slate-500/30 dark:from-slate-600 dark:to-slate-800',
      accent: 'from-slate-400 via-slate-300 to-slate-500',
      glow: 'bg-slate-500/10',
    },
  };
  const t = tones[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-2xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
    >
      <Card className="relative h-full overflow-hidden rounded-2xl border-border shadow-card transition-all duration-300 group-hover:border-gold/50 group-hover:shadow-soft motion-safe:group-hover:-translate-y-1">
        <div
          aria-hidden
          className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-l opacity-90 ${t.accent}`}
        />
        <div
          aria-hidden
          className={`absolute -end-10 -top-10 h-28 w-28 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${t.glow}`}
        />
        <CardContent className="relative p-5 pt-6">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-soft ring-1 transition-transform duration-300 motion-safe:group-hover:scale-105 ${t.chip}`}
            >
              <Icon className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="mb-1 truncate text-[13px] font-semibold text-muted-foreground">{title}</p>
              <p className="truncate font-display text-2xl font-bold leading-tight tabular-nums text-foreground sm:text-[27px]">
                {value}
              </p>
              {subtitle && (
                <p className="mt-1 truncate text-xs text-muted-foreground">{subtitle}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </button>
  );
}

function TaskStatBox({ label, value, icon: Icon, color, onClick }: {
  label: string;
  value: number;
  icon: React.ElementType;
  color: string;
  onClick?: () => void;
}) {
  const colors: Record<
    string,
    { chip: string; accent: string; value: string; border: string }
  > = {
    red: {
      chip: 'bg-gradient-to-br from-red-500 to-rose-700 text-white ring-red-500/30 dark:from-red-600 dark:to-rose-800',
      accent: 'from-red-500 via-rose-400 to-red-600',
      value: 'text-red-600 dark:text-red-400',
      border: 'group-hover:border-red-300 dark:group-hover:border-red-500/45',
    },
    orange: {
      chip: 'bg-gradient-to-br from-orange-500 to-amber-600 text-white ring-orange-500/30 dark:from-orange-600 dark:to-amber-700',
      accent: 'from-orange-500 via-amber-400 to-orange-600',
      value: 'text-orange-600 dark:text-orange-400',
      border: 'group-hover:border-orange-300 dark:group-hover:border-orange-500/45',
    },
    amber: {
      chip: 'bg-gradient-to-br from-amber-500 to-yellow-600 text-white ring-amber-500/30 dark:from-amber-600 dark:to-yellow-700',
      accent: 'from-amber-500 via-gold to-amber-600',
      value: 'text-amber-600 dark:text-amber-400',
      border: 'group-hover:border-amber-300 dark:group-hover:border-amber-500/45',
    },
    rose: {
      chip: 'bg-gradient-to-br from-rose-500 to-pink-700 text-white ring-rose-500/30 dark:from-rose-600 dark:to-pink-800',
      accent: 'from-rose-500 via-pink-400 to-rose-600',
      value: 'text-rose-600 dark:text-rose-400',
      border: 'group-hover:border-rose-300 dark:group-hover:border-rose-500/45',
    },
    emerald: {
      chip: 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white ring-emerald-500/30 dark:from-emerald-600 dark:to-teal-800',
      accent: 'from-emerald-500 via-emerald-300 to-teal-600',
      value: 'text-emerald-600 dark:text-emerald-400',
      border: 'group-hover:border-emerald-300 dark:group-hover:border-emerald-500/45',
    },
  };
  const c = colors[color];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="group w-full rounded-2xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
    >
      <Card
        className={`relative h-full cursor-pointer overflow-hidden rounded-2xl shadow-card transition-all duration-300 group-hover:shadow-soft motion-safe:group-hover:-translate-y-0.5 ${c.border}`}
      >
        <div
          aria-hidden
          className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-l opacity-90 ${c.accent}`}
        />
        <CardContent className={`p-4 pt-5 ${value === 0 ? 'opacity-60' : ''}`}>
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-soft ring-1 transition-transform duration-300 motion-safe:group-hover:scale-105 ${c.chip}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-muted-foreground">{label}</p>
              <p className={`font-display text-2xl font-bold leading-tight tabular-nums ${c.value}`}>
                {value.toLocaleString('en-US')}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </button>
  );
}
