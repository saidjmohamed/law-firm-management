'use client';

import React, { useState } from 'react';
import { useSettings, updateSetting, getSettingValue } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Save, User, Phone, MapPin, Shield, AlertTriangle } from 'lucide-react';
import { DuplicateScanner } from '@/components/duplicate-scanner';

export function SettingsManager() {
  const { settings, isLoading } = useSettings();

  // Local edits track only changes; displayed value falls back to server data
  const [isSaving, setIsSaving] = useState(false);
  const [localEdits, setLocalEdits] = useState<Record<string, string>>({});

  const lawyerName = localEdits.lawyerName ?? getSettingValue(settings, 'lawyerName');
  const lawyerTitle = localEdits.lawyerTitle ?? getSettingValue(settings, 'lawyerTitle');
  const lawyerAddress = localEdits.lawyerAddress ?? getSettingValue(settings, 'lawyerAddress');
  const lawyerPhone = localEdits.lawyerPhone ?? getSettingValue(settings, 'lawyerPhone');

  async function saveSettings() {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await Promise.all([
        updateSetting('lawyerName', lawyerName),
        updateSetting('lawyerTitle', lawyerTitle),
        updateSetting('lawyerAddress', lawyerAddress),
        updateSetting('lawyerPhone', lawyerPhone),
      ]);
      setLocalEdits({});
      toast.success('تم حفظ الإعدادات بنجاح');
    } catch (err) {
      toast.error('حدث خطأ أثناء حفظ الإعدادات');
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return null;

  return (
    <div className="space-y-6">
      {/* معلومات المحامي */}
      <Card>
        <CardHeader className="border-b border-gold/20 pb-3">
          <CardTitle className="flex items-center gap-2 font-display text-lg font-bold">
            <User className="h-9 w-9 shrink-0 rounded-xl bg-primary p-2 text-gold" />
            معلومات المحامي
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label className="text-xs font-semibold">الاسم واللقب</Label>
            <Input
              className="rounded-xl"
              value={lawyerName}
              onChange={(e) => setLocalEdits((prev) => ({ ...prev, lawyerName: e.target.value }))}
              placeholder="الاسم واللقب"
            />
          </div>
          <div>
            <Label className="text-xs font-semibold">الصفة</Label>
            <Input
              className="rounded-xl"
              value={lawyerTitle}
              onChange={(e) => setLocalEdits((prev) => ({ ...prev, lawyerTitle: e.target.value }))}
              placeholder="محام لدى المجلس"
            />
          </div>
          <div>
            <Label className="text-xs font-semibold">العنوان</Label>
            <Input
              className="rounded-xl"
              value={lawyerAddress}
              onChange={(e) => setLocalEdits((prev) => ({ ...prev, lawyerAddress: e.target.value }))}
              placeholder="عنوان المكتب"
            />
          </div>
          <div>
            <Label className="text-xs font-semibold">الهاتف</Label>
            <Input
              className="rounded-xl"
              value={lawyerPhone}
              onChange={(e) => setLocalEdits((prev) => ({ ...prev, lawyerPhone: e.target.value }))}
              placeholder="رقم الهاتف"
            />
          </div>
          <Button onClick={saveSettings} disabled={isSaving} className="shadow-soft">
            <Save className="w-4 h-4 me-2" />
            حفظ الإعدادات
          </Button>
        </CardContent>
      </Card>

      {/* فحص التكرارات */}
      <Card className="border-amber-200 dark:border-amber-800">
        <CardHeader className="border-b border-gold/20 pb-3">
          <CardTitle className="flex items-center gap-2 font-display text-lg font-bold">
            <Shield className="h-9 w-9 shrink-0 rounded-xl bg-amber-100 p-2 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" />
            فحص التكرارات
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3">
            يقوم هذا الفحص بالبحث في جميع البيانات عن العناصر المكررة (أطراف داخل القضية نفسها، محامون، هيئات قضائية، قضايا) ويعرضها لك لتتمكن من حذف التكرارات غير الضرورية.
          </p>
          <DuplicateScanner />
        </CardContent>
      </Card>

      {/* حول التطبيق */}
      <Card>
        <CardHeader className="border-b border-gold/20 pb-3">
          <CardTitle className="flex items-center gap-2 font-display text-lg font-bold"><span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full bg-gold" />حول التطبيق</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>مكتب الاستاذ سايج محمد محام لدى المجلس</p>
            <p>نظام إدارة مكتب المحاماة - الإصدار 3.0</p>
            <p>قاعدة بيانات سحابية - البيانات محفوظة بأمان</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
