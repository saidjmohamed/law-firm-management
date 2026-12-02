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
        if (allDates.length === 0) return;
        const latest = allDates.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
        if (latest.date >= todayStart && latest.date <= nextWeekDate) {
          result.push({
            id: latest.sourceData.id,
            caseId: c.id,
            caseData: c,
            delayDate: latest.date,
            date: latest.date,
            reason: latest.label,
            source: latest.source,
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
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 flex items-center gap-3.5">
                <Skeleton className="w-12 h-12 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-6 w-28" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <FlashNotifications />

      {/* الترويسة السياقية وأزرار الإجراء */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-primary">{todayFormatted}</p>
          <h2 className="mt-1 text-xl font-bold text-foreground">ملخص نشاط المكتب</h2>
          <p className="text-sm text-muted-foreground">
            متابعة القضايا الجارية، المواعيد القادمة، والتحصيل المالي في نظرة واحدة
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => {
              setSelectedCaseId(null);
              setActiveSection('cases');
            }}
            className="bg-gradient-primary btn-luxe gap-2 rounded-xl px-4"
          >
            <Plus className="h-4 w-4" />
            <span>قضية جديدة</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => setActiveSection('calendar')}
            className="gap-2 rounded-xl"
          >
            <Calendar className="h-4 w-4" />
            <span>التقويم والجلسات</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => setActiveSection('payments')}
            className="gap-2 rounded-xl"
          >
            <Wallet className="h-4 w-4" />
            <span>المدفوعات</span>
          </Button>
        </div>
      </div>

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
      <Card className="border-primary/20 bg-card shadow-xs overflow-hidden">
        <CardContent className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CircleDollarSign className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">الملخص المالي</h3>
                <p className="text-xs text-muted-foreground">تتبع الأتعاب والمبالغ المحصّلة</p>
              </div>
            </div>
            <Badge variant="secondary" className="tabular-nums font-bold">
              نسبة التحصيل: {paymentRate.toLocaleString('en-US')}%
            </Badge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl bg-muted/40 p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">إجمالي الأتعاب</p>
              <p className="text-lg font-extrabold text-foreground tabular-nums">{formatCurrency(totalFees)}</p>
            </div>
            <div className="rounded-xl bg-emerald-500/5 p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">المبالغ المحصّلة</p>
              <div className="flex items-center justify-center gap-1">
                <ArrowUpLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(totalPaid)}</p>
              </div>
            </div>
            <div className="rounded-xl bg-amber-500/5 p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">المتبقي للتحصيل</p>
              <div className="flex items-center justify-center gap-1">
                <ArrowDownLeft className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <p className={`text-lg font-extrabold tabular-nums ${totalRemaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {formatCurrency(totalRemaining)}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-muted/40 p-3 flex flex-col justify-center">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-muted-foreground">مؤشر التحصيل</span>
                <span className="font-bold text-primary tabular-nums">{paymentRate.toLocaleString('en-US')}%</span>
              </div>
              <div className="h-2.5 bg-primary/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-primary rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${Math.min(paymentRate, 100)}%` }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* مؤشرات المهام (شبكة متوازنة على الجوال والحاسوب) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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
          <Card className="border-amber-200 dark:border-amber-900/40 bg-amber-50/30 dark:bg-amber-950/10">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                مهام تحتاج اهتمامك ({urgentTasks.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {urgentTasks.map(({ t, urgency, days }) => (
                <button
                  key={t.id}
                  onClick={() => { setSelectedCaseId(t.relatedCaseId || null); setActiveSection('tasks'); }}
                  className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-lg border text-right transition-colors hover:bg-accent/50 ${
                    urgency === 'overdue' ? 'border-red-300 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20'
                    : urgency === 'today' ? 'border-orange-300 dark:border-orange-900/50 bg-orange-50/50 dark:bg-orange-950/20'
                    : urgency === 'urgent' ? 'border-rose-300 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20'
                    : 'border-amber-200 dark:border-amber-900/30'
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
                      <span className={`text-[13px] font-bold ${
                        days < 0 ? 'text-red-600 dark:text-red-400'
                        : days === 0 ? 'text-orange-600 dark:text-orange-400'
                        : 'text-amber-700 dark:text-amber-400'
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
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              القضايا حسب الطبيعة
            </CardTitle>
            <CardDescription>توزيع الملفات القضائية وفق التصنيف القانوني</CardDescription>
          </CardHeader>
          <CardContent>
            {casesByNature.length > 0 ? (
              <div className="h-[260px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={casesByNature.slice(0, 8)}
                    layout="vertical"
                    margin={{ top: 6, right: 16, left: 8, bottom: 6 }}
                  >
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <YAxis
                      type="category"
                      dataKey="nature"
                      width={110}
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

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-primary" />
              توزيع حالات القضايا
            </CardTitle>
            <CardDescription>نسبة القضايا الجارية والمؤرشفة والمفصول فيها</CardDescription>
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
                    <span className="text-2xl font-extrabold tabular-nums text-foreground">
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
                        className="flex w-full items-center justify-between rounded-xl border border-border px-3 py-2 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: STATUS_HEX[item.status] || '#64748b' }}
                          />
                          <span className="font-medium">{item.status}</span>
                        </div>
                        <span className="font-bold tabular-nums">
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
        <Card className="border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" />
              القضايا القادمة (7 أيام)
              <Badge variant="secondary" className="text-xs">
                {allUpcoming.length.toLocaleString('en-US')}
              </Badge>
            </CardTitle>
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
                    className={`p-5 rounded-xl border cursor-pointer transition-all duration-200 hover:shadow-md ${
                      isToday
                        ? 'bg-destructive/5 border-destructive/35 hover:border-destructive/60'
                        : isTomorrow
                          ? 'bg-secondary/60 border-border hover:border-primary/40'
                          : 'bg-card border-border hover:border-primary/40'
                    }`}
                    onClick={() => {
                      if (item.caseId) {
                        setSelectedCaseId(item.caseId);
                        setActiveSection('cases');
                      }
                    }}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <Badge
                        className={`text-xs font-medium px-3 py-1 ${
                          isToday
                            ? 'bg-destructive text-destructive-foreground'
                            : isTomorrow
                              ? 'bg-secondary text-secondary-foreground'
                              : 'bg-primary text-primary-foreground'
                        }`}
                      >
                        {formatDaysLabel(days)}
                      </Badge>
                      <span className="text-sm font-bold tabular-nums text-muted-foreground">
                        <DateDisplay value={dateStr} />
                      </span>
                    </div>
                    <p className="text-lg font-extrabold truncate mb-1">
                      {caseData?.caseNumber || '—'}
                    </p>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-3 min-h-[2.5rem]">
                      {caseData?.subject || '—'}
                    </p>
                    {caseData?.caseNature && (
                      <div className="mb-2">
                        <Badge variant="outline" className={`text-xs ${NATURE_BG_COLORS[caseData.caseNature] || ''}`}>
                          {caseData.caseNature}
                        </Badge>
                      </div>
                    )}
                    {(item.reason || item.court) && (
                      <div className="flex items-center gap-1.5 text-sm mb-1">
                        <Clock className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="truncate font-medium">{item.reason || item.court || '—'}</span>
                      </div>
                    )}
                    {caseData?.courtName && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Scale className="w-4 h-4 shrink-0" />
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
        <Card>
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
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              التأجيلات القادمة
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingDelays.length > 0 ? (
              <div className="space-y-2 md:max-h-72 md:overflow-y-auto smooth-scroll">
                {upcomingDelays.map((delay: any) => {
                  const caseData = cases.find((c: any) => c.id === delay.caseId);
                  return (
                    <div
                      key={delay.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-900/20 cursor-pointer hover:bg-amber-100/80 dark:hover:bg-amber-900/30 transition-colors"
                      onClick={() => {
                        if (delay.caseId) {
                          setSelectedCaseId(delay.caseId);
                          setActiveSection('cases');
                        }
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{caseData?.subject || '—'}</p>
                        <p className="text-xs text-muted-foreground truncate">{delay.reason}</p>
                      </div>
                      <Badge variant="outline" className="text-xs shrink-0 mr-2">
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
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary" />
              آخر القضايا المضافة
            </CardTitle>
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
                      className="flex items-center justify-between p-2.5 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => {
                        if (c.id) {
                          setSelectedCaseId(c.id);
                          setActiveSection('cases');
                        }
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold truncate">{c.caseNumber || '—'}</span>
                          <Badge variant="secondary" className={`${STATUS_COLORS[c.status || ''] || ''} text-xs`}>
                            {c.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{c.subject || '—'}</p>
                      </div>
                      <div className="text-left mr-3 shrink-0">
                        <p className="text-xs text-muted-foreground">{c.courtName || ''}</p>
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
    <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground max-w-xs">{description}</p>
      {actionLabel && onAction && (
        <Button variant="outline" size="sm" onClick={onAction} className="mt-4 rounded-xl">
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
  const toneClasses: Record<string, string> = {
    primary: 'bg-primary/10 text-primary',
    blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    slate: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-start rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Card className="stat-card-hover border-border shadow-xs hover:border-primary/40 h-full">
        <CardContent className="p-5">
          <div className="flex items-start gap-3.5">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${toneClasses[tone]}`}>
              <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground truncate mb-1">{title}</p>
              <p className="text-xl font-extrabold truncate tabular-nums text-foreground leading-tight">{value}</p>
              {subtitle && <p className="text-[11px] text-muted-foreground truncate mt-1">{subtitle}</p>}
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
  const colors: Record<string, string> = {
    red: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    orange: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
    emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  };
  return (
    <button type="button" onClick={onClick} aria-label={label} className="w-full rounded-xl text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
      <Card className="stat-card-hover hover:shadow-elevated cursor-pointer">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${colors[color]}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] text-muted-foreground truncate">{label}</p>
              <p className="text-lg font-extrabold tabular-nums">{value.toLocaleString('en-US')}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </button>
  );
}
