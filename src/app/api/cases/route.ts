import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { toDateOrNull } from '@/lib/date-utils';
import { normalizeCaseNumber } from '@/lib/utils';

export async function GET() {
  try {
    const cases = await prisma.case.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        parties: true,
        delays: true,
        sessions: true,
        payments: true,
      },
    });
    return NextResponse.json(cases);
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ في الخادم' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!String(body.caseNumber || '').trim() && !String(body.subject || '').trim()) {
      return NextResponse.json(
        { error: 'يرجى إدخال رقم القضية أو موضوعها على الأقل' },
        { status: 400 }
      );
    }

    // كشف التكرارات الذكي (مع توحيد الأصفار البادئة والأرقام مثل 26/01770 و 26/1770)
    const normalizedInput = normalizeCaseNumber(body.caseNumber);
    if (normalizedInput && !body.forceDuplicate) {
      const existingCases = await prisma.case.findMany({
        where: {
          caseNumber: { not: '' },
        },
        select: {
          id: true,
          caseNumber: true,
          subject: true,
        },
      });
      const existingCase = existingCases.find(
        (c) => normalizeCaseNumber(c.caseNumber) === normalizedInput
      );
      if (existingCase) {
        return NextResponse.json(
          {
            error: `قضية بنفس الرقم موجودة بالفعل (${existingCase.caseNumber})`,
            duplicate: true,
            existingRecord: {
              id: existingCase.id,
              caseNumber: existingCase.caseNumber,
              subject: existingCase.subject,
            },
          },
          { status: 409 }
        );
      }
    }

    const newCase = await prisma.case.create({
      data: {
        caseNumber: body.caseNumber || '',
        subject: body.subject || '',
        caseNature: body.caseNature || '',
        litigationStage: body.litigationStage || '',
        origCaseNumber: body.origCaseNumber || '',
        customStage: body.customStage || '',
        status: body.status || 'جارية',
        wilayaId: body.wilayaId ?? 16,
        judiciaryType: body.judiciaryType || null,
        courtLevel: body.courtLevel || null,
        courtId: body.courtId || null,
        chamber: body.chamber || '',
        chamberNumber: body.chamberNumber || null,
        councilName: body.councilName || '',
        courtName: body.courtName || '',
        totalFees: body.totalFees ?? 0,
        paidAmount: body.paidAmount ?? 0,
        registrationDate: toDateOrNull(body.registrationDate),
        firstSessionDate: toDateOrNull(body.firstSessionDate),
        delibDate: toDateOrNull(body.delibDate),
        judgmentDate: toDateOrNull(body.judgmentDate),
        barPhone: body.barPhone || '',
        lawyer: body.lawyer || '',
        notes: body.notes || '',
        judgment: body.judgment || '',
        caseResult: body.caseResult || null,
      },
    });

    return NextResponse.json(newCase, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ في الخادم' },
      { status: 500 }
    );
  }
}
