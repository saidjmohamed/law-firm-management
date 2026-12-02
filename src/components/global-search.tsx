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
        className="flex items-center gap-2 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg border border-input bg-background text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors w-auto sm:w-full"
      >
        <Search className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden xs:inline sm:inline flex-1 text-right">بحث...</span>
        <kbd className="pointer-events-none hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">Ctrl</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="ابحث في القضايا والأطراف والجلسات والهيئات القضائية..." />
        <CommandList>
          <CommandEmpty>لا توجد نتائج مطابقة</CommandEmpty>

          {/* القضايا */}
          {caseItems.length > 0 && (
            <CommandGroup heading="القضايا">
              {caseItems.map(item => (
                <CommandItem
                  key={`case-${item.id}`}
                  value={item.value}
                  onSelect={() => handleSelect('case', item.id)}
                >
                  <Briefcase className="w-4 h-4 ml-2 shrink-0 text-teal-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">قضية</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* الجلسات */}
          {sessionItems.length > 0 && (
            <CommandGroup heading="الجلسات">
              {sessionItems.map(item => (
                <CommandItem
                  key={`session-${item.id}`}
                  value={item.value}
                  onSelect={() => handleSelect('session', item.caseId)}
                >
                  <Calendar className="w-4 h-4 ml-2 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">جلسة</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* الهيئات القضائية */}
          {courtItems.length > 0 && (
            <CommandGroup heading="الهيئات القضائية">
              {courtItems.map(item => (
                <CommandItem
                  key={`court-${item.id}`}
                  value={item.value}
                  onSelect={() => handleSelect('court', item.id)}
                >
                  <Scale className="w-4 h-4 ml-2 shrink-0 text-purple-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">هيئة</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* المحامون */}
          {lawyerItems.length > 0 && (
            <CommandGroup heading="المحامون">
              {lawyerItems.map(item => (
                <CommandItem
                  key={`lawyer-${item.id}`}
                  value={item.value}
                  onSelect={() => handleSelect('lawyer', item.id)}
                >
                  <BookOpen className="w-4 h-4 ml-2 shrink-0 text-indigo-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">محامي</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* وصول سريع */}
          <CommandSeparator />
          <CommandGroup heading="وصول سريع">
            {quickItems.map(qr => {
              const Icon = qr.icon;
              return (
                <CommandItem
                  key={qr.section}
                  value={`${qr.label} ${qr.keywords}`}
                  onSelect={() => {
                    setOpen(false);
                    setActiveSection(qr.section);
                  }}
                >
                  <Icon className="w-4 h-4 ml-2 shrink-0" />
                  <span>{qr.label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
