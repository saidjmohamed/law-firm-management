'use client';

import React, { useState } from 'react';
import { useAppStore, type Section } from '@/lib/store';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Banknote,
  HardDrive,
  Settings,
  Scale,
  Menu,
  Moon,
  Sun,
  LogOut,
  ListChecks,
  Calendar,
  Archive,
  FileText,
  Shield,
  CalendarDays,
  Gavel,
  FileWarning,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { GlobalSearch } from '@/components/global-search';
import { DailyTasksDialog } from '@/components/daily-tasks-dialog';

interface NavItem {
  id: Section;
  label: string;
  icon: React.ElementType;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: 'العمل القانوني',
    items: [
      { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
      { id: 'sessions-delays', label: 'الجلسات والتأجيلات', icon: Gavel },
      { id: 'cases', label: 'القضايا', icon: Briefcase },
      { id: 'complaints', label: 'الشكاوى السارية', icon: FileWarning },
      { id: 'represented-parties', label: 'الأطراف الذين نمثلهم', icon: Users },
      { id: 'tasks', label: 'المهام', icon: ListChecks },
      { id: 'calendar', label: 'التقويم العام', icon: Calendar },
    ],
  },
  {
    title: 'المالية والجهات',
    items: [
      { id: 'payments', label: 'المستحقات والمدفوعات', icon: Banknote },
      { id: 'courts', label: 'الجهات القضائية', icon: Scale },
      { id: 'lawyers', label: 'المحامون والمساعدون', icon: Shield },
      { id: 'archives', label: 'الأرشيف', icon: Archive },
    ],
  },
  {
    title: 'أدوات النظام',
    items: [
      { id: 'converter', label: 'محوّل المستندات (PDF)', icon: FileText },
      { id: 'backup', label: 'النسخ الاحتياطي', icon: HardDrive },
      { id: 'settings', label: 'الإعدادات', icon: Settings },
    ],
  },
];

const allNavItems: NavItem[] = navGroups.flatMap((g) => g.items);

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { activeSection, setActiveSection } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // نتابع إلى صفحة الدخول حتى عند تعذر الاتصال بالخادم.
    }
    window.location.assign('/login');
  };

  const currentLabel = allNavItems.find((item) => item.id === activeSection)?.label || 'لوحة التحكم';
  const todayLabel = new Intl.DateTimeFormat('ar-DZ', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date());
  const bottomNavItems = allNavItems.filter((item) =>
    ['dashboard', 'sessions-delays', 'cases', 'complaints'].includes(item.id)
  );

  const sidebarContent = (
    <div className="pattern-navy flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex min-h-[92px] items-center gap-3 border-b border-sidebar-border px-5">
        <div className="bg-gradient-gold flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-card ring-1 ring-white/20">
          <Scale className="h-6 w-6" strokeWidth={1.7} />
        </div>
        <div className="min-w-0">
          <h1 className="font-display truncate text-[19px] font-bold leading-7 text-white">مكتب الأستاذ سايج محمد</h1>
          <p className="truncate text-xs text-sidebar-foreground/70">محامٍ لدى المجلس — تسيير المكتب والقضايا</p>
        </div>
      </div>

      <nav aria-label="التنقل الرئيسي" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="flex items-center gap-2 px-3 pb-1.5 text-[11px] font-bold tracking-wide text-sidebar-primary/90">
              <span className="h-px w-4 bg-sidebar-primary/50" aria-hidden="true" />
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileOpen(false);
                  }}
                  className={cn(
                    'group relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-sidebar-primary font-extrabold text-[#0a1a33] shadow-card ring-2 ring-white/30'
                      : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-white'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-[17px] w-[17px] shrink-0 transition-colors',
                      isActive ? 'text-[#0a1a33]' : 'text-sidebar-foreground/50 group-hover:text-sidebar-primary'
                    )}
                    strokeWidth={1.8}
                  />
                  <span className="truncate">{item.label}</span>
                  {isActive && <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-sidebar-primary" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={toggleTheme}
            className="h-10 justify-center gap-2 border-sidebar-border bg-white/5 px-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="h-10 justify-center gap-2 border-sidebar-border bg-white/5 px-2 text-xs text-sidebar-foreground hover:border-destructive/50 hover:bg-destructive/15 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            <span>خروج</span>
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground antialiased">
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        تجاوز إلى المحتوى الرئيسي
      </a>
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[272px] flex-col border-e border-sidebar-border bg-sidebar lg:flex">
        {sidebarContent}
      </aside>

      <div className="flex min-h-screen flex-col lg:ms-[272px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-3 border-b-4 border-gold bg-[#0a1a33] text-white px-4 shadow-soft sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="فتح قائمة التنقل" className="h-10 w-10 border-border lg:hidden">
                  <Menu className="h-[18px] w-[18px]" />
                  <span className="sr-only">فتح القائمة</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[284px] border-e border-sidebar-border bg-sidebar p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>القائمة الجانبية</SheetTitle>
                </SheetHeader>
                {sidebarContent}
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <p className="hidden items-center gap-1.5 text-[11px] leading-4 text-[#d9c48f] sm:flex">
                <CalendarDays className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                {todayLabel}
              </p>
              <h2 className="font-display truncate text-[22px] font-extrabold leading-7 text-white">
                {currentLabel}
              </h2>
            </div>
          </div>

          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
            <div className="w-auto sm:w-64">
              <GlobalSearch />
            </div>
            <DailyTasksDialog />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-72px)] min-w-0 flex-1 p-3 pb-24 outline-none sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          <div className="mx-auto w-full max-w-7xl">
            {children}
          </div>
        </main>
      </div>

      {/* شريط تنقل سفلي للجوال */}
      <nav
        aria-label="التنقل السفلي"
        className="pattern-navy fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] shadow-lifted lg:hidden"
      >
        <div className="grid grid-cols-5">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  'relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
                  isActive ? 'font-extrabold text-[#e5c476]' : 'text-sidebar-foreground/65 hover:text-white'
                )}
              >
                {isActive && (
                  <span className="absolute inset-x-6 top-0 h-[3px] rounded-full bg-sidebar-primary" aria-hidden="true" />
                )}
                <span className={cn('flex h-9 w-14 items-center justify-center rounded-full', isActive && 'bg-sidebar-primary')}><Icon className={cn('h-5 w-5', isActive && 'text-[#0a1a33]')} strokeWidth={1.8} /></span>
                <span className="max-w-full truncate">{item.label.replace('الجلسات والتأجيلات', 'الجلسات').replace('الشكاوى السارية', 'الشكاوى')}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-sidebar-foreground/65 transition-colors hover:text-white"
          >
            <Menu className="h-5 w-5" strokeWidth={1.8} />
            <span>المزيد</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
