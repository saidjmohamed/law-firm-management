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
      { id: 'cases', label: 'القضايا', icon: Briefcase },
      { id: 'represented-parties', label: 'الأطراف الذين نمثلهم', icon: Users },
      { id: 'tasks', label: 'المهام', icon: ListChecks },
      { id: 'calendar', label: 'التقويم والجلسات', icon: Calendar },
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

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex min-h-[76px] items-center gap-3 border-b border-sidebar-border px-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Scale className="h-5 w-5" strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-bold leading-6 text-foreground">إدارة مكتب المحاماة</h1>
          <p className="truncate text-xs text-muted-foreground">نظام تسيير المكتب والقضايا</p>
        </div>
      </div>

      <nav aria-label="التنقل الرئيسي" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-bold text-muted-foreground">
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
                    'group flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-xs ring-1 ring-primary/15'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-[17px] w-[17px] shrink-0 transition-colors',
                      isActive ? 'text-sidebar-primary' : 'text-muted-foreground group-hover:text-foreground'
                    )}
                    strokeWidth={1.8}
                  />
                  <span className="truncate">{item.label}</span>
                  {isActive && <span className="ms-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" aria-hidden="true" />}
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
            className="h-9 justify-center gap-2 border-sidebar-border bg-transparent px-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="h-9 justify-center gap-2 border-sidebar-border bg-transparent px-2 text-xs text-sidebar-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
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
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[256px] flex-col border-e border-sidebar-border bg-sidebar lg:flex">
        <SidebarContent />
      </aside>

      <div className="flex min-h-screen flex-col lg:ms-[256px]">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-border/80 bg-card/95 px-4 shadow-xs backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="فتح قائمة التنقل" className="h-10 w-10 border-border lg:hidden">
                  <Menu className="h-[18px] w-[18px]" />
                  <span className="sr-only">فتح القائمة</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[268px] border-e border-sidebar-border bg-sidebar p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>القائمة الجانبية</SheetTitle>
                </SheetHeader>
                <SidebarContent />
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <p className="hidden text-[11px] leading-4 text-muted-foreground sm:block">مكتب المحاماة</p>
              <h2 className="truncate text-[16px] font-bold leading-6 text-foreground">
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

        <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-68px)] min-w-0 flex-1 bg-background p-3 outline-none sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
