import prisma from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { toDateOrNull } from '@/lib/date-utils';

export async function GET() {
  try {
    const sessions = await prisma.session.findMany({
      orderBy: { date: 'desc' },
      include: {
        case: {
          select: {
            caseNumber: true,
            subject: true,
          },
        },
      },
    });
    return NextResponse.json(sessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { caseId, caseNumber, date, time, court, chamber, roomNumber, notes, status, result } = body;

    const sessionDate = toDateOrNull(date);
    // تاريخ مُرسل لكنه غير صالح يُرفض (التاريخ الفارغ مسموح لتوافق استيراد النسخ القديمة)
    if (date && !sessionDate) {
      return NextResponse.json({ error: 'يرجى تحديد تاريخ صحيح للجلسة' }, { status: 400 });
    }
    const numericCaseId = caseId === undefined || caseId === null || caseId === '' ? null : parseInt(String(caseId), 10);
    if (numericCaseId !== null && Number.isNaN(numericCaseId)) {
      return NextResponse.json({ error: 'Invalid caseId' }, { status: 400 });
    }

    if (numericCaseId !== null) {
      const parent = await prisma.case.findUnique({ where: { id: numericCaseId }, select: { id: true } });
      if (!parent) return NextResponse.json({ error: 'القضية المرتبطة غير موجودة' }, { status: 400 });
    }
    const session = await prisma.session.create({
      data: {
        caseId: numericCaseId,
        caseNumber: caseNumber ?? '',
        date: sessionDate,
        time: time ?? '',
        court: court ?? '',
        chamber: chamber ?? '',
        roomNumber: roomNumber ?? '',
        notes: notes ?? '',
        status: status ?? 'scheduled',
        result: result ?? '',
      },
    });

    // ========================================================================
    // Smart Task: إنشاء مهمة "جلسة" مرتبطة بالجلسة الجديدة
    // مع reminder_offsets [7, 1, 0] (قبل 7 أيام + قبل يوم + يوم الجلسة)
    // التذكيرات تُحسب ديناميكياً عند العرض، فلا حاجة لتحديثها عند التأجيل
    // ========================================================================
    if (sessionDate && body.skipAutoTask !== true) {
      try {
        const relatedCase = numericCaseId
          ? await prisma.case.findUnique({ where: { id: numericCaseId }, select: { caseNumber: true, subject: true } })
          : null;

        await prisma.task.create({
          data: {
            title: `جلسة ${caseNumber || relatedCase?.caseNumber || ''} ${time ? `الساعة ${time}` : ''}`.trim(),
            description: `${court || ''} ${chamber ? `— ${chamber}` : ''}`.trim(),
            taskType: 'session',
            priority: 'high',
            status: 'pending',
            dueDate: sessionDate,
            reminderOffsets: JSON.stringify([7, 1, 0]),
            sourceType: 'session',
            sourceId: session.id,
            relatedCaseId: numericCaseId,
            notes: notes || null,
          },
        });
      } catch (taskErr) {
        // فشل إنشاء المهمة لا يمنع نجاح الجلسة
        console.error('Failed to create smart task for session:', taskErr);
      }
    }

    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json({ error: 'Failed to create session' }, { status: 500 });
  }
}
