export type RecurrenceType =
  | "CUSTOM_DATES" // lặp vào danh sách ngày cụ thể
  | "DAILY" // hàng ngày
  | "WEEKLY_SAME_DAY" // hàng tuần, đúng thứ của ngày mốc
  | "MONTHLY_SAME_DAY" // hàng tháng, đúng mùng của ngày mốc
  | "WEEKLY_DAYS" // hàng tuần vào các thứ đã chọn
  | "MONTHLY_DAYS"; // hàng tháng vào các thứ đã chọn, ở tuần cùng vị trí với ngày mốc

export interface Recurrence {
  type: RecurrenceType;
  anchorDate: string; // 'YYYY-MM-DD' — ngày mốc; lặp chỉ tính từ ngày này trở đi
  dates?: string[]; // CUSTOM_DATES
  weekdays?: number[]; // WEEKLY_DAYS / MONTHLY_DAYS — JS getDay(): 0=CN, 1=T2..6=T7
}

// Chỉ so sánh chuỗi YYYY-MM-DD local — tránh lệch timezone khi parse ISO
export function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fromYMD(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Tuần-trong-tháng theo vị trí ngày: 1-7 → tuần 1, 8-14 → tuần 2, ...
function nthWeekOfMonth(ymd: string): number {
  return Math.floor((fromYMD(ymd).getDate() - 1) / 7) + 1;
}

export function occursOn(rec: Recurrence, ymd: string): boolean {
  if (rec.type === "CUSTOM_DATES") return (rec.dates ?? []).includes(ymd);
  if (ymd < rec.anchorDate) return false;
  const day = fromYMD(ymd);
  const anchor = fromYMD(rec.anchorDate);
  switch (rec.type) {
    case "DAILY":
      return true;
    case "WEEKLY_SAME_DAY":
      return day.getDay() === anchor.getDay();
    case "MONTHLY_SAME_DAY":
      return day.getDate() === anchor.getDate();
    case "WEEKLY_DAYS":
      return (rec.weekdays ?? []).includes(day.getDay());
    case "MONTHLY_DAYS":
      return (
        (rec.weekdays ?? []).includes(day.getDay()) &&
        nthWeekOfMonth(ymd) === nthWeekOfMonth(rec.anchorDate)
      );
    default:
      return false;
  }
}

export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
  0: "Chủ nhật",
};
export const WEEKDAY_ORDER: number[] = [1, 2, 3, 4, 5, 6, 0];

function weekdayList(weekdays: number[] = []): string {
  return WEEKDAY_ORDER.filter((w) => weekdays.includes(w))
    .map((w) => WEEKDAY_LABELS[w])
    .join(", ");
}

export function describeRecurrence(rec: Recurrence): string {
  switch (rec.type) {
    case "CUSTOM_DATES":
      return `${rec.dates?.length ?? 0} ngày tùy chọn`;
    case "DAILY":
      return "Hàng ngày";
    case "WEEKLY_SAME_DAY":
      return `${WEEKDAY_LABELS[fromYMD(rec.anchorDate).getDay()]} hàng tuần`;
    case "MONTHLY_SAME_DAY":
      return `Ngày ${fromYMD(rec.anchorDate).getDate()} hàng tháng`;
    case "WEEKLY_DAYS":
      return `${weekdayList(rec.weekdays)} hàng tuần`;
    case "MONTHLY_DAYS":
      return `${weekdayList(rec.weekdays)} tuần ${nthWeekOfMonth(rec.anchorDate)} hàng tháng`;
    default:
      return "";
  }
}

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidRecurrence(r: any): r is Recurrence {
  if (!r || typeof r !== "object") return false;
  if (typeof r.anchorDate !== "string" || !YMD_RE.test(r.anchorDate))
    return false;
  switch (r.type) {
    case "CUSTOM_DATES":
      return (
        Array.isArray(r.dates) &&
        r.dates.length > 0 &&
        r.dates.every((d: any) => typeof d === "string" && YMD_RE.test(d))
      );
    case "DAILY":
    case "WEEKLY_SAME_DAY":
    case "MONTHLY_SAME_DAY":
      return true;
    case "WEEKLY_DAYS":
    case "MONTHLY_DAYS":
      return (
        Array.isArray(r.weekdays) &&
        r.weekdays.length > 0 &&
        r.weekdays.every((w: any) => Number.isInteger(w) && w >= 0 && w <= 6)
      );
    default:
      return false;
  }
}
