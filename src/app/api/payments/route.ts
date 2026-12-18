import prisma from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { toDateOrNull } from '@/lib/date-utils';

export async function GET() {
  try {
    const payments = await prisma.payment.findMany({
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
    return NextResponse.json(payments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    return NextResponse.json({ error: 'Failed to fetch payments' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { caseId, caseNumber, amount, type, category, date, notes } = body;


    const parsedAmount = Number(amount);
    if (amount === '' || amount === null || typeof amount === 'boolean' || !Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }
    if (type !== undefined && type !== null && !['income', 'expense'].includes(type)) {
      return NextResponse.json({ error: 'Invalid payment type' }, { status: 400 });
    }
    const numericCaseId = caseId === undefined || caseId === null || caseId === '' ? null : parseInt(String(caseId), 10);
    if (numericCaseId !== null && Number.isNaN(numericCaseId)) {
      return NextResponse.json({ error: 'Invalid caseId' }, { status: 400 });
    }

    if (numericCaseId !== null) {
      const parent = await prisma.case.findUnique({ where: { id: numericCaseId }, select: { id: true } });
      if (!parent) return NextResponse.json({ error: 'القضية المرتبطة غير موجودة' }, { status: 400 });
    }
    const payment = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        caseId: numericCaseId,
        caseNumber: caseNumber ?? '',
        amount: parsedAmount,
        type: type ?? 'income',
        category: category ?? '',
        date: toDateOrNull(date),
        notes: notes ?? '',
      },
    });

    // تحديث paidAmount في القضية عند إضافة دفعة من نوع income
    if (numericCaseId && payment.type === 'income') {
      const totalPaid = await tx.payment.aggregate({
        where: {
          caseId: numericCaseId,
          type: 'income',
        },
        _sum: { amount: true },
      });
      await tx.case.update({
        where: { id: numericCaseId },
        data: { paidAmount: totalPaid._sum.amount || 0 },
      });
    }

      return payment;
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    console.error('Error creating payment:', error);
    return NextResponse.json({ error: 'Failed to create payment' }, { status: 500 });
  }
}
