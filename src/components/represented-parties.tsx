'use client';

import React, { useMemo, useState } from 'react';
import { useParties } from '@/lib/api';
import { useAppStore } from '@/lib/store';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, UserRound, Briefcase, Phone } from 'lucide-react';

type RepresentedParty = {
  id: number;
  name?: string | null;
  role?: string | null;
  side?: string | null;
  phone?: string | null;
  phone2?: string | null;
  address?: string | null;
  contactNotes?: string | null;
  lawyerName?: string | null;
  lawyerPhone?: string | null;
  caseId: number;
  case?: { id: number; caseNumber?: string; subject?: string; status?: string } | null;
};

/**
 * تبويب الأطراف الذين نمثلهم: مصدره سجلات الأطراف داخل القضايا،
 * ولا ينشئ كياناً مستقلاً للأشخاص.
 */
export function RepresentedParties() {
  const [search, setSearch] = useState('');
  const { setSelectedCaseId, setActiveSection } = useAppStore();
  const { parties, isLoading } = useParties();

  const represented = useMemo(() => {
    const rows = ((parties || []) as RepresentedParty[]).filter(p => p.side === 'for');
    const q = search.trim().toLocaleLowerCase();
    if (!q) return rows;
    return rows.filter(p =>
      [p.name, p.role, p.phone, p.phone2, p.address, p.contactNotes, p.lawyerName, p.lawyerPhone, p.case?.caseNumber, p.case?.subject]
        .some(value => String(value || '').toLocaleLowerCase().includes(q))
    );
  }, [parties, search]);

  if (isLoading) {
    return <div className="space-y-3"><Skeleton className="h-11 w-full rounded-xl" />{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}</div>;
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-3 h-4 w-4 text-gold" />
          <Input type="search" aria-label="البحث عن طرف بالاسم أو رقم القضية أو المحامي" value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث بالاسم أو رقم القضية أو المحامي..." className="rounded-xl pe-9 shadow-soft" />
        </div>
        <Badge variant="secondary" className="w-fit shrink-0 self-start border border-gold/40 bg-gold/10 tabular-nums text-primary sm:self-center rounded-full">{represented.length === 1 ? 'طرف واحد' : represented.length === 2 ? 'طرفان' : represented.length <= 10 ? `${represented.length} أطراف` : `${represented.length} طرفاً`}</Badge>
      </div>

      {represented.length ? (
        <div className="space-y-3">
          {represented.map(party => (
            <Card key={party.id} className="transition-all duration-200 hover:shadow-card motion-safe:hover:-translate-y-0.5 hover:border-gold/40">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <UserRound className="h-10 w-10 shrink-0 rounded-full bg-primary p-2.5 text-gold" />
                    <span className="font-display text-base font-bold">{party.name || 'طرف دون اسم'}</span>
                    {party.role && <Badge variant="outline" className="border-gold/40 bg-gold/10 text-primary rounded-full">{party.role}</Badge>}
                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 rounded-full">نمثل هذا الطرف</Badge>
                  </div>
                  {party.phone && <p className="flex items-center gap-1 text-sm text-muted-foreground"><Phone className="h-3.5 w-3.5 text-gold" /><span dir="ltr" className="tabular-nums">{party.phone}</span></p>}
                  {party.phone2 && <p className="text-sm text-muted-foreground">هاتف إضافي: {party.phone2}</p>}
                  {party.address && <p className="text-sm text-muted-foreground">العنوان: {party.address}</p>}
                  {party.contactNotes && <p className="text-sm text-muted-foreground">ملاحظات الاتصال: {party.contactNotes}</p>}
                  {(party.lawyerName || party.lawyerPhone) && <p className="text-sm text-muted-foreground">المحامي: {party.lawyerName || 'غير محدد'}{party.lawyerPhone ? <span dir="ltr"> — {party.lawyerPhone}</span> : ''}</p>}
                </div>
                <button type="button" onClick={() => { setSelectedCaseId(party.caseId); setActiveSection('cases'); }} className="shrink-0 rounded-xl border border-gold/30 bg-gold/10 p-3 text-start text-sm transition-all duration-200 hover:border-gold/60 hover:shadow-soft">
                  <div className="flex items-center gap-1 font-semibold text-primary"><Briefcase className="h-4 w-4 text-gold" />القضية</div>
                  <p className="font-bold tabular-nums">{party.case?.caseNumber || `ملف داخلي ${party.caseId}`}</p>
                  {party.case?.subject && <p className="text-muted-foreground">{party.case.subject}</p>}
                </button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-dashed"><CardContent className="p-8 text-center text-sm text-muted-foreground"><UserRound className="mx-auto mb-3 h-14 w-14 rounded-full bg-gold/10 p-3.5 text-gold" />لا توجد أطراف مسجلة نمثلها في القضايا.</CardContent></Card>
      )}
    </div>
  );
}
