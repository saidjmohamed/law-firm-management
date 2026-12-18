import prisma from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { toDateOrNull } from '@/lib/date-utils';

export async function GET() {
  try {
    const archives = await prisma.archive.findMany({
      orderBy: { archiveDate: 'desc' },
      include: {
        case: {
          select: {
            caseNumber: true,
            subject: true,
          },
        },
      },
    });
    return NextResponse.json(archives);
  } catch (error) {
    console.error('Error fetching archives:', error);
    return NextResponse.json({ error: 'Failed to fetch archives' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { caseId: rawCaseId, caseData, archiveDate, reason } = body;
    const caseId = parseInt(String(rawCaseId), 10);
    if (Number.isNaN(caseId)) {
      return NextResponse.json({ error: 'Invalid caseId' }, { status: 400 });
    }

    const archive = await prisma.archive.create({
      data: {
        caseId,
        caseData: caseData ?? '',
        archiveDate: toDateOrNull(archiveDate) ?? new Date(),
        reason: reason ?? '',
      },
    });

    return NextResponse.json(archive, { status: 201 });
  } catch (error) {
    console.error('Error creating archive:', error);
    return NextResponse.json({ error: 'Failed to create archive' }, { status: 500 });
  }
}
