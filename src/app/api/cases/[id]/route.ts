import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { toDateOrNull } from '@/lib/date-utils';
import { createJudgmentFollowUpTasks } from '@/lib/auto-tasks';

// حقول التواريخ التي يجب تحويلها من String إلى DateTime
const DATE_FIELDS = ['registrationDate', 'firstSessionDate', 'delibDate', 'judgmentDate'];

const ALLOWED_FIELDS = [
  'caseNumber', 'subject', 'caseNature', 'litigationStage', 'origCaseNumber',
  'customStage', 'status', 'wilayaId', 'judiciaryType', 'courtLevel', 'courtId',
  'chamber', 'chamberNumber', 'councilName', 'courtName', 'totalFees',
  'paidAmount', 'registrationDate', 'firstSessionDate', 'delibDate',
  'judgmentDate', 'barPhone', 'lawyer', 'notes', 'judgment', 'caseResult',
];

function normalizeUpdateData(data: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const f of ALLOWED_FIELDS) {
    if (data[f] !== undefined) out[f] = data[f];
  }

  // تحويل الأرقام
  for (const f of ['wilayaId', 'totalFees', 'paidAmount', 'chamberNumber', 'courtId']) {
    if (out[f] !== undefined && out[f] !== null && out[f] !== '') {
      out[f] = parseInt(String(out[f]));
      if (isNaN(out[f])) delete out[f];
    } else if (out[f] === '') {
      out[f] = null;
    }
  }

  // تحويل التواريخ
  for (const f of DATE_FIELDS) {
    if (out[f] !== undefined) {
      out[f] = toDateOrNull(out[f]);
    }
  }

  // caseResult — السماح بـ null
  if (out.caseResult === '' || out.caseResult === '_none') out.caseResult = null;

  return out;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numericId = parseInt(id, 10);
    if (Number.isNaN(numericId)) return NextResponse.json({ error: 'معرف غير صالح' }, { status: 400 });
    const caseData = await prisma.case.findUnique({
      where: { id: numericId },
      include: {
        parties: true,
        delays: true,
        sessions: {
          orderBy: { date: 'desc' },
        },
        payments: {
          orderBy: { date: 'desc' },
        },
        archives: true,
      },
    });

    if (!caseData) {
      return NextResponse.json(
        { error: 'القضية غير موجودة' },
        { status: 404 }
      );
    }

    return NextResponse.json(caseData);
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ في الخادم' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numericId = parseInt(id, 10);
    if (Number.isNaN(numericId)) return NextResponse.json({ error: 'معرف غير صالح' }, { status: 400 });
    const body = await request.json();

    // إزالة الحقول العلاقية وغير المسموح بتحديثها مباشرة
    const {
      id: _id,
      createdAt,
      updatedAt,
      parties,
      delays,
      sessions,
      payments,
      archives,
      ...updateData
    } = body;

    const normalized = normalizeUpdateData(updateData);

    const updatedCase = await prisma.case.update({
      where: { id: numericId },
      data: normalized,
    });

    // ========================================================================
    // نظام المهام التلقائية الذكي
    // عند تسجيل نتيجة الحكم (caseResult = won/lost)، ينشئ تلقائياً:
    // 1. سحب الحكم (أولوية قصوى — يجب سحبه قبل أي إجراء)
    // 2. متابعة التنفيذ (عند الربح)
    // 3. متابعة الاستئناف / المعارضة / الطعن بالنقض (عند الخسارة)
    // ========================================================================
    if (normalized.caseResult && (normalized.caseResult === 'won' || normalized.caseResult === 'lost')) {
      await createJudgmentFollowUpTasks(
        numericId,
        normalized.caseResult,
        updatedCase.caseNumber || undefined,
      );
    }

    return NextResponse.json(updatedCase);
  } catch (error: any) {
    console.error('PUT /api/cases/[id] error:', error);
    return NextResponse.json(
      { error: 'حدث خطأ في الخادم' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numericId = parseInt(id, 10);
    if (Number.isNaN(numericId)) return NextResponse.json({ error: 'معرف غير صالح' }, { status: 400 });
    const body = await request.json();

    // إزالة الحقول العلاقية وغير المسموح بتحديثها مباشرة
    const {
      id: _id,
      createdAt,
      updatedAt,
      parties,
      delays,
      sessions,
      payments,
      archives,
      ...updateData
    } = body;

    const normalized = normalizeUpdateData(updateData);

    const updatedCase = await prisma.case.update({
      where: { id: numericId },
      data: normalized,
    });

    // ========================================================================
    // نظام المهام التلقائية الذكي (نفس منطق PUT)
    // ========================================================================
    if (normalized.caseResult && (normalized.caseResult === 'won' || normalized.caseResult === 'lost')) {
      await createJudgmentFollowUpTasks(
        numericId,
        normalized.caseResult,
        updatedCase.caseNumber || undefined
      );
    }

    return NextResponse.json(updatedCase);
  } catch (error: any) {
    console.error('PATCH /api/cases/[id] error:', error);
    return NextResponse.json(
      { error: 'حدث خطأ في الخادم' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numericId = parseInt(id, 10);
    if (Number.isNaN(numericId)) return NextResponse.json({ error: 'معرف غير صالح' }, { status: 400 });

    await prisma.case.delete({
      where: { id: numericId },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ في الخادم' },
      { status: 500 }
    );
  }
}
