'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useCases, useSessions, useJudicialBodies, useLawyers } from '@/lib/api';
import { useAppStore, type Section } from '@/lib/store';
import { formatDate } from '@/lib/constants';
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from '@/components/ui/command';
import {
  Briefcase,
  Users,
  Calendar,
  Scale,
  Banknote,
  Clock,
  Search,
  BookOpen,
} from 'lucide-react';

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const { setActiveSection, setSelectedCaseId, setSelectedLawyerId } = useAppStore();

  const { cases, isLoading: casesLoading } = useCases();
  const { sessions } = useSessions();
  const { judicialBodies: courts } = useJudicialBodies();
  const { lawyers } = useLawyers();

  // Ctrl+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  const handleSelect = useCallback((type: string, id: number | null) => {
    setOpen(false);
    if (type === 'case' && id) {
      setSelectedCaseId(id);
      setActiveSection('cases');
    } else if (type === 'session') {
      // الجلسات مدمجة في القضايا — التنقل للقضية المرتبطة
      if (id) {
        setSelectedCaseId(id);
      }
      setActiveSection('cases');
    } else if (type === 'court') {
      setActiveSection('courts');
    } else if (type === 'lawyer' && id) {
      setSelectedLawyerId(id);
      setActiveSection('lawyers');
    }
  }, [setActiveSection, setSelectedCaseId, setSelectedLawyerId]);

  // بناء عناصر القضايا للبحث — يشمل بيانات القضية والأطراف والجلسات والتأجيلات
  const caseItems = useMemo(() => {
    if (casesLoading) return [];
    return cases.map((c: any) => {
      // تجميع أسماء الأطراف وأرقام هواتفهم ومحاميهم
      const partyText = (c.parties || [])
        .map((p: any) => `${p.name || ''} ${p.phone || ''} ${p.lawyerName || ''} ${p.lawyerPhone || ''} ${p.role || ''}`)
        .join(' ');
      // تجميع أسباب التأجيلات
      const delayText = (c.delays || [])
        .map((d: any) => `${d.reason || ''} ${d.notes || ''}`)
        .join(' ');
      return {
        id: c.id!,
        value: `${c.caseNumber || ''} ${c.subject || ''} ${c.courtName || ''} ${c.councilName || ''} ${c.caseNature || ''} ${c.status || ''} ${c.notes || ''} ${c.judgment || ''} ${c.lawyer || ''} ${c.chamber || ''} ${partyText} ${delayText}`,
        title: `${c.caseNumber || '—'} — ${c.subject || '—'}`,
        subtitle: `${c.courtName || c.councilName || ''}`,
      };
    });
  }, [cases, casesLoading]);

  // بناء عناصر الجلسات للبحث
  const sessionItems = useMemo(() => {
    return sessions.map((s: any) => ({
      id: s.id!,
      caseId: s.caseId ?? null,
      value: `${s.caseNumber || ''} ${s.court || ''} ${s.chamber || ''} ${s.notes || ''} ${s.result || ''} ${formatDate(s.date)}`,
      title: `${s.caseNumber || '—'} — ${formatDate(s.date)}`,
      subtitle: `${s.court || ''} ${s.chamber || ''}`,
    }));
  }, [sessions]);

  // بناء عناصر الهيئات القضائية للبحث
  const courtItems = useMemo(() => {
    return courts.map((ct: any) => ({
      id: ct.id!,
      value: `${ct.name || ''} ${ct.type || ''}`,
      title: ct.name,
      subtitle: ct.type || '',
    }));
  }, [courts]);

  // بناء عناصر المحامين للبحث
  const lawyerItems = useMemo(() => {
    return lawyers.map((l: any) => ({
      id: l.id!,
      value: `${l.name || ''} ${l.phone || ''} ${l.barNumber || ''} ${l.barAssociation || ''} ${l.specialty || ''}`,
      title: l.name || '—',
      subtitle: `${l.specialty || ''}${l.barAssociation ? ` | ${l.barAssociation}` : ''}`,
    }));
  }, [lawyers]);

  // وصول سريع
  const quickItems: { label: string; section: Section; icon: React.ElementType; keywords: string }[] = [
    { label: 'القضايا', section: 'cases', icon: Briefcase, keywords: 'قضية قضايا' },
    { label: 'الأطراف الذين نمثلهم', section: 'represented-parties', icon: Users, keywords: 'أطراف نمثلهم' },
    { label: 'الجلسات والتقويم', section: 'calendar', icon: Calendar, keywords: 'جلسة جلسات محكمة تقويم' },
    { label: 'الهيئات القضائية', section: 'courts', icon: Scale, keywords: 'محكمة مجلس هيئة' },
    { label: 'المدفوعات', section: 'payments', icon: Banknote, keywords: 'دفع مدفوعات أتعاب' },
    { label: 'المحامون', section: 'lawyers', icon: BookOpen, keywords: 'محامي محامون نقابة دفتر' },
  ];

  return (
    <>
      {/* زر البحث */}
      <button
        onClick={() => setOpen(true)}
        className="flex w-auto items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-2.5 py-2 text-sm text-muted-foreground shadow-soft transition-all duration-200 hover:border-gold/50 hover:bg-gold/10 hover:text-foreground sm:w-full sm:px-3 sm:py-1.5"
      >
        <Search className="h-4 w-4 shrink-0 text-gold" />
        <span className="hidden xs:inline sm:inline flex-1 text-start">بحث...</span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded-md border border-gold/40 bg-gold/10 px-1.5 font-mono text-[10px] font-medium tabular-nums text-primary sm:inline-flex">
          <span className="text-xs">Ctrl</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput className="text-base" placeholder="ابحث في القضايا والأطراف والجلسات والهيئات القضائية..." />
        <CommandList>
          <CommandEmpty className="py-10 text-center text-sm text-muted-foreground">لا توجد نتائج مطابقة</CommandEmpty>

          {/* القضايا */}
          {caseItems.length > 0 && (
            <CommandGroup heading="القضايا" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-gold">
              {caseItems.map(item => (
                <CommandItem
                  key={`case-${item.id}`}
                  value={item.value}
                  className="rounded-xl px-2.5 py-2.5 data-[selected=true]:bg-gold/10"
                  onSelect={() => handleSelect('case', item.id)}
                >
                  <Briefcase className="me-2 h-8 w-8 shrink-0 rounded-lg bg-primary p-2 text-gold" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold tabular-nums">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-medium text-primary">قضية</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* الجلسات */}
          {sessionItems.length > 0 && (
            <CommandGroup heading="الجلسات" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-gold">
              {sessionItems.map(item => (
                <CommandItem
                  key={`session-${item.id}`}
                  value={item.value}
                  className="rounded-xl px-2.5 py-2.5 data-[selected=true]:bg-gold/10"
                  onSelect={() => handleSelect('session', item.caseId)}
                >
                  <Calendar className="me-2 h-8 w-8 shrink-0 rounded-lg bg-amber-100 p-2 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold tabular-nums">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-medium text-primary">جلسة</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* الهيئات القضائية */}
          {courtItems.length > 0 && (
            <CommandGroup heading="الهيئات القضائية" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-gold">
              {courtItems.map(item => (
                <CommandItem
                  key={`court-${item.id}`}
                  value={item.value}
                  className="rounded-xl px-2.5 py-2.5 data-[selected=true]:bg-gold/10"
                  onSelect={() => handleSelect('court', item.id)}
                >
                  <Scale className="me-2 h-8 w-8 shrink-0 rounded-lg bg-gold/10 p-2 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold tabular-nums">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-medium text-primary">هيئة</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* المحامون */}
          {lawyerItems.length > 0 && (
            <CommandGroup heading="المحامون" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-gold">
              {lawyerItems.map(item => (
                <CommandItem
                  key={`lawyer-${item.id}`}
                  value={item.value}
                  className="rounded-xl px-2.5 py-2.5 data-[selected=true]:bg-gold/10"
                  onSelect={() => handleSelect('lawyer', item.id)}
                >
                  <BookOpen className="me-2 h-8 w-8 shrink-0 rounded-lg bg-emerald-100 p-2 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold tabular-nums">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-medium text-primary">محامي</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* وصول سريع */}
          <CommandSeparator className="bg-gold/30" />
          <CommandGroup heading="وصول سريع" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-gold">
            {quickItems.map(qr => {
              const Icon = qr.icon;
              return (
                <CommandItem
                  key={qr.section}
                  value={`${qr.label} ${qr.keywords}`}
                  className="rounded-xl px-2.5 py-2.5 data-[selected=true]:bg-gold/10"
                  onSelect={() => {
                    setOpen(false);
                    setActiveSection(qr.section);
                  }}
                >
                  <Icon className="me-2 h-8 w-8 shrink-0 rounded-lg bg-gold/10 p-2 text-primary" />
                  <span className="font-medium">{qr.label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
