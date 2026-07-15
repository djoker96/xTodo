"use client";

import { useState, useEffect } from "react";
import {
  Recurrence,
  RecurrenceType,
  describeRecurrence,
  toYMD,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import { DatePicker } from "@/components/date-picker/date-picker";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { todayLocalYMD } from "@/lib/utils";
import { vi } from "date-fns/locale";

const TYPE_LABELS: Record<RecurrenceType, string> = {
  CUSTOM_DATES: "Chọn các ngày cụ thể",
  DAILY: "Lặp lại hàng ngày",
  WEEKLY_SAME_DAY: "Lặp lại vào ngày này hàng tuần",
  MONTHLY_SAME_DAY: "Lặp lại vào ngày này hàng tháng",
  WEEKLY_DAYS: "Lặp lại vào thứ ... hàng tuần",
  MONTHLY_DAYS: "Lặp lại vào thứ ... hàng tháng",
};

const fromYMD = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export default function RecurrenceDialog({
  open,
  onOpenChange,
  value,
  dueDate,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Recurrence | null;
  dueDate?: string | null;
  onSave: (rec: Recurrence, dueDate: string | null) => void;
}) {
  const [type, setType] = useState<RecurrenceType>("DAILY");
  const [anchorDate, setAnchorDate] = useState(todayLocalYMD());
  const [dates, setDates] = useState<string[]>([]);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [hasDueDate, setHasDueDate] = useState(false);
  const [expectedEndDate, setExpectedEndDate] = useState("");

  // Mỗi lần mở dialog: nạp lại giá trị hiện có (sửa) hoặc reset về mặc định (tạo mới)
  useEffect(() => {
    if (open) {
      setType(value?.type ?? "DAILY");
      setAnchorDate(value?.anchorDate ?? todayLocalYMD());
      setDates(value?.dates ?? []);
      setWeekdays(value?.weekdays ?? []);
      setHasDueDate(!!dueDate);
      setExpectedEndDate(dueDate ?? "");
    }
  }, [dueDate, open, value]);

  const needsWeekdays = type === "WEEKLY_DAYS" || type === "MONTHLY_DAYS";
  const isValid =
    type === "CUSTOM_DATES"
      ? dates.length > 0
      : needsWeekdays
        ? weekdays.length > 0 && !!anchorDate
        : !!anchorDate;

  const current: Recurrence = {
    type,
    anchorDate,
    ...(type === "CUSTOM_DATES" ? { dates } : {}),
    ...(needsWeekdays ? { weekdays } : {}),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Đặt tần suất</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none block">
              Kiểu lặp lại
            </label>
            <Select
              value={type}
              onValueChange={(val) =>
                setType((val || "DAILY") as RecurrenceType)
              }
            >
              <SelectTrigger className="w-full h-10">
                <SelectValue>{TYPE_LABELS[type]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(TYPE_LABELS) as RecurrenceType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {type === "CUSTOM_DATES" ? (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">
                Các ngày lặp lại
              </label>
              <div className="border rounded-md flex justify-center">
                <Calendar
                  mode="multiple"
                  selected={dates.map(fromYMD)}
                  onSelect={(sel) => setDates((sel ?? []).map(toYMD).sort())}
                  locale={vi}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">
                Ngày mốc
              </label>
              <DatePicker
                date={anchorDate}
                setDate={(d) => setAnchorDate(d || todayLocalYMD())}
                className="w-full h-10"
              />
              <p className="text-xs text-muted-foreground">
                Lặp lại tính từ ngày này trở đi.
              </p>
            </div>
          )}

          {needsWeekdays && (
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none block">
                Chọn thứ
              </label>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-10 justify-start font-normal bg-background"
                    />
                  }
                >
                  <span
                    className={
                      weekdays.length === 0
                        ? "text-muted-foreground"
                        : "text-foreground"
                    }
                  >
                    {weekdays.length === 0
                      ? "Chọn thứ trong tuần"
                      : WEEKDAY_ORDER.filter((w) => weekdays.includes(w))
                          .map((w) => WEEKDAY_LABELS[w])
                          .join(", ")}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[300px]">
                  {WEEKDAY_ORDER.map((w) => (
                    <DropdownMenuCheckboxItem
                      key={w}
                      checked={weekdays.includes(w)}
                      onCheckedChange={(checked) => {
                        setWeekdays(
                          checked
                            ? [...weekdays, w]
                            : weekdays.filter((x) => x !== w),
                        );
                      }}
                    >
                      {WEEKDAY_LABELS[w]}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          <div className="space-y-2 border-t pt-4">
            <div className="flex items-center gap-3">
              <Switch
                id="recurrence-due-date-switch"
                checked={hasDueDate}
                onCheckedChange={setHasDueDate}
              />
              <label
                htmlFor="recurrence-due-date-switch"
                className="text-sm font-medium cursor-pointer"
              >
                Có ngày dự kiến kết thúc
              </label>
            </div>
            {hasDueDate && (
              <DatePicker
                date={expectedEndDate}
                setDate={setExpectedEndDate}
                className="w-full h-10"
              />
            )}
          </div>

          {isValid && (
            <p className="text-sm text-muted-foreground">
              ↻ {describeRecurrence(current)}
            </p>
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
          <Button
            type="button"
            disabled={!isValid || (hasDueDate && !expectedEndDate)}
            onClick={() => {
              onSave(current, hasDueDate ? expectedEndDate : null);
              onOpenChange(false);
            }}
          >
            Lưu tần suất
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
