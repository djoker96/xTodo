"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/axios";
import {
  Recurrence,
  NotifyBefore,
  NotifyBeforeUnit,
  ReminderRepeatOption,
  REMINDER_REPEAT_LABELS,
  buildReminderRecurrence,
  reminderRepeatOptionOf,
  toYMD,
} from "@9chum/shared";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { DatePicker } from "@/components/date-picker/date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayLocalYMD } from "@/lib/utils";
import { vi } from "date-fns/locale";

export interface ReminderDraft {
  title: string;
  description: string;
  remindAt: string;
  recurrence: Recurrence | null;
  notifyBefore: NotifyBefore | null;
  taskId?: string | null;
}

type NotifyOptionKey =
  "NONE" | "M30" | "H1" | "D1" | "D2" | "W1" | "W2" | "CUSTOM";
const NOTIFY_LABELS: Record<NotifyOptionKey, string> = {
  NONE: "Không",
  M30: "Trước 30 phút",
  H1: "Trước 1 giờ",
  D1: "Trước 1 ngày",
  D2: "Trước 2 ngày",
  W1: "Trước 1 tuần",
  W2: "Trước 2 tuần",
  CUSTOM: "Tuỳ chỉnh",
};
const NOTIFY_PRESETS: Record<string, NotifyBefore> = {
  M30: { value: 30, unit: "MINUTE" },
  H1: { value: 1, unit: "HOUR" },
  D1: { value: 1, unit: "DAY" },
  D2: { value: 2, unit: "DAY" },
  W1: { value: 1, unit: "WEEK" },
  W2: { value: 2, unit: "WEEK" },
};
const notifyOptionOf = (nb: NotifyBefore | null): NotifyOptionKey => {
  if (!nb) return "NONE";
  const hit = Object.entries(NOTIFY_PRESETS).find(
    ([, v]) => v.value === nb.value && v.unit === nb.unit,
  );
  return hit ? (hit[0] as NotifyOptionKey) : "CUSTOM";
};

const UNIT_LABELS: Record<NotifyBeforeUnit, string> = {
  MINUTE: "Phút",
  HOUR: "Giờ",
  DAY: "Ngày",
  WEEK: "Tuần",
  MONTH: "Tháng",
};

const fromYMD = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const nowHm = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function ReminderDialog({
  open,
  onOpenChange,
  value,
  defaults,
  taskPicker = false,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: any | null;
  defaults?: { title?: string; description?: string };
  taskPicker?: boolean;
  onSave: (draft: ReminderDraft) => void | Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayLocalYMD());
  const [time, setTime] = useState("09:00");
  const [repeat, setRepeat] = useState<ReminderRepeatOption>("NONE");
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [notifyOption, setNotifyOption] = useState<NotifyOptionKey>("NONE");
  const [customNotifyValue, setCustomNotifyValue] = useState(1);
  const [customNotifyUnit, setCustomNotifyUnit] =
    useState<NotifyBeforeUnit>("DAY");
  const [taskId, setTaskId] = useState<string>("NONE");
  const [tasks, setTasks] = useState<any[]>([]);

  // Mỗi lần mở: nạp reminder hiện có (sửa) hoặc reset về mặc định (tạo mới)
  useEffect(() => {
    if (!open) return;
    if (value) {
      const at = new Date(value.remindAt);
      setTitle(value.title ?? "");
      setDescription(value.description ?? "");
      setDate(toYMD(at));
      setTime(
        `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`,
      );
      const rec: Recurrence | null = value.recurrence ?? null;
      setRepeat(reminderRepeatOptionOf(rec));
      setCustomDates(rec?.type === "CUSTOM_DATES" ? (rec.dates ?? []) : []);
      const nb: NotifyBefore | null = value.notifyBefore ?? null;
      setNotifyOption(notifyOptionOf(nb));
      setCustomNotifyValue(nb?.value ?? 1);
      setCustomNotifyUnit(nb?.unit ?? "DAY");
      setTaskId(value.taskId ?? "NONE");
    } else {
      setTitle(defaults?.title ?? "");
      setDescription(defaults?.description ?? "");
      setDate(todayLocalYMD());
      setTime("09:00");
      setRepeat("NONE");
      setCustomDates([]);
      setNotifyOption("NONE");
      setCustomNotifyValue(1);
      setCustomNotifyUnit("DAY");
      setTaskId("NONE");
    }
  }, [open, value]);

  useEffect(() => {
    if (open && taskPicker && tasks.length === 0) {
      api
        .get("/tasks")
        .then((res) => setTasks(res.data))
        .catch(console.error);
    }
  }, [open, taskPicker]);

  const isValid =
    title.trim().length > 0 &&
    !!date &&
    !!time &&
    (repeat !== "CUSTOM" || customDates.length > 0) &&
    (notifyOption !== "CUSTOM" || customNotifyValue >= 1);

  const handleSave = async () => {
    const notifyBefore: NotifyBefore | null =
      notifyOption === "NONE"
        ? null
        : notifyOption === "CUSTOM"
          ? { value: customNotifyValue, unit: customNotifyUnit }
          : NOTIFY_PRESETS[notifyOption];
    const draft: ReminderDraft = {
      title: title.trim(),
      description,
      remindAt: new Date(`${date}T${time}:00`).toISOString(),
      recurrence: buildReminderRecurrence(repeat, date, customDates),
      notifyBefore,
      ...(taskPicker ? { taskId: taskId === "NONE" ? null : taskId } : {}),
    };
    await onSave(draft);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {value ? "Chỉnh Sửa Nhắc Hẹn" : "Tạo Nhắc Hẹn"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">
              Tiêu đề
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nhập tiêu đề nhắc hẹn..."
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">
              Mô tả
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Mô tả (tuỳ chọn)..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {taskPicker && (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">
                Gắn với công việc (tuỳ chọn)
              </label>
              <Select
                value={taskId}
                onValueChange={(val) => {
                  setTaskId(val || "NONE");
                  if (val && val !== "NONE" && !title.trim()) {
                    const t = tasks.find((x) => x.id === val);
                    if (t) setTitle(t.title);
                  }
                }}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue>
                    {taskId === "NONE"
                      ? "Không gắn công việc"
                      : (() => {
                          const t = tasks.find((x) => x.id === taskId);
                          return t
                            ? `${t.code} — ${t.title}`
                            : "Không gắn công việc";
                        })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Không gắn công việc</SelectItem>
                  {tasks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.code} — {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-start gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium leading-none block">
                  Ngày nhắc
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-5 p-[2px] px-1 text-[10px] border rounded-sm"
                  onClick={() => setDate(todayLocalYMD())}
                >
                  Chọn hôm nay
                </Button>
              </div>
              <DatePicker
                date={date}
                setDate={(d) => setDate(d || todayLocalYMD())}
                className="w-full h-10"
              />
            </div>
            <div className="space-y-2 w-[150px]">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium leading-none block">
                  Giờ nhắc
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-5 p-[2px] px-1 text-[10px] border rounded-sm"
                  onClick={() => setTime(nowHm())}
                >
                  Chọn bây giờ
                </Button>
              </div>
              <Input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">
              Kiểu lặp lại
            </label>
            <Select
              value={repeat}
              onValueChange={(val) =>
                setRepeat((val || "NONE") as ReminderRepeatOption)
              }
            >
              <SelectTrigger className="w-full h-10">
                <SelectValue>{REMINDER_REPEAT_LABELS[repeat]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.keys(REMINDER_REPEAT_LABELS) as ReminderRepeatOption[]
                ).map((opt) => (
                  <SelectItem key={opt} value={opt}>
                    {REMINDER_REPEAT_LABELS[opt]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {repeat === "CUSTOM" && (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">
                Các ngày lặp lại
              </label>
              <div className="border rounded-md flex justify-center">
                <Calendar
                  mode="multiple"
                  selected={customDates.map(fromYMD)}
                  onSelect={(sel) =>
                    setCustomDates((sel ?? []).map(toYMD).sort())
                  }
                  locale={vi}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">
              Thông báo trước
            </label>
            <Select
              value={notifyOption}
              onValueChange={(val) =>
                setNotifyOption((val || "NONE") as NotifyOptionKey)
              }
            >
              <SelectTrigger className="w-full h-10">
                <SelectValue>{NOTIFY_LABELS[notifyOption]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(NOTIFY_LABELS) as NotifyOptionKey[]).map(
                  (opt) => (
                    <SelectItem key={opt} value={opt}>
                      {NOTIFY_LABELS[opt]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>

          {notifyOption === "CUSTOM" && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Trước</span>
              <Input
                type="number"
                min={1}
                value={customNotifyValue}
                onChange={(e) =>
                  setCustomNotifyValue(
                    Math.max(1, parseInt(e.target.value || "1", 10)),
                  )
                }
                className="w-20 h-10"
              />
              <Select
                value={customNotifyUnit}
                onValueChange={(val) =>
                  setCustomNotifyUnit((val || "DAY") as NotifyBeforeUnit)
                }
              >
                <SelectTrigger className="w-28 h-10">
                  <SelectValue>{UNIT_LABELS[customNotifyUnit]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(UNIT_LABELS) as NotifyBeforeUnit[]).map((u) => (
                    <SelectItem key={u} value={u}>
                      {UNIT_LABELS[u]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="button" disabled={!isValid} onClick={handleSave}>
            Lưu nhắc hẹn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
