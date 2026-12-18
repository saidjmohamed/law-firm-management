import prisma from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { toDateOrNull } from '@/lib/date-utils';

function getDateKey(date: Date | null): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export async function GET() {
  try {
    const delays = await prisma.delay.findMany({
      orderBy: { delayDate: 'desc' },
      include: {
        case: {
          select: {
            caseNumber: true,
            subject: true,
            status: true,
            councilName: true,
            courtName: true,
            chamber: true,
          },
        },
      },
    });
    return NextResponse.json(delays);
  } catch (error) {
    console.error('Error fetching delays:', error);
    return NextResponse.json({ error: 'Failed to fetch delays' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { caseId, delayDate, reason, notes, allowDuplicate } = body;

    const numericCaseId = Number(caseId);
    if (!numericCaseId || Number.isNaN(numericCaseId)) {
      return NextResponse.json(
        { error: 'يرجى اختيار القضية قبل حفظ التأجيل' },
        { status: 400 }
      );
    }

    const parent = await prisma.case.findUnique({ where: { id: numericCaseId }, select: { id: true } });
    if (!parent) return NextResponse.json({ error: 'القضية المرتبطة غير موجودة' }, { status: 400 });
    const parsedDate = toDateOrNull(delayDate);
    if (!parsedDate) {
      return NextResponse.json(
        { error: 'يرجى تحديد تاريخ صحيح للتأجيل' },
        { status: 400 }
      );
    }

    // منع التكرار الصامت لتأجيل نفس القضية في نفس اليوم
    if (!allowDuplicate) {
      const targetKey = getDateKey(parsedDate);
      const existingDelays = await prisma.delay.findMany({
        where: { caseId: numericCaseId },
        select: { id: true, delayDate: true, reason: true },
      });
      const sameDayDelay = existingDelays.find(
        (d) => getDateKey(d.delayDate) === targetKey
      );
      if (sameDayDelay) {
        return NextResponse.json(
          {
            error: 'يوجد بالفعل تأجيل مسجل لهذه القضية في نفس التاريخ — يمكنك تعديل التأجيل الموجود بدلاً من تكراره',
            duplicate: true,
            existingDelay: sameDayDelay,
          },
          { status: 409 }
        );
      }
    }

    const delay = await prisma.delay.create({
      data: {
        caseId: numericCaseId,
        delayDate: parsedDate,
        reason: reason ?? '',
        notes: notes ?? '',
      },
    });

    return NextResponse.json(delay, { status: 201 });
  } catch (error) {
    console.error('Error creating delay:', error);
    return NextResponse.json({ error: 'Failed to create delay' }, { status: 500 });
  }
}
