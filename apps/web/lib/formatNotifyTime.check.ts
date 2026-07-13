// Self-check: npx tsx apps/web/lib/formatNotifyTime.check.ts
import assert from "node:assert";
import { formatNotifyTime } from "./formatNotifyTime";

const now = new Date(2026, 6, 13, 10, 0); // 2026-07-13 10:00 local

assert.strictEqual(
  formatNotifyTime(new Date(2026, 6, 13, 4, 20), now),
  "vào lúc 04:20 hôm nay",
);
assert.strictEqual(
  formatNotifyTime(new Date(2026, 6, 12, 23, 5), now),
  "vào lúc 23:05 hôm qua",
);
assert.strictEqual(
  formatNotifyTime(new Date(2026, 6, 14, 9, 0), now),
  "vào lúc 09:00 ngày mai",
);
assert.strictEqual(
  formatNotifyTime(new Date(2026, 6, 1, 15, 30), now),
  "vào lúc 15:30 ngày 01 thg 07, 2026",
);
assert.strictEqual(
  formatNotifyTime(new Date(2025, 11, 9, 8, 7), now),
  "vào lúc 08:07 ngày 09 thg 12, 2025",
);

console.log("formatNotifyTime OK");
