import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/**
 * توحيد رقم القضية لكشف التكرارات بدقة:
 * - تحويل الأرقام العربية الهندية والفارسية إلى أرقام قياسية
 * - إزالة المسافات الزائدة حول الفواصل
 * - حذف الأصفار البادئة من كل مقطع رقمي (مثل 26/01770 === 26/1770)
 */
export function normalizeCaseNumber(value?: string | number | null): string {
  if (value === null || value === undefined) return '';
  let normalized = String(value)
    .trim()
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[\\|]/g, '/')
    .replace(/\s*([/-])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .toLowerCase();

  normalized = normalized.replace(/\d+/g, (segment) => {
    const stripped = segment.replace(/^0+/, '');
    return stripped || '0';
  });

  return normalized;
}

/**
 * إنشاء رابط جاهز لإضافة جلسة أو تأجيل إلى تقويم قوقل بنقرة واحدة
 */
export function buildGoogleCalendarUrl(params: {
  title: string;
  date?: string | Date | null;
  time?: string | null;
  location?: string | null;
  details?: string | null;
}): string | null {
  if (!params.date) return null;

  let dateKey: string | null = null;
  if (typeof params.date === 'string') {
    const match = params.date.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) dateKey = match[1];
  }
  if (!dateKey) {
    const parsed = params.date instanceof Date ? params.date : new Date(params.date);
    if (Number.isNaN(parsed.getTime())) return null;
    dateKey = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }

  const compactDate = dateKey.replace(/-/g, '');
  let datesParam = '';

  const timeMatch = params.time?.trim().match(/^(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const startHour = Math.min(23, Math.max(0, Number(timeMatch[1])));
    const startMin = Math.min(59, Math.max(0, Number(timeMatch[2])));
    const pad = (n: number) => String(n).padStart(2, '0');
    let endDate = compactDate;
    let endHour = startHour + 1;
    if (endHour > 23) {
      // جلسة تبدأ 23:xx تنتهي بعد منتصف الليل في اليوم الموالي
      endHour = 0;
      const next = new Date(`${dateKey}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      endDate = next.toISOString().slice(0, 10).replace(/-/g, '');
    }
    datesParam = `${compactDate}T${pad(startHour)}${pad(startMin)}00/${endDate}T${pad(endHour)}${pad(startMin)}00`;
  } else {
    // توقيت افتراضي للجلسات القضائية في الجزائر: 09:00 - 10:00 صباحاً
    datesParam = `${compactDate}T090000/${compactDate}T100000`;
  }

  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    dates: datesParam,
    ctz: 'Africa/Algiers',
  });

  if (params.location?.trim()) {
    query.set('location', params.location.trim());
  }
  if (params.details?.trim()) {
    query.set('details', params.details.trim());
  }

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

/**
 * تصدير جدول إلى ملف CSV بترميز UTF-8 مع BOM لفتح العربية بشكل سليم في Excel
 */
export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): void {
  const escapeCell = (cell: string | number | null | undefined) => {
    let str = cell === null || cell === undefined ? '' : String(cell);
    // منع حقن الصيغ في Excel: خلية تبدأ بـ = + - @ تُفسَّر كصيغة
    if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
    const needsQuotes = /[",\n\r]/.test(str);
    const escaped = str.replace(/"/g, '""');
    return needsQuotes ? `"${escaped}"` : escaped;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
