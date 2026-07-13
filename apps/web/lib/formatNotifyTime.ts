// Dòng giờ/ngày cho thông báo: "vào lúc {HH:mm} {ngày}"
// {ngày} = hôm qua / hôm nay / ngày mai (theo ngày lịch địa phương so với now),
// ngược lại "ngày {dd} thg {MM}, {yyyy}". Render từ createdAt nên nhãn tương đối luôn đúng khi xem lại.
export function formatNotifyTime(
  createdAt: string | Date,
  now: Date = new Date(),
): string {
  const d = new Date(createdAt);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  const startOfDay = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(d) - startOfDay(now)) / 86_400_000);

  let day: string;
  if (dayDiff === -1) day = "hôm qua";
  else if (dayDiff === 0) day = "hôm nay";
  else if (dayDiff === 1) day = "ngày mai";
  else {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    day = `ngày ${dd} thg ${mm}, ${d.getFullYear()}`;
  }
  return `vào lúc ${time} ${day}`;
}
