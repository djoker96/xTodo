import { Recurrence, occursOn, toYMD, describeRecurrence } from "./recurrence";

export type NotifyBeforeUnit = "MINUTE" | "HOUR" | "DAY" | "WEEK" | "MONTH";

export interface NotifyBefore {
  value: number; // số lần
  unit: NotifyBeforeUnit;
}

export const NOTIFY_UNIT_LABELS: Record<NotifyBeforeUnit, string> = {
  MINUTE: "phút",
  HOUR: "giờ",
  DAY: "ngày",
  WEEK: "tuần",
  MONTH: "tháng",
};

export function isValidNotifyBefore(n: any): n is NotifyBefore {
  return (
    !!n &&
    typeof n === "object" &&
    Number.isInteger(n.value) &&
    n.value >= 1 &&
    (n.unit === "MINUTE" ||
      n.unit === "HOUR" ||
      n.unit === "DAY" ||
      n.unit === "WEEK" ||
      n.unit === "MONTH")
  );
}

export function describeNotifyBefore(n: NotifyBefore): string {
  return `Trước ${n.value} ${NOTIFY_UNIT_LABELS[n.unit]}`;
}

function fromYMD(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// 'HH:mm' → số phút từ nửa đêm
function hmToMin(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

// Cộng khoảng "thông báo trước" vào một ngày YYYY-MM-DD (lịch local).
export function addToYmd(
  ymd: string,
  value: number,
  unit: NotifyBeforeUnit,
): string {
  const d = fromYMD(ymd);
  if (unit === "DAY") d.setDate(d.getDate() + value);
  else if (unit === "WEEK") d.setDate(d.getDate() + value * 7);
  // ponytail: JS setMonth tràn tháng (31/1 +1 tháng = 3/3) — cùng giới hạn chấp nhận như recurrence hàng tháng
  else d.setMonth(d.getMonth() + value);
  return toYMD(d);
}

// Nhắc hẹn có rơi vào ngày ymd không (không xét giờ)
export function reminderOccursOn(
  remindAtYmd: string,
  recurrence: Recurrence | null,
  ymd: string,
): boolean {
  return recurrence ? occursOn(recurrence, ymd) : remindAtYmd === ymd;
}

export interface ReminderFireInput {
  remindAtYmd: string; // ngày mốc YYYY-MM-DD (giờ VN)
  remindAtHm: string; // giờ nhắc trong ngày 'HH:mm' (giờ VN)
  recurrence: Recurrence | null;
  notifyBefore: NotifyBefore | null;
  todayYmd: string;
  nowHm: string;
  lastFiredYmd: string | null;
  lastPreFiredYmd: string | null;
}

// Quyết định bắn thông báo — pure để unit-test không cần DB/clock
export function checkReminderFire(i: ReminderFireInput): {
  fireMain: boolean;
  firePre: boolean;
} {
  const timeReached = i.nowHm >= i.remindAtHm;
  const fireMain =
    timeReached &&
    i.lastFiredYmd !== i.todayYmd &&
    reminderOccursOn(i.remindAtYmd, i.recurrence, i.todayYmd);
  let firePre = false;
  if (i.notifyBefore && i.lastPreFiredYmd !== i.todayYmd) {
    const { value, unit } = i.notifyBefore;
    if (unit === "MINUTE" || unit === "HOUR") {
      // Offset cố định (phút): pre bắn tại (giờ hẹn − offset), có thể lùi sang ngày trước.
      const offsetMin = unit === "MINUTE" ? value : value * 60;
      const remindMin = hmToMin(i.remindAtHm);
      const daysBefore = Math.max(0, Math.ceil((offsetMin - remindMin) / 1440));
      const preMin = daysBefore * 1440 + remindMin - offsetMin; // ∈ [0,1439]
      const occurDay = addToYmd(i.todayYmd, daysBefore, "DAY");
      firePre =
        hmToMin(i.nowHm) >= preMin &&
        reminderOccursOn(i.remindAtYmd, i.recurrence, occurDay);
    } else if (timeReached) {
      // Đơn vị lịch (ngày/tuần/tháng): pre bắn cùng giờ hẹn, N kỳ trước.
      const target = addToYmd(i.todayYmd, value, unit);
      firePre = reminderOccursOn(i.remindAtYmd, i.recurrence, target);
    }
  }
  return { fireMain, firePre };
}

// ===== Tuỳ chọn "Kiểu lặp lại" của Nhắc hẹn (map lên Recurrence dùng chung) =====

export type ReminderRepeatOption =
  "NONE" | "DAILY" | "WEEKDAYS" | "WEEKEND" | "WEEKLY" | "MONTHLY" | "CUSTOM";

export const REMINDER_REPEAT_LABELS: Record<ReminderRepeatOption, string> = {
  NONE: "Không",
  DAILY: "Hàng ngày",
  WEEKDAYS: "Ngày thường (T2–T6)",
  WEEKEND: "Cuối tuần (T7, CN)",
  WEEKLY: "Hàng tuần",
  MONTHLY: "Hàng tháng",
  CUSTOM: "Tuỳ chỉnh",
};

const WEEKDAYS_SET = [1, 2, 3, 4, 5];
const WEEKEND_SET = [6, 0];
const sameSet = (a: number[] = [], b: number[]) =>
  a.length === b.length && b.every((x) => a.includes(x));

export function buildReminderRecurrence(
  option: ReminderRepeatOption,
  anchorYmd: string,
  customDates: string[],
): Recurrence | null {
  switch (option) {
    case "NONE":
      return null;
    case "DAILY":
      return { type: "DAILY", anchorDate: anchorYmd };
    case "WEEKDAYS":
      return {
        type: "WEEKLY_DAYS",
        anchorDate: anchorYmd,
        weekdays: [...WEEKDAYS_SET],
      };
    case "WEEKEND":
      return {
        type: "WEEKLY_DAYS",
        anchorDate: anchorYmd,
        weekdays: [...WEEKEND_SET],
      };
    case "WEEKLY":
      return { type: "WEEKLY_SAME_DAY", anchorDate: anchorYmd };
    case "MONTHLY":
      return { type: "MONTHLY_SAME_DAY", anchorDate: anchorYmd };
    case "CUSTOM":
      return {
        type: "CUSTOM_DATES",
        anchorDate: anchorYmd,
        dates: [...customDates],
      };
  }
  return null; // không tới được — chiều lòng noImplicitReturns
}

export function reminderRepeatOptionOf(
  rec: Recurrence | null,
): ReminderRepeatOption {
  if (!rec) return "NONE";
  switch (rec.type) {
    case "DAILY":
      return "DAILY";
    case "WEEKLY_SAME_DAY":
      return "WEEKLY";
    case "MONTHLY_SAME_DAY":
      return "MONTHLY";
    case "CUSTOM_DATES":
      return "CUSTOM";
    case "WEEKLY_DAYS":
      if (sameSet(rec.weekdays, WEEKDAYS_SET)) return "WEEKDAYS";
      if (sameSet(rec.weekdays, WEEKEND_SET)) return "WEEKEND";
      return "CUSTOM"; // không tạo được từ UI nhắc hẹn — fallback an toàn
    default:
      return "CUSTOM";
  }
}

export function describeReminderRepeat(rec: Recurrence | null): string {
  const opt = reminderRepeatOptionOf(rec);
  if (opt === "NONE") return "Không";
  if (opt === "WEEKDAYS" || opt === "WEEKEND")
    return REMINDER_REPEAT_LABELS[opt];
  return describeRecurrence(rec as Recurrence);
}
