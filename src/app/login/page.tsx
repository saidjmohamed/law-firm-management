'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Gavel, Lock, Eye, EyeOff, Loader2, ShieldCheck, Scale, Briefcase, CalendarDays, FileCheck2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        router.push('/');
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'كلمة المرور غير صحيحة');
      }
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مجدداً');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main dir="rtl" className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-2">
      {/* لوحة الهوية القانونية */}
      <aside className="pattern-navy relative hidden flex-col justify-between overflow-hidden bg-[#101d36] p-12 text-[#f7f3e8] lg:flex">
        <div className="pointer-events-none absolute -bottom-24 -start-24 h-80 w-80 rounded-full bg-white/5 " aria-hidden="true" />
        <div className="pointer-events-none absolute -top-20 -end-20 h-72 w-72 rounded-full bg-amber-300/10 " aria-hidden="true" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="bg-gradient-gold flex h-14 w-14 items-center justify-center rounded-2xl shadow-lifted ring-1 ring-white/25">
            <Scale className="h-6 w-6" strokeWidth={1.7} />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#d9ab4e]">النظام المهني الداخلي</p>
            <h1 className="font-display text-[22px] font-bold leading-8">مكتب الأستاذ سايج محمد</h1>
          </div>
        </div>

        <div className="relative z-10 space-y-6">
          <h2 className="font-display text-4xl font-bold leading-snug">
            تنظيم دقيق للقضايا والجلسات والآجال القانونية في مكان واحد
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-[#d7deee]/85">
            متابعة شاملة للملفات القضائية، المواعيد والمهام الذكية، الأتعاب والمدفوعات، والجهات القضائية الجزائرية بواجهة سريعة وآمنة.
          </p>
          <div className="grid grid-cols-1 gap-3 pt-2">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm">
              <Briefcase className="h-4 w-4 shrink-0 text-[#d9ab4e]" />
              <span>إدارة متكاملة لملفات القضايا والأطراف والطباعة الرسمية A4</span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm">
              <CalendarDays className="h-4 w-4 shrink-0 text-[#d9ab4e]" />
              <span>تقويم ذكي للجلسات والتأجيلات وتنبيهات الآجال القانونية</span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm">
              <FileCheck2 className="h-4 w-4 shrink-0 text-[#d9ab4e]" />
              <span>متابعة الأتعاب والتحصيل والنسخ الاحتياطي الآمن للبيانات</span>
            </div>
          </div>
        </div>

        <p className="relative z-10 border-t border-white/10 pt-5 text-xs text-[#d7deee]/60">
          نظام داخلي محمي لتنظيم أعمال مكتب المحاماة
        </p>
      </aside>

      {/* نموذج تسجيل الدخول */}
      <div className="relative flex min-h-screen items-center justify-center bg-[#0a1a33] px-4 py-10 sm:px-8 lg:bg-background">
        <div className="bg-gradient-gold pointer-events-none absolute inset-x-0 top-0 h-1.5 lg:hidden" aria-hidden="true" />
        <div className="w-full max-w-[420px]">
          <div className="mb-8 text-center lg:text-start">
            <div className="bg-gradient-gold mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl shadow-lifted lg:hidden">
              <Scale className="h-7 w-7" strokeWidth={1.6} />
            </div>
            <p className="mb-1.5 text-xs font-bold tracking-wide text-gold">مكتب الأستاذ سايج محمد — محامٍ لدى المجلس</p>
            <h1 className="font-display text-3xl font-bold leading-snug text-white lg:text-foreground">
              مرحباً بعودتك
            </h1>
            <p className="mt-1.5 text-sm text-[#d7deee] lg:text-muted-foreground">
              أدخل كلمة المرور للوصول إلى لوحة إدارة المكتب
            </p>
          </div>

          <section className="rounded-3xl border-2 border-gold bg-[#fffaf0] p-6 shadow-lifted sm:p-8">
            <div className="mb-6 flex items-center gap-3 border-b border-border pb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-gold ring-1 ring-gold/30">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">تسجيل الدخول</h2>
                <p className="text-xs text-muted-foreground">الوصول محمي بكلمة مرور مشفّرة</p>
              </div>
            </div>

            {error && (
              <div role="alert" className="mb-5 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="password" className="block text-sm font-semibold text-foreground">
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute inset-y-0 start-3.5 my-auto h-[18px] w-[18px] text-muted-foreground" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    className="h-12 w-full rounded-xl border border-input bg-background pe-11 ps-11 text-start text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-gold focus:ring-4 focus:ring-ring/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 end-0 flex items-center px-3.5 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-luxe bg-gradient-gold flex h-12 text-base font-extrabold w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold shadow-card disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جارٍ التحقق...</span>
                  </>
                ) : (
                  <>
                    <Gavel className="h-4 w-4" />
                    <span>دخول إلى النظام</span>
                  </>
                )}
              </button>
            </form>
          </section>

          <p className="mt-6 text-center text-xs text-[#d7deee]/80 lg:text-muted-foreground">
            نظام داخلي لتنظيم أعمال المكتب ومتابعة الملفات القضائية
          </p>
        </div>
      </div>
    </main>
  );
}
