# Quản lý thông báo — polish 3 luồng

Ngày: 2026-07-13

## Mục tiêu

Chuẩn hoá 3 loại thông báo (text tiếng Việt + deep-link đúng đích + định dạng giờ/ngày).

Nguyên tắc: **nội dung = câu tiếng Việt gọn (server) · dòng giờ/ngày = render client từ `createdAt`**
(nhãn "hôm qua/hôm nay/ngày mai" luôn đúng khi xem lại; không bake chuỗi ngày cứng).

## A. Formatter ngày giờ — `apps/web/lib/formatNotifyTime.ts` (mới)

`formatNotifyTime(createdAt: string | Date, now?: Date): string`
→ `"vào lúc {HH:mm} {ngày}"`

`{ngày}`:
- `hôm qua` / `hôm nay` / `ngày mai` — so theo ngày lịch địa phương với `now`
- ngược lại: `ngày {dd} thg {MM}, {yyyy}`

Thay `new Date(n.createdAt).toLocaleString()` tại `ClientLayout.tsx:287`. Áp dụng cho **mọi** thông báo.
Kèm 1 self-check bằng `assert` (`demo()` / `__main__` tương đương cho TS: hàm test nhỏ chạy được).

## B. Case 1 — giao việc (tạo + sửa)

`tasks.service.ts`:
- `create()` (~L62): title `Công việc mới`, content `{owner.fullName} đã giao công việc mới: "{task.title}"`. targetUrl giữ `/tasks/{id}`.
- `update()` (~L202): **mới** — so `existing.assignees` (cũ) với `assigneeIds` (mới), chỉ báo cho user **mới thêm** (≠ người sửa). Cùng content, actor = người sửa (fetch `fullName` của `userId`).

## C. Case 2 — mention trong bình luận → cuộn tới bình luận

- `tasks.service.ts` `createComment()` (~L297): content `{user.fullName} đã đề cập bạn trong bình luận`, targetUrl `/tasks/{taskId}?comment={comment.id}`.
- `apps/web/app/tasks/[id]/page.tsx`: thêm `id="comment-{id}"` vào row bình luận; `useSearchParams` + effect cuộn tới `#comment-{id}` khi có `?comment=` (sau khi comments load).

## D. Case 3 — mention trong chat → đúng tin nhắn

- `chat.service.ts` `saveMessage()` (~L296): content `{user.fullName} đã đề cập bạn trong luồng {thread.title}`, targetUrl `/chat?thread={threadId}&msg={message.id}` (trang chat đã tiêu thụ sẵn deep-link này).

## Ngoài phạm vi

- Thông báo "owner được comment" (`createComment` L310).
- Text DEADLINE_WARNING / REMINDER.
- Các chỗ `toLocaleString()` khác (bình luận, chi tiết task).
- Sửa/đổi assignee bị xoá (chỉ báo thêm, không báo gỡ).

## Verify

- Formatter self-check pass.
- `npm run build` (api + web) pass types.
- Thủ công: tạo/sửa task gán người khác → nhận thông báo VN + click về task; @mention bình luận → click cuộn tới bình luận; @mention chat → click mở đúng tin nhắn.
