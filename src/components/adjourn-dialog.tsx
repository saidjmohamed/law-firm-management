"use client";

import { useState, type FormEvent } from "react";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AdjournDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  caseNumber?: string;
  currentDate?: string;
  onConfirm: (newDate: string, reason: string) => Promise<void>;
}

export default function AdjournDialog({
  open,
  onOpenChange,
  caseNumber,
  currentDate,
  onConfirm,
}: AdjournDialogProps) {
  const [newDate, setNewDate] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const getTodayString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving && !nextOpen) return;
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (saving) return;

    if (!newDate) {
      toast.error("يرجى اختيار تاريخ الجلسة الجديد.");
      return;
    }

    if (currentDate && newDate === currentDate.slice(0, 10)) {
      toast.error("التاريخ الجديد هو نفسه تاريخ الجلسة الحالي.");
      return;
    }

    if (newDate < getTodayString()) {
      toast.error("لا يمكن اختيار تاريخ قبل اليوم.");
      return;
    }

    setSaving(true);

    try {
      await onConfirm(newDate, reason.trim());
      setNewDate("");
      setReason("");
      onOpenChange(false);
    } catch {
      toast.error("تعذر تأجيل الجلسة. يرجى المحاولة مرة أخرى.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            تأجيل الجلسة
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {(caseNumber || currentDate) && (
            <div className="space-y-1 rounded-md border bg-muted/40 p-3 text-sm">
              {caseNumber && (
                <p>
                  <span className="font-medium">رقم القضية:</span>{" "}
                  <span dir="ltr">{caseNumber}</span>
                </p>
              )}
              {currentDate && (
                <p>
                  <span className="font-medium">تاريخ الجلسة الحالي:</span>{" "}
                  <span dir="ltr">{currentDate}</span>
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="adjourn-new-date">تاريخ الجلسة الجديد</Label>
            <Input
              id="adjourn-new-date"
              type="date"
              dir="ltr"
              value={newDate}
              onChange={(event) => setNewDate(event.target.value)}
              disabled={saving}
              className="text-left"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adjourn-reason">سبب التأجيل (اختياري)</Label>
            <Textarea
              id="adjourn-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={saving}
              rows={3}
              placeholder="اكتب سبب تأجيل الجلسة إن وجد"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={saving}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "جارٍ الحفظ…" : "تأجيل الجلسة"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
