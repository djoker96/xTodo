# PRD — 9Chum Manager

**Tên sản phẩm:** 9Chum Manager  
**Loại sản phẩm:** Internal Work Management CRM  
**Phiên bản tài liệu:** v1.0  
**Phạm vi:** Phase 1 — Core Internal Work & Chat Management System  
**Mục tiêu sử dụng:** Giao cho team dự án gồm Product, UI/UX, Frontend, Backend, QA và PM triển khai.

---

## 1. Tổng quan sản phẩm

9Chum Manager là hệ thống quản lý công việc và trao đổi nội bộ dành cho công ty 9Chum. Hệ thống cho phép nhân sự đăng nhập bằng tài khoản email nội bộ, quản lý task, bình luận trong task, trao đổi qua Chat Workspace theo thread, gắn task vào thread, nhận notification trong app và quản lý thông tin nhân viên.

Hệ thống có 3 nhóm quyền chính:

1. **Admin**
2. **Manager**
3. **Normal User**

Phase 1 tập trung vào các module chính:

1. Authentication & User Management
2. Dashboard
3. Task Management
4. Task Comment & Activity Log
5. Chat Workspace
6. Thread-based Realtime Chat
7. File Attachment
8. Search Chat
9. Pin Thread/Message
10. Delete Task/Thread/Message theo soft delete
11. Notification trong app
12. Employee Directory
13. Permission Matrix

---

## 2. Mục tiêu sản phẩm

### 2.1. Mục tiêu chính

9Chum Manager cần giải quyết các nhu cầu sau:

- Quản lý nhân sự nội bộ bằng tài khoản email domain công ty.
- Quản lý task rõ ràng theo owner, assignees, status, priority và due date.
- Theo dõi deadline, cảnh báo task sắp đến hạn/quá hạn.
- Bình luận trực tiếp trong task để tránh thất lạc thông tin.
- Ghi nhận activity log trong task để truy vết ai đã thay đổi gì.
- Tạo không gian chat nội bộ theo Chat Workspace.
- Chat theo thread, hỗ trợ realtime.
- Mention `@user` trong chat và comment task.
- Gắn task vào thread chat để liên kết trao đổi với công việc.
- Upload file trong chat với giới hạn rõ ràng.
- Search nội dung chat.
- Pin thread/message quan trọng.
- Xóa task/thread/message theo cơ chế soft delete, lưu trong Trash 30 ngày trước khi xóa vĩnh viễn.
- Có notification trong app để user không bỏ sót việc quan trọng.

---

## 3. Phạm vi Phase 1

### 3.1. Có trong Phase 1

| Module | Có trong Phase 1 |
|---|---|
| Login bằng email domain | Có |
| Admin tạo user | Có |
| Role Admin/Manager/Normal User | Có |
| User đổi mật khẩu | Có |
| Dashboard | Có |
| Employee Directory / Nhân viên | Có |
| Task Management | Có |
| Owner + Assignees | Có |
| Priority Low/Medium/High | Có |
| Deadline warning | Có |
| Comment trong task | Có |
| Activity log trong task | Có |
| Soft delete task 30 ngày | Có |
| Chat Workspace | Có |
| Thread chat | Có |
| Realtime chat | Có |
| Mention `@user` | Có |
| Gắn task vào thread | Có |
| File attachment trong chat | Có |
| Upload tối đa 50MB/file | Có |
| Preview ảnh JPG/PNG | Có |
| Search chat | Có |
| Pin thread/message | Có |
| Delete thread/message | Có |
| Notification trong app | Có |
| Permission matrix | Có |

### 3.2. Chưa làm trong Phase 1

Các phần sau chưa nằm trong Phase 1:

- Department/Team cho nhân viên.
- Task Visibility Private/Team/Public.
- Recurring Task.
- Task Template.
- Global Search toàn hệ thống.
- Notification Settings nâng cao.
- Notification Digest.
- Export/Import dữ liệu.
- Admin Audit Log toàn hệ thống.
- Mobile app native.
- Preview PDF.
- Preview DOCX/XLSX/PPTX.
- Reactions emoji cho message.
- Typing indicator.
- Read receipt/seen message.
- Online/offline status.

---

## 4. Thuật ngữ hệ thống

| Thuật ngữ | Định nghĩa |
|---|---|
| User | Người dùng hệ thống |
| Admin | Người có quyền cao nhất, quản lý user, task, chat, settings |
| Manager | Người có quyền quản lý ở mức trung gian |
| Normal User | Người dùng thông thường |
| Task | Công việc cần xử lý |
| Owner | Người chịu trách nhiệm chính của task |
| Assignees | Những người cùng tham gia xử lý task |
| Chat Workspace | Không gian chat, giống Google Chat Space |
| Thread | Chủ đề trao đổi nằm trong Chat Workspace |
| Message | Tin nhắn nằm trong thread |
| Mention | Nhắc người dùng bằng `@user` |
| Notification | Thông báo trong app |
| Soft Delete | Xóa mềm, dữ liệu được chuyển vào Trash và xóa vĩnh viễn sau 30 ngày |
| Trash | Khu vực lưu dữ liệu đã bị xóa mềm |

---

## 5. User Roles

### 5.1. Admin

Admin có quyền cao nhất trong hệ thống.

Admin có thể:

- Thiết lập domain email nội bộ.
- Tạo user.
- Sửa thông tin user.
- Khóa user.
- Reset mật khẩu user.
- Đổi role user.
- Xem toàn bộ task.
- Quản lý toàn bộ task.
- Xóa task.
- Khôi phục task trong Trash.
- Xóa vĩnh viễn task.
- Tạo Chat Workspace.
- Quản lý toàn bộ Chat Workspace.
- Quản lý toàn bộ thread/message.
- Xóa thread/message.
- Pin/unpin thread/message.
- Xem danh sách nhân viên.
- Quản lý notification của chính mình.

### 5.2. Manager

Manager có quyền quản lý ở mức trung gian.

Manager có thể:

- Tạo task.
- Sửa task do mình tạo.
- Sửa task mình là Owner.
- Giao task cho nhiều người.
- Set Owner/Assignees cho task mình tạo.
- Comment trong task mình có quyền xem.
- Xóa task do mình tạo.
- Khôi phục task do mình tạo trong Trash.
- Tạo Chat Workspace.
- Sửa/xóa Chat Workspace mình tạo hoặc quản lý.
- Thêm/xóa user trong Chat Workspace mình tạo hoặc quản lý.
- Tạo thread trong Chat Workspace mình tham gia.
- Quản lý thread trong Chat Workspace mình quản lý.
- Xóa message trong Chat Workspace mình quản lý.
- Upload file trong thread mình tham gia.
- Search chat trong phạm vi mình có quyền xem.
- Xem danh sách nhân viên.
- Đổi mật khẩu bản thân.

### 5.3. Normal User

Normal User là người dùng thông thường.

Normal User có thể:

- Đăng nhập hệ thống.
- Đổi mật khẩu bản thân.
- Xem danh sách nhân viên.
- Tạo task.
- Sửa task do mình tạo.
- Sửa task mình là Owner trong phạm vi cho phép.
- Comment task mình có quyền xem.
- Mention user trong comment task.
- Xóa task do mình tạo.
- Khôi phục task do mình tạo trong Trash.
- Tham gia Chat Workspace được thêm vào.
- Tạo thread trong Chat Workspace mình là member.
- Gửi message realtime.
- Mention `@user` trong chat.
- Upload file trong thread mình tham gia.
- Search chat trong phạm vi được xem.
- Pin thread/message nếu là Thread Owner.
- Xóa thread do mình tạo.
- Xóa message của mình.
- Nhận notification trong app.

---

## 6. Authentication & Account Management

### 6.1. Login bằng email domain

Hệ thống chỉ cho phép login bằng tài khoản được Admin tạo trước.

Ví dụ domain công ty:

```text
9chum.vn
```

Các email hợp lệ:

```text
dat@9chum.vn
tung@9chum.vn
admin@9chum.vn
```

Email không hợp lệ:

```text
abc@gmail.com
test@yahoo.com
user@company khác
```

### 6.2. Quy tắc tài khoản

- User không được tự đăng ký.
- Chỉ Admin được tạo tài khoản.
- Email user phải thuộc domain đã settings.
- User không được tự đổi email.
- User không được tự xóa tài khoản.
- User được đổi mật khẩu.
- Khi Admin tạo user mới, user có thể được yêu cầu đổi mật khẩu ở lần đăng nhập đầu tiên.

### 6.3. Thông tin user

Khi Admin tạo user, cần nhập:

| Field | Bắt buộc | Ghi chú |
|---|---:|---|
| Họ tên | Có | Tên hiển thị trong hệ thống |
| Vị trí | Có | Ví dụ: Manager, Nhân sự vận hành |
| Năm sinh | Có | Dùng để tính tuổi |
| Email domain | Có | Bắt buộc thuộc domain công ty |
| Mật khẩu | Có | Mật khẩu ban đầu |
| Role | Có | Admin/Manager/Normal User |
| Status | Có | Active/Inactive |

### 6.4. Tính tuổi

Tuổi được tính dựa trên năm hiện tại và năm sinh.

```text
Tuổi = Năm hiện tại - Năm sinh
```

Ví dụ năm hiện tại là 2026:

```text
Năm sinh: 2002
Tuổi: 24
```

---

## 7. Main Navigation

Main Navigation gồm:

| Menu | Mô tả |
|---|---|
| Logo | Logo 9Chum Manager |
| Dashboard | Tổng quan hệ thống |
| Công việc | Task Management |
| Chat | Chat Workspace và Thread |
| Nhân viên | Employee Directory |
| Notification Icon | Góc phải trên navigation |
| User Menu | Profile, đổi mật khẩu, logout |
| Settings | Chỉ Admin thấy |

### 7.1. Notification Icon

Notification icon đặt ở góc phải trên main navigation.

Yêu cầu:

- Có badge số lượng notification chưa đọc.
- Click mở dropdown notification.
- Có trạng thái read/unread.
- Click notification mở đúng task/thread/message liên quan.
- Có nút “Mark all as read”.

---

## 8. Dashboard

### 8.1. Mục tiêu Dashboard

Dashboard giúp user nhìn nhanh tình hình công việc.

### 8.2. Dashboard theo quyền

#### Admin thấy:

- Tổng số task toàn hệ thống.
- Task theo trạng thái.
- Task theo priority.
- Task quá hạn.
- Task hôm nay đến hạn.
- Task còn 1 ngày đến hạn.
- Task mới cập nhật gần đây.
- Task bị xóa gần đây.

#### Manager thấy:

- Task mình tạo.
- Task mình là Owner.
- Task mình là Assignee.
- Task mình có quyền quản lý.
- Task quá hạn liên quan đến mình.
- Task hôm nay đến hạn liên quan đến mình.
- Task còn 1 ngày đến hạn liên quan đến mình.

#### Normal User thấy:

- Task mình tạo.
- Task mình là Owner.
- Task mình là Assignee.
- Task quá hạn của mình.
- Task hôm nay đến hạn của mình.
- Task còn 1 ngày đến hạn của mình.

### 8.3. Dashboard cards

Các card cần có:

| Card | Nội dung |
|---|---|
| Tổng task | Tổng số task user có quyền xem |
| Đang mở | Số task trạng thái Đang mở |
| Đang thực hiện | Số task trạng thái Đang thực hiện |
| Hoàn thành | Số task trạng thái Hoàn thành |
| Quá hạn | Số task đã quá due date |
| Hôm nay đến hạn | Số task due date là hôm nay |
| Còn 1 ngày | Số task due date là ngày mai |

### 8.4. Dashboard lists

Nên có các list nhanh:

- Task quá hạn.
- Task hôm nay đến hạn.
- Task còn 1 ngày đến hạn.
- Task vừa cập nhật.
- Notification mới nhất.

---

## 9. Task Management

### 9.1. Mục tiêu module Công việc

Module Công việc dùng để tạo, phân công, theo dõi, cập nhật và truy vết công việc.

### 9.2. Task Properties

| Field | Loại dữ liệu | Bắt buộc | Ghi chú |
|---|---|---:|---|
| ID Task | String | Có | Tự sinh |
| Title | String | Có | Tiêu đề task |
| Description | Rich text | Không | Mô tả task |
| Status | Enum | Có | Trạng thái task |
| Priority | Enum | Có | Low/Medium/High |
| Start date | Date | Không | Ngày bắt đầu |
| Due date | Date | Không | Ngày dự kiến hoàn thành |
| Created by | User ID | Có | Người tạo task |
| Owner | User ID | Có | Người chịu trách nhiệm chính |
| Assignees | User ID[] | Không | Người cùng xử lý |
| Linked threads | Thread ID[] | Không | Thread chat liên quan |
| Deleted at | Datetime | Không | Dùng cho soft delete |
| Created at | Datetime | Có | Tự sinh |
| Updated at | Datetime | Có | Tự cập nhật |

### 9.3. Task Code

Task cần có mã dễ đọc.

Format đề xuất:

```text
TASK-YYYY-0001
```

Ví dụ:

```text
TASK-2026-0001
TASK-2026-0002
TASK-2026-0003
```

### 9.4. Task Status

| Status | Màu | Ý nghĩa |
|---|---|---|
| Đang mở | Xám | Task mới tạo, chưa bắt đầu |
| Đang thực hiện | Xanh da trời | Task đang triển khai |
| Tạm hoãn | Cam | Task tạm dừng |
| Hoàn thành | Xanh lá | Task đã hoàn thành |
| Hủy | Đỏ | Task không tiếp tục làm |
| Đóng | Đen | Task đã chốt/kết thúc |

### 9.5. Priority

| Priority | Màu gợi ý | Ý nghĩa |
|---|---|---|
| Low | Xám | Không gấp |
| Medium | Cam hoặc xanh dương | Mức ưu tiên trung bình |
| High | Đỏ | Cần ưu tiên xử lý |

### 9.6. Owner và Assignees

Mỗi task bắt buộc có 1 Owner.

- **Owner:** người chịu trách nhiệm chính.
- **Assignees:** những người cùng tham gia xử lý.

Quy tắc:

- Một task chỉ có 1 Owner.
- Một task có thể có nhiều Assignees.
- Owner có thể đồng thời nằm trong Assignees hoặc không, tùy UX.
- Người tạo task mặc định có thể là Owner.
- Khi task được tạo, nếu không chọn Owner, hệ thống tự set người tạo là Owner.

### 9.7. Deadline Warning

Hệ thống cần cảnh báo deadline theo due date.

| Điều kiện | Hiển thị |
|---|---|
| Due date là ngày mai | Còn 1 ngày |
| Due date là hôm nay | Hôm nay đến hạn |
| Due date nhỏ hơn hôm nay | Quá hạn X ngày |
| Task đã Hoàn thành/Đóng/Hủy | Không cần warning deadline chính |

Deadline warning hiển thị ở:

- List task.
- Task detail.
- Dashboard.
- Notification.

### 9.8. List Công việc

Trang Công việc hiển thị dạng bảng.

Các cột cần có:

| Cột | Ghi chú |
|---|---|
| STT | Số thứ tự |
| ID Task | Ví dụ TASK-2026-0001 |
| Tiêu đề task | Click mở chi tiết |
| Status | Có màu |
| Priority | Có màu |
| Owner | Người chịu trách nhiệm chính |
| Assignees | Hiển thị avatar/tên |
| Start date | Ngày bắt đầu |
| Due date | Ngày dự kiến hoàn thành |
| Deadline warning | Còn 1 ngày/Hôm nay/Quá hạn |
| Updated at | Cập nhật gần nhất |
| Actions | Xem/Sửa/Xóa theo quyền |

### 9.9. Filter Task

Cần có filter:

- Theo status.
- Theo priority.
- Theo owner.
- Theo assignee.
- Theo người tạo.
- Theo due date.
- Theo task quá hạn.
- Theo task hôm nay đến hạn.
- Theo task còn 1 ngày.
- Theo task đã xóa trong Trash.

### 9.10. Sort Task

Cần có sort:

- Theo tên task.
- Theo ngày tạo.
- Theo ngày bắt đầu.
- Theo due date.
- Theo updated at.
- Theo priority.
- Theo status.

### 9.11. Task Detail

Trang chi tiết task gồm các block:

#### Block 1: Header

- ID Task.
- Title.
- Status.
- Priority.
- Deadline warning.
- Actions: Save, Delete, Restore nếu trong Trash.

#### Block 2: Thông tin chính

- Owner.
- Assignees.
- Created by.
- Start date.
- Due date.
- Created at.
- Updated at.

#### Block 3: Description

Rich text editor hỗ trợ:

- Bold.
- Italic.
- Underline.
- Màu chữ.
- Bullet list.
- Numbered list.
- Link.
- Emoji.

#### Block 4: Linked Threads

Hiển thị thread chat được gắn với task.

Mỗi linked thread hiển thị:

- Thread title.
- Chat Workspace name.
- Người tạo thread.
- Updated at.
- Link mở thread.

Actions:

- Gắn thread có sẵn.
- Tạo thread mới từ task.
- Gỡ thread khỏi task theo quyền.

#### Block 5: Comments

Task có phần bình luận riêng.

Comment hỗ trợ:

- Text.
- Rich text cơ bản.
- Mention `@user`.
- Emoji.
- Link.

Khi comment có mention, người được mention nhận notification.

#### Block 6: Activity Log

Activity Log đặt dưới cùng task.

Log các hành động:

- Tạo task.
- Sửa title.
- Sửa description.
- Đổi status.
- Đổi priority.
- Đổi owner.
- Thêm assignee.
- Xóa assignee.
- Đổi start date.
- Đổi due date.
- Gắn thread vào task.
- Gỡ thread khỏi task.
- Comment task.
- Xóa task.
- Khôi phục task.

Mỗi log gồm:

- Actor.
- Action.
- Old value nếu có.
- New value nếu có.
- Thời gian.

Ví dụ:

```text
08/07/2026 14:20 — Đạt đổi trạng thái từ “Đang mở” sang “Đang thực hiện”.
```

---

## 10. Soft Delete Task

### 10.1. Luồng xóa task

Khi user bấm xóa task:

1. Hiển thị confirm modal.
2. User xác nhận.
3. Task được set `deleted_at`.
4. Task biến mất khỏi list chính.
5. Task xuất hiện trong Trash.
6. Trong vòng 30 ngày, user có quyền có thể khôi phục.
7. Sau 30 ngày, task bị xóa vĩnh viễn.

### 10.2. Confirm modal

Nội dung modal:

```text
Bạn có chắc chắn muốn xóa task này không?
Task sẽ được chuyển vào Thùng rác và bị xóa vĩnh viễn sau 30 ngày.
```

Buttons:

- Hủy.
- Xóa task.

### 10.3. Trash

Trash cần có:

- Danh sách task đã xóa.
- Ngày xóa.
- Người xóa.
- Số ngày còn lại trước khi xóa vĩnh viễn.
- Action khôi phục.
- Action xóa vĩnh viễn, chỉ Admin.

---

## 11. Chat Workspace

### 11.1. Định nghĩa

Chat Workspace là không gian chat, giống Google Chat Space.

Chat Workspace không phải workspace quản lý task.

Task là module độc lập, nhưng có thể được gắn vào thread chat.

### 11.2. Chat Workspace Properties

| Field | Loại dữ liệu | Ghi chú |
|---|---|---|
| ID | UUID | Tự sinh |
| Name | String | Tên Chat Workspace |
| Description | Text | Mô tả |
| Members | User[] | Thành viên |
| Created by | User ID | Người tạo |
| Deleted at | Datetime | Nếu xóa mềm |
| Created at | Datetime | Ngày tạo |
| Updated at | Datetime | Ngày cập nhật |

### 11.3. Chat Workspace Layout

Trang Chat có bố cục:

- Sidebar trái: danh sách Chat Workspace.
- Cột giữa: danh sách thread trong Chat Workspace đang chọn.
- Cột phải: nội dung thread đang chọn.

---

## 12. Thread Chat

### 12.1. Thread Properties

| Field | Loại dữ liệu | Ghi chú |
|---|---|---|
| ID Thread | UUID | Tự sinh |
| Chat Workspace ID | UUID | Thuộc Chat Workspace nào |
| Title | String | Tên thread |
| Members | User[] | Thành viên thread |
| Linked tasks | Task[] | Task liên quan |
| Is pinned | Boolean | Có ghim thread không |
| Created by | User ID | Người tạo thread |
| Deleted at | Datetime | Nếu xóa mềm |
| Created at | Datetime | Ngày tạo |
| Updated at | Datetime | Cập nhật gần nhất |

### 12.2. Tạo thread

User có thể tạo thread trong Chat Workspace mà user là member.

Khi tạo thread cần nhập:

- Tên thread.
- Nội dung message đầu tiên, optional.
- Members, optional.
- Linked task, optional.

Nếu không chọn members, mặc định thread có thể gồm:

- Người tạo thread.
- Hoặc toàn bộ thành viên Chat Workspace, tùy UX cần chốt khi thiết kế.

Đề xuất Phase 1:

- Thread mặc định visible với toàn bộ member của Chat Workspace.
- Có thể thêm thread members riêng nếu muốn giới hạn trao đổi.

### 12.3. Gắn task vào thread

Trong thread có thể:

- Gắn task có sẵn.
- Tạo task mới từ thread.
- Xem danh sách task liên quan.
- Gỡ task khỏi thread theo quyền.

Điều kiện:

- User phải có quyền xem task.
- User phải có quyền xem thread.
- Khi task được gắn vào thread, tạo notification cho Owner và Assignees của task nếu họ có quyền xem thread.

---

## 13. Message Chat

### 13.1. Message Properties

| Field | Loại dữ liệu | Ghi chú |
|---|---|---|
| ID Message | UUID | Tự sinh |
| Thread ID | UUID | Thuộc thread nào |
| Sender ID | User ID | Người gửi |
| Content | Rich text | Nội dung |
| Mentions | User[] | User được mention |
| Attachments | File[] | File đính kèm |
| Is pinned | Boolean | Có ghim message không |
| Deleted at | Datetime | Nếu xóa mềm |
| Created at | Datetime | Ngày gửi |
| Updated at | Datetime | Ngày sửa |

### 13.2. Rich text message

Message hỗ trợ:

- Bold.
- Italic.
- Underline.
- Màu chữ.
- Bullet list.
- Numbered list.
- Link.
- Emoji.
- Mention `@user`.

### 13.3. Realtime Chat

Chat cần realtime trong Phase 1.

Yêu cầu:

- Message mới hiện ngay.
- Thread mới hiện ngay.
- Pin/unpin cập nhật realtime.
- Delete message/thread cập nhật realtime.
- File mới upload hiện ngay.
- Linked task cập nhật realtime.
- Có trạng thái sending/loading khi gửi message.
- Có thông báo lỗi nếu gửi thất bại.

### 13.4. Delete Message

Khi message bị xóa:

- Dùng soft delete.
- Message không biến mất hoàn toàn khỏi giao diện thread.
- Hiển thị placeholder:

```text
Tin nhắn này đã bị xóa.
```

Nếu message có file đính kèm:

- File bị ẩn theo message.
- Sau 30 ngày xóa vĩnh viễn cùng message.

### 13.5. Delete Thread

Khi xóa thread:

1. Hiển thị confirm modal.
2. Thread được soft delete.
3. Thread biến mất khỏi danh sách chính.
4. Thread vào Trash.
5. Sau 30 ngày xóa vĩnh viễn.
6. Admin có thể khôi phục trong 30 ngày.

Confirm modal:

```text
Bạn có chắc chắn muốn xóa thread này không?
Thread, tin nhắn và file đính kèm sẽ được chuyển vào Thùng rác và bị xóa vĩnh viễn sau 30 ngày.
```

---

## 14. File Attachment

### 14.1. File upload rules

| Hạng mục | Quy định |
|---|---|
| Dung lượng tối đa | 50MB/file |
| File cho phép | JPG, PNG, PDF, DOCX, XLSX, PPTX, ZIP |
| Preview | Chỉ preview ảnh JPG/PNG |
| PDF | Hiển thị file, tải xuống, chưa cần preview |
| DOCX/XLSX/PPTX/ZIP | Tải xuống |
| File không cho phép | EXE, BAT, JS, SH, APK và các file thực thi |

### 14.2. File validation

Hệ thống cần validate:

- Extension.
- MIME type.
- File size.
- File name.
- Quyền upload của user.

Rule:

```text
max_file_size = 50MB
allowed_extensions = jpg, jpeg, png, pdf, docx, xlsx, pptx, zip
preview_extensions = jpg, jpeg, png
```

### 14.3. File preview

Ảnh JPG/PNG có preview trực tiếp trong thread.

Preview cần có:

- Thumbnail.
- Click mở ảnh lớn.
- Download ảnh.

### 14.4. File delete

- User được xóa file mình upload.
- Admin được xóa mọi file.
- Manager được xóa file trong Chat Workspace mình quản lý.
- Nếu message bị xóa, file bị ẩn theo message.
- Nếu thread bị xóa, toàn bộ file trong thread bị ẩn.
- Sau 30 ngày, file bị xóa vĩnh viễn cùng message/thread.

---

## 15. Mention

### 15.1. Vị trí hỗ trợ mention

Mention `@user` có trong:

- Chat message.
- Task comment.

### 15.2. Logic mention

Khi user gõ `@`, hệ thống hiển thị danh sách user phù hợp.

Trong Chat:

- Chỉ gợi ý user thuộc Chat Workspace hoặc thread hiện tại.
- Mention user ngoài phạm vi thread cần có rule rõ. Phase 1 đề xuất chỉ mention user có quyền xem thread.

Trong Task Comment:

- Gợi ý user có quyền xem task.
- Nếu user được mention chưa có quyền xem task thì không nên cho mention.

### 15.3. Notification mention

Khi user được mention:

- Tạo notification trong app.
- Notification click mở đúng message/comment.
- Notification hiển thị người mention và nơi mention.

Ví dụ:

```text
Đạt đã nhắc đến bạn trong thread “Kế hoạch sale tháng 8”.
```

---

## 16. Search Chat

### 16.1. Search scope

Search chat chỉ tìm trong phạm vi user có quyền xem.

Có thể search:

- Tên Chat Workspace.
- Tên thread.
- Nội dung message.
- Người gửi.
- Tên file.
- Task được gắn trong thread.

### 16.2. Filter search

Search chat cần có filter:

- Theo Chat Workspace.
- Theo thread.
- Theo người gửi.
- Theo khoảng thời gian.
- Theo có file đính kèm.
- Theo pinned message.

### 16.3. Search result

Kết quả search cần hiển thị:

- Chat Workspace.
- Thread title.
- Trích đoạn message.
- Người gửi.
- Thời gian.
- File name nếu match file.
- Link mở đúng vị trí message/thread.

---

## 17. Pin Thread/Message

### 17.1. Pin Thread

Thread được pin sẽ hiển thị ở đầu danh sách thread trong Chat Workspace.

Yêu cầu:

- Có icon pin.
- Có action pin/unpin.
- Thread pinned sort trước thread thường.
- Trong nhóm pinned vẫn sort theo updated at hoặc thời gian pin.

### 17.2. Pin Message

Message được pin hiển thị trong khu vực pinned message của thread.

Yêu cầu:

- Có icon pin trên message.
- Có khu vực “Pinned messages”.
- Click pinned message scroll đến message gốc.

---

## 18. Notification In-App

### 18.1. Notification events

#### Task notification

Tạo notification khi:

- User được set làm Owner.
- User được thêm vào Assignees.
- Task sắp đến hạn còn 1 ngày.
- Task hôm nay đến hạn.
- Task quá hạn.
- Có người comment trong task user liên quan.
- Có người mention user trong task comment.
- Có người đổi trạng thái task user liên quan.
- Task bị xóa.
- Task được khôi phục.

#### Chat notification

Tạo notification khi:

- Có người mention user trong chat.
- User được thêm vào Chat Workspace.
- User được thêm vào thread.
- Có thread mới trong Chat Workspace user tham gia.
- Có người gắn task vào thread user tham gia.
- Có người pin message trong thread user tham gia.
- Có message mới trong thread user tham gia, tùy rule notification mặc định.

### 18.2. Notification Properties

| Field | Loại dữ liệu | Ghi chú |
|---|---|---|
| ID | UUID | Tự sinh |
| User ID | UUID | Người nhận |
| Type | Enum | Loại notification |
| Title | String | Tiêu đề |
| Content | String | Nội dung ngắn |
| Target type | Enum | task/thread/message/comment |
| Target ID | UUID | ID đích |
| Is read | Boolean | Đã đọc/chưa đọc |
| Created at | Datetime | Ngày tạo |

### 18.3. Notification UI

Notification dropdown gồm:

- Danh sách notification.
- Badge unread.
- Mark as read.
- Mark all as read.
- Click mở đúng target.

---

## 19. Employee Directory / Nhân viên

### 19.1. Mục tiêu

Trang Nhân viên giúp user xem thông tin cơ bản của nhân sự nội bộ.

### 19.2. Grid card nhân viên

Mỗi card gồm:

- Họ tên.
- Email.
- Vị trí.
- Năm sinh.
- Tuổi.
- Role.
- Status tài khoản.

### 19.3. Admin user management

Admin có thêm actions:

- Tạo user.
- Sửa user.
- Khóa user.
- Reset mật khẩu.
- Đổi role.
- Xóa/vô hiệu hóa user.

Normal User và Manager chỉ xem danh sách, không sửa user.

---

## 20. Permission Matrix

### 20.1. User / Nhân viên

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Xem danh sách nhân viên | Có | Có | Có |
| Tạo user | Có | Không | Không |
| Sửa thông tin user | Có | Không | Không |
| Xóa/khóa user | Có | Không | Không |
| Reset mật khẩu user | Có | Không | Không |
| Đổi role user | Có | Không | Không |
| Đổi mật khẩu bản thân | Có | Có | Có |
| Đổi email bản thân | Không | Không | Không |
| Xóa tài khoản bản thân | Không | Không | Không |

### 20.2. Task

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Xem task mình liên quan | Có | Có | Có |
| Xem toàn bộ task | Có | Không | Không |
| Tạo task | Có | Có | Có |
| Sửa task do mình tạo | Có | Có | Có |
| Sửa task mình là Owner | Có | Có | Có |
| Sửa task mình là Assignee | Có | Có | Giới hạn |
| Sửa task người khác | Có | Không, trừ khi có quyền liên quan | Không |
| Set Owner | Có | Có, với task mình tạo/quản lý | Có, với task mình tạo |
| Thêm/xóa Assignees | Có | Có, với task mình tạo/quản lý | Có, với task mình tạo |
| Đổi Status | Có | Có, nếu liên quan task | Có, nếu là Owner/Assignee/người tạo |
| Đổi Priority | Có | Có, nếu là Owner/người tạo | Có, nếu là Owner/người tạo |
| Comment task | Có | Có, nếu được xem task | Có, nếu được xem task |
| Mention trong comment | Có | Có | Có |
| Gắn thread vào task | Có | Có, nếu có quyền task và thread | Có, nếu có quyền task và thread |
| Gỡ thread khỏi task | Có | Có, nếu là người gắn hoặc Owner | Có, nếu là người gắn hoặc Owner |
| Xóa task | Có | Có, với task mình tạo/quản lý | Chỉ task mình tạo |
| Khôi phục task trong Trash | Có | Có, với task mình tạo/quản lý | Chỉ task mình tạo |
| Xóa vĩnh viễn task | Có | Không | Không |

### 20.3. Chat Workspace

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Xem Chat Workspace mình tham gia | Có | Có | Có |
| Xem toàn bộ Chat Workspace | Có | Không | Không |
| Tạo Chat Workspace | Có | Có | Không |
| Sửa tên/mô tả Chat Workspace | Có | Có, nếu là người tạo/quản lý | Không |
| Xóa Chat Workspace | Có | Có, nếu là người tạo/quản lý | Không |
| Thêm user vào Chat Workspace | Có | Có, nếu là người tạo/quản lý | Không |
| Xóa user khỏi Chat Workspace | Có | Có, nếu là người tạo/quản lý | Không |

### 20.4. Thread Chat

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Xem thread mình tham gia | Có | Có | Có |
| Tạo thread trong Chat Workspace | Có | Có | Có, nếu là member của Chat Workspace |
| Sửa tên thread | Có | Có, nếu quản lý Chat Workspace | Có, nếu là Thread Owner |
| Xóa thread | Có | Có, nếu quản lý Chat Workspace | Có, nếu là Thread Owner |
| Pin thread | Có | Có, nếu quản lý Chat Workspace | Có, nếu là Thread Owner |
| Unpin thread | Có | Có, nếu quản lý Chat Workspace | Có, nếu là Thread Owner |
| Thêm user vào thread | Có | Có | Có, nếu là Thread Owner và user thuộc Chat Workspace |
| Xóa user khỏi thread | Có | Có | Có, nếu là Thread Owner, nhưng không được xóa Admin/Manager |
| Gắn task vào thread | Có | Có, nếu có quyền task và thread | Có, nếu có quyền task và thread |
| Gỡ task khỏi thread | Có | Có, nếu là Thread Owner hoặc người đã gắn task | Có, nếu là Thread Owner hoặc người đã gắn task |

### 20.5. Message Chat

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Gửi message | Có | Có | Có, nếu thuộc thread |
| Sửa message của mình | Có | Có | Có |
| Sửa message người khác | Có | Không | Không |
| Xóa message của mình | Có | Có | Có |
| Xóa message người khác | Có | Có, nếu quản lý Chat Workspace | Không |
| Pin message | Có | Có, nếu quản lý Chat Workspace | Có, nếu là Thread Owner |
| Unpin message | Có | Có, nếu quản lý Chat Workspace | Có, nếu là Thread Owner |
| Mention `@user` | Có | Có | Có |
| Search message | Có | Có, trong phạm vi được xem | Có, trong phạm vi được xem |

### 20.6. File Attachment

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Upload file vào chat | Có | Có | Có, nếu thuộc thread |
| Upload file tối đa 50MB | Có | Có | Có |
| Preview ảnh JPG/PNG | Có | Có | Có |
| Download file | Có | Có, nếu có quyền xem thread | Có, nếu có quyền xem thread |
| Xóa file mình upload | Có | Có | Có |
| Xóa file người khác upload | Có | Có, nếu quản lý Chat Workspace | Không |
| File bị xóa theo message | Có | Có | Có |
| File bị xóa vĩnh viễn sau 30 ngày | Có | Có | Có |

### 20.7. Notification

| Action | Admin | Manager | Normal User |
|---|---:|---:|---:|
| Nhận notification trong app | Có | Có | Có |
| Xem notification của mình | Có | Có | Có |
| Đánh dấu đã đọc | Có | Có | Có |
| Mark all as read | Có | Có | Có |
| Xóa notification của mình | Có | Có | Có |
| Xem notification người khác | Không | Không | Không |

---

## 21. Data Model Gợi Ý

### 21.1. settings

```text
id
company_name
allowed_domain
created_at
updated_at
```

### 21.2. users

```text
id
full_name
position
birth_year
email
password_hash
role
status
must_change_password
created_at
updated_at
```

### 21.3. tasks

```text
id
task_code
title
description
status
priority
start_date
due_date
created_by
owner_id
deleted_at
created_at
updated_at
```

### 21.4. task_assignees

```text
id
task_id
user_id
assigned_by
created_at
```

### 21.5. task_comments

```text
id
task_id
sender_id
content
deleted_at
created_at
updated_at
```

### 21.6. task_activity_logs

```text
id
task_id
actor_id
action
old_value
new_value
created_at
```

### 21.7. chat_workspaces

```text
id
name
description
created_by
deleted_at
created_at
updated_at
```

### 21.8. chat_workspace_members

```text
id
chat_workspace_id
user_id
role
added_by
created_at
```

### 21.9. chat_threads

```text
id
chat_workspace_id
title
created_by
is_pinned
deleted_at
created_at
updated_at
```

### 21.10. chat_thread_members

```text
id
thread_id
user_id
added_by
created_at
```

### 21.11. chat_messages

```text
id
thread_id
sender_id
content
is_pinned
deleted_at
created_at
updated_at
```

### 21.12. chat_attachments

```text
id
message_id
file_name
file_url
file_type
file_size
uploaded_by
deleted_at
created_at
```

### 21.13. task_thread_links

```text
id
task_id
thread_id
linked_by
created_at
```

### 21.14. mentions

```text
id
source_type
source_id
mentioned_user_id
mentioned_by
created_at
```

`source_type` gồm:

```text
chat_message
task_comment
```

### 21.15. notifications

```text
id
user_id
type
title
content
target_type
target_id
is_read
created_at
```

---

## 22. Technical Requirements

### 22.1. Authentication

- Password phải được hash.
- Không lưu plain password.
- Validate domain email khi tạo user.
- Validate active status khi login.
- User inactive không được login.
- User có `must_change_password = true` phải đổi mật khẩu sau login đầu tiên.

### 22.2. Authorization

- Mọi API phải check permission server-side.
- Không chỉ ẩn button ở frontend.
- Frontend hide action theo quyền để UX gọn hơn.
- Backend vẫn là nguồn quyết định cuối cùng.

### 22.3. Realtime

Realtime áp dụng cho:

- Chat message.
- Thread mới.
- Delete message.
- Delete thread.
- Pin/unpin.
- File upload.
- Linked task trong thread.
- Notification mới.

### 22.4. File Storage

- File cần lưu ở storage riêng.
- Database chỉ lưu metadata và file URL/path.
- Khi soft delete message/thread, file cũng bị ẩn.
- Job dọn rác xóa file sau 30 ngày.

### 22.5. Scheduled Jobs

Cần có background/scheduled jobs cho:

- Xóa vĩnh viễn task sau 30 ngày.
- Xóa vĩnh viễn thread/message/file sau 30 ngày.
- Tạo notification deadline:
  - Còn 1 ngày.
  - Hôm nay đến hạn.
  - Quá hạn.

### 22.6. Performance

Yêu cầu Phase 1:

- List task có pagination.
- Chat message có pagination/infinite scroll.
- Search chat có phân trang.
- File upload có loading progress.
- Dashboard query cần tối ưu theo role.

---

## 23. UI/UX Requirements

### 23.1. Nguyên tắc chung

- Giao diện rõ ràng, tối giản.
- Trạng thái task dễ nhận biết bằng màu.
- Deadline warning nổi bật nhưng không gây rối.
- Button xóa cần confirm.
- Các action không có quyền cần ẩn hoặc disabled.
- Khi disabled cần tooltip giải thích nếu cần.

### 23.2. Empty states

Trang Công việc khi chưa có task:

```text
Bạn chưa có công việc nào.
Tạo task đầu tiên để bắt đầu quản lý công việc.
```

Trang Chat khi chưa có thread:

```text
Chưa có thread nào trong không gian chat này.
Tạo thread để bắt đầu trao đổi.
```

Trang Notification khi chưa có thông báo:

```text
Bạn chưa có thông báo mới.
```

### 23.3. Loading states

Cần có loading cho:

- Login.
- List task.
- Save task.
- Delete task.
- Send message.
- Upload file.
- Search chat.
- Notification dropdown.

### 23.4. Error states

Cần thông báo lỗi rõ:

- Sai email/mật khẩu.
- Email không thuộc domain.
- Tài khoản bị khóa.
- Không có quyền thực hiện hành động.
- File quá 50MB.
- File không đúng định dạng.
- Gửi message thất bại.
- Upload file thất bại.

---

## 24. Acceptance Criteria Tổng

Phase 1 được coi là đạt khi:

1. Admin tạo được user với email đúng domain.
2. User login/logout được.
3. User đổi mật khẩu được.
4. Role hoạt động đúng theo permission matrix.
5. Admin xem và quản lý user được.
6. User xem danh sách nhân viên được.
7. User tạo task được.
8. Task có Owner và nhiều Assignees.
9. Task có status, priority, start date, due date.
10. Task list có filter/sort.
11. Deadline warning hiển thị đúng.
12. Task detail có comment.
13. Comment task mention được `@user`.
14. Activity log ghi nhận thay đổi task.
15. Task xóa mềm, vào Trash, có thể khôi phục trong 30 ngày.
16. Admin có thể xóa vĩnh viễn task.
17. Manager tạo được Chat Workspace.
18. User tạo được thread trong Chat Workspace mình tham gia.
19. Chat realtime hoạt động.
20. Message mention được `@user`.
21. Thread gắn được task.
22. Upload file trong chat đúng rule 50MB và đúng extension.
23. JPG/PNG preview được.
24. Search chat hoạt động theo quyền.
25. Pin/unpin thread/message hoạt động.
26. Delete thread/message hoạt động theo soft delete.
27. Notification trong app hoạt động.
28. Click notification mở đúng target.
29. Toàn bộ API check permission server-side.
30. QA test pass permission matrix.

---

## 25. Sprint Plan

## Tổng quan Sprint

Đề xuất chia Phase 1 thành 8 sprint.

| Sprint | Trọng tâm |
|---|---|
| Sprint 0 | Setup dự án, kiến trúc, UI base |
| Sprint 1 | Auth, User Management, Role |
| Sprint 2 | Employee Directory, Settings, Permission Base |
| Sprint 3 | Task Core |
| Sprint 4 | Task Comments, Activity Log, Soft Delete |
| Sprint 5 | Chat Workspace, Thread, Realtime Message |
| Sprint 6 | Mention, File Attachment, Delete Message/Thread |
| Sprint 7 | Link Task-Thread, Search Chat, Pin |
| Sprint 8 | Notification, Dashboard, QA, Stabilization |

---

## Sprint 0 — Project Setup & Foundation

### Mục tiêu

Thiết lập nền tảng kỹ thuật và cấu trúc dự án.

### Deliverables

- Repo frontend.
- Repo backend hoặc monorepo.
- Database setup.
- Environment config.
- Base UI components.
- Coding convention.
- Basic CI/CD nếu có.

### Tasks

#### Product/PM

- Chốt PRD v1.0.
- Chốt roles.
- Chốt permission matrix.
- Chốt status màu sắc.
- Chốt priority màu sắc.
- Chốt navigation.

#### UI/UX

- Thiết kế design system cơ bản:
  - Button.
  - Input.
  - Select.
  - Modal.
  - Table.
  - Badge.
  - Card.
  - Dropdown.
  - Avatar.
  - Toast.
- Thiết kế layout tổng:
  - Login.
  - Main navigation.
  - Dashboard layout.
  - Task list layout.
  - Chat layout.

#### Frontend

- Setup app.
- Setup routing.
- Setup auth guard placeholder.
- Setup layout.
- Setup UI library.
- Setup API client.
- Setup state management nếu cần.

#### Backend

- Setup server.
- Setup database connection.
- Setup ORM/migration.
- Setup base API structure.
- Setup error handling.
- Setup auth middleware placeholder.
- Setup permission middleware placeholder.

#### QA

- Chuẩn bị test plan tổng.
- Chuẩn bị test cases theo module.

### Acceptance Criteria

- App chạy local được.
- Database migrate được.
- Có layout base.
- Có route placeholder cho các module.
- Team thống nhất coding convention.

---

## Sprint 1 — Authentication & User Management

### Mục tiêu

Hoàn thiện login, domain restriction, user creation và role cơ bản.

### Deliverables

- Login/logout.
- Admin tạo user.
- Validate email domain.
- Password hash.
- User đổi mật khẩu.
- Role Admin/Manager/Normal User.

### User Stories

#### US-1: Login

Là user, tôi muốn đăng nhập bằng email và mật khẩu để sử dụng hệ thống.

Acceptance Criteria:

- User nhập email/password.
- Nếu đúng, login thành công.
- Nếu sai, báo lỗi.
- Nếu tài khoản inactive, không cho login.
- Nếu email không tồn tại, báo lỗi chung.
- Nếu `must_change_password = true`, chuyển sang màn đổi mật khẩu.

#### US-2: Admin tạo user

Là Admin, tôi muốn tạo user để cấp quyền sử dụng hệ thống.

Acceptance Criteria:

- Admin nhập họ tên, vị trí, năm sinh, email, mật khẩu, role.
- Email bắt buộc thuộc domain settings.
- Email không được trùng.
- User tạo xong có status Active.
- Password được hash.

#### US-3: Đổi mật khẩu

Là user, tôi muốn đổi mật khẩu để bảo mật tài khoản.

Acceptance Criteria:

- User nhập mật khẩu hiện tại.
- User nhập mật khẩu mới.
- User xác nhận mật khẩu mới.
- Nếu mật khẩu hiện tại sai, báo lỗi.
- Nếu hợp lệ, cập nhật password hash.

### Backend Tasks

- Tạo bảng `settings`.
- Tạo bảng `users`.
- API login.
- API logout/token invalidation nếu cần.
- API get current user.
- API create user.
- API update password.
- API validate email domain.
- Middleware require auth.
- Middleware require role.

### Frontend Tasks

- Login page.
- Force change password page.
- User menu.
- Logout.
- Admin create user form.
- Error states.

### QA Tasks

- Test login đúng/sai.
- Test inactive user.
- Test email ngoài domain.
- Test tạo user trùng email.
- Test đổi mật khẩu.
- Test role guard.

---

## Sprint 2 — Employee Directory, Settings & Permission Base

### Mục tiêu

Hoàn thiện trang Nhân viên, settings domain và permission base.

### Deliverables

- Trang Nhân viên dạng grid card.
- Admin sửa user.
- Admin khóa user.
- Admin reset mật khẩu.
- Admin đổi role.
- Settings domain.
- Permission matrix base áp dụng frontend/backend.

### User Stories

#### US-4: Xem danh sách nhân viên

Là user, tôi muốn xem danh sách nhân viên để biết thông tin nội bộ.

Acceptance Criteria:

- Admin/Manager/Normal User đều xem được.
- Card hiển thị tên, email, vị trí, năm sinh, tuổi, role, status.
- Tuổi tính từ năm sinh.

#### US-5: Admin quản lý user

Là Admin, tôi muốn sửa/khóa/reset mật khẩu/đổi role user.

Acceptance Criteria:

- Chỉ Admin thấy actions quản lý.
- Manager/Normal User không thấy actions này.
- Backend chặn nếu không phải Admin.

### Backend Tasks

- API list users.
- API update user.
- API deactivate user.
- API reset password.
- API update role.
- API get/update settings domain.
- Permission middleware chi tiết hơn.

### Frontend Tasks

- Employee grid.
- Admin user edit modal.
- Reset password modal.
- Status badge.
- Role badge.
- Settings page cho Admin.
- Hide/show action theo quyền.

### QA Tasks

- Test role Admin.
- Test role Manager.
- Test role Normal User.
- Test tính tuổi.
- Test khóa user.
- Test reset password.
- Test API permission bằng request trực tiếp.

---

## Sprint 3 — Task Core

### Mục tiêu

Hoàn thiện chức năng task cơ bản.

### Deliverables

- Tạo task.
- List task.
- Task detail.
- Owner.
- Multiple Assignees.
- Status.
- Priority.
- Start date.
- Due date.
- Filter/sort.
- Deadline warning.

### User Stories

#### US-6: Tạo task

Là user, tôi muốn tạo task để quản lý công việc.

Acceptance Criteria:

- User nhập title.
- User nhập description optional.
- User chọn status.
- User chọn priority.
- User chọn start date/due date.
- User chọn Owner.
- User chọn nhiều Assignees.
- Nếu không chọn Owner, hệ thống set người tạo là Owner.
- Task tạo xong có task code tự sinh.

#### US-7: Xem list task

Là user, tôi muốn xem danh sách task mình có quyền xem.

Acceptance Criteria:

- Admin thấy toàn bộ task.
- Manager/User thấy task theo quyền liên quan.
- Có filter status.
- Có filter priority.
- Có filter owner.
- Có filter assignee.
- Có sort.
- Có deadline warning.

#### US-8: Sửa task

Là user, tôi muốn sửa task theo quyền.

Acceptance Criteria:

- User có quyền mới thấy action sửa.
- Backend chặn nếu không có quyền.
- Sửa xong updated_at thay đổi.
- Status/Priority/Owner/Assignees cập nhật đúng.

### Backend Tasks

- Tạo bảng `tasks`.
- Tạo bảng `task_assignees`.
- API create task.
- API list tasks.
- API get task detail.
- API update task.
- API filter/sort tasks.
- Logic generate task code.
- Logic deadline warning.
- Task permission service.

### Frontend Tasks

- Task list table.
- Task create modal/page.
- Task detail page.
- Owner select.
- Multi assignee select.
- Status badge.
- Priority badge.
- Deadline warning badge.
- Filter UI.
- Sort UI.

### QA Tasks

- Test tạo task.
- Test task code.
- Test owner mặc định.
- Test nhiều assignees.
- Test filter/sort.
- Test deadline warning:
  - Còn 1 ngày.
  - Hôm nay.
  - Quá hạn.
- Test permission task.

---

## Sprint 4 — Task Comments, Activity Log & Soft Delete

### Mục tiêu

Hoàn thiện phần cộng tác trong task và xóa mềm.

### Deliverables

- Comment trong task.
- Mention trong comment.
- Activity log.
- Soft delete task.
- Trash task.
- Restore task.
- Hard delete task cho Admin.
- Scheduled job xóa sau 30 ngày.

### User Stories

#### US-9: Comment task

Là user, tôi muốn bình luận trong task để trao đổi liên quan đến công việc.

Acceptance Criteria:

- User có quyền xem task thì comment được.
- Comment hiển thị theo thời gian.
- Comment hỗ trợ mention `@user`.
- Mention tạo notification.

#### US-10: Activity log

Là user có quyền xem task, tôi muốn xem lịch sử thay đổi task.

Acceptance Criteria:

- Log hiển thị dưới cùng task.
- Ghi nhận actor/action/time.
- Log khi đổi status, priority, owner, assignees, due date.
- Log khi xóa/khôi phục task.

#### US-11: Xóa task

Là user, tôi muốn xóa task theo quyền.

Acceptance Criteria:

- Bấm xóa hiển thị confirm.
- Xác nhận thì task vào Trash.
- Task không còn trong list chính.
- Có thể restore trong 30 ngày.
- Admin có thể xóa vĩnh viễn.
- Sau 30 ngày hệ thống xóa vĩnh viễn.

### Backend Tasks

- Tạo bảng `task_comments`.
- Tạo bảng `task_activity_logs`.
- API create comment.
- API list comments.
- API parse mentions in comment.
- API activity logs.
- API soft delete task.
- API restore task.
- API hard delete task.
- Scheduled job cleanup deleted tasks after 30 days.
- Notification event for comment mention.

### Frontend Tasks

- Task comment UI.
- Mention dropdown.
- Activity log UI.
- Delete confirm modal.
- Trash task page/view.
- Restore action.
- Hard delete action for Admin.

### QA Tasks

- Test comment.
- Test mention.
- Test notification mention.
- Test activity log all fields.
- Test soft delete.
- Test restore.
- Test hard delete Admin only.
- Test task biến mất khỏi list chính sau khi delete.

---

## Sprint 5 — Chat Workspace, Thread & Realtime Message

### Mục tiêu

Xây dựng module Chat cơ bản có realtime.

### Deliverables

- Chat Workspace.
- Chat Workspace members.
- Thread.
- Thread members.
- Realtime message.
- Rich text message cơ bản.

### User Stories

#### US-12: Tạo Chat Workspace

Là Manager/Admin, tôi muốn tạo Chat Workspace để tạo không gian trao đổi.

Acceptance Criteria:

- Admin/Manager tạo được Chat Workspace.
- Normal User không tạo được.
- Người tạo mặc định là member.
- Có thể thêm member.

#### US-13: Tạo thread

Là user thuộc Chat Workspace, tôi muốn tạo thread để trao đổi theo chủ đề.

Acceptance Criteria:

- User là member Chat Workspace mới tạo được thread.
- Thread có title.
- Thread có creator.
- Thread hiển thị trong danh sách.

#### US-14: Gửi message realtime

Là user thuộc thread, tôi muốn gửi message và người khác thấy realtime.

Acceptance Criteria:

- Gửi message thành công.
- Người khác trong thread thấy message không cần reload.
- Message có sender/time.
- Có trạng thái sending/loading.
- Gửi lỗi hiển thị error.

### Backend Tasks

- Tạo bảng `chat_workspaces`.
- Tạo bảng `chat_workspace_members`.
- Tạo bảng `chat_threads`.
- Tạo bảng `chat_thread_members`.
- Tạo bảng `chat_messages`.
- API create/list/update Chat Workspace.
- API manage Chat Workspace members.
- API create/list/update thread.
- API send/list messages.
- Realtime gateway/socket/channel.
- Permission service cho chat.

### Frontend Tasks

- Chat layout 3 cột.
- Chat Workspace sidebar.
- Thread list.
- Thread detail.
- Message composer.
- Message list realtime.
- Rich text editor cơ bản.
- Member management UI cho Admin/Manager.

### QA Tasks

- Test tạo Chat Workspace.
- Test quyền Normal User không tạo Chat Workspace.
- Test thêm member.
- Test tạo thread.
- Test gửi message.
- Test realtime nhiều user.
- Test user không thuộc workspace không xem được.

---

## Sprint 6 — Mention, File Attachment, Delete Message/Thread

### Mục tiêu

Hoàn thiện mention trong chat, upload file và xóa thread/message.

### Deliverables

- Mention `@user` trong chat.
- Notification mention chat.
- File upload trong message.
- Validate file 50MB.
- Validate extension.
- Preview JPG/PNG.
- Delete message.
- Delete thread.
- Trash/cleanup 30 ngày cho chat.

### User Stories

#### US-15: Mention trong chat

Là user, tôi muốn mention người khác trong message.

Acceptance Criteria:

- Gõ `@` hiện user list.
- Chỉ mention user có quyền xem thread.
- Người được mention nhận notification.
- Click notification mở đúng message.

#### US-16: Upload file

Là user, tôi muốn upload file trong chat.

Acceptance Criteria:

- Chỉ cho JPG, PNG, PDF, DOCX, XLSX, PPTX, ZIP.
- File tối đa 50MB.
- JPG/PNG preview được.
- File khác hiển thị tên và nút download.
- File sai định dạng báo lỗi.
- File quá dung lượng báo lỗi.

#### US-17: Delete message/thread

Là user, tôi muốn xóa message/thread theo quyền.

Acceptance Criteria:

- User xóa message của mình.
- Manager/Admin xóa message theo quyền.
- Thread Owner xóa thread do mình tạo.
- Delete hiển thị confirm.
- Dữ liệu soft delete.
- Message đã xóa hiển thị placeholder.
- Thread đã xóa biến khỏi list chính.
- Sau 30 ngày xóa vĩnh viễn.

### Backend Tasks

- Parse mention trong chat message.
- Tạo notification mention.
- Tạo bảng `chat_attachments`.
- API upload file.
- Validate MIME/extension/size.
- Store file metadata.
- API delete file.
- API soft delete message.
- API soft delete thread.
- API restore thread/message nếu cần.
- Scheduled job cleanup deleted chat data after 30 days.
- Realtime event delete message/thread.

### Frontend Tasks

- Mention dropdown trong chat composer.
- File upload UI.
- Upload progress.
- Image preview.
- File card.
- Delete message action.
- Delete thread action.
- Confirm modal.
- Placeholder deleted message.
- Realtime update khi delete.

### QA Tasks

- Test mention.
- Test notification mention.
- Test file đúng định dạng.
- Test file sai định dạng.
- Test file >50MB.
- Test preview ảnh.
- Test download file.
- Test delete message.
- Test delete thread.
- Test permission xóa.

---

## Sprint 7 — Link Task-Thread, Search Chat, Pin

### Mục tiêu

Hoàn thiện các tính năng nâng cao của chat trong Phase 1.

### Deliverables

- Gắn task vào thread.
- Gỡ task khỏi thread.
- Tạo task từ thread.
- Hiển thị linked threads trong task.
- Search chat.
- Pin/unpin thread.
- Pin/unpin message.

### User Stories

#### US-18: Gắn task vào thread

Là user, tôi muốn gắn task vào thread để liên kết trao đổi với công việc.

Acceptance Criteria:

- User chọn task có quyền xem.
- Gắn task vào thread thành công.
- Thread hiển thị linked task.
- Task detail hiển thị linked thread.
- Có activity log trong task.
- Có notification phù hợp.

#### US-19: Search chat

Là user, tôi muốn search nội dung chat trong phạm vi tôi có quyền xem.

Acceptance Criteria:

- Search theo message content.
- Search theo thread title.
- Search theo file name.
- Search theo sender.
- Kết quả chỉ gồm nội dung user có quyền xem.
- Click result mở đúng thread/message.

#### US-20: Pin thread/message

Là user có quyền, tôi muốn pin thread/message quan trọng.

Acceptance Criteria:

- Pin thread đưa thread lên đầu.
- Unpin thread hoạt động.
- Pin message hiển thị trong khu vực pinned messages.
- Click pinned message scroll đến message.
- Permission đúng theo matrix.

### Backend Tasks

- Tạo bảng `task_thread_links`.
- API link task-thread.
- API unlink task-thread.
- API create task from thread.
- API get linked tasks by thread.
- API get linked threads by task.
- Activity log for link/unlink.
- Search chat API.
- Index message/thread/file if cần.
- API pin/unpin thread.
- API pin/unpin message.
- Realtime event pin/unpin.

### Frontend Tasks

- Linked task panel trong thread.
- Linked thread panel trong task.
- Task picker modal.
- Create task from thread UI.
- Search chat UI.
- Search result page/dropdown.
- Pin thread action.
- Pinned thread section.
- Pin message action.
- Pinned messages panel.

### QA Tasks

- Test gắn task.
- Test gỡ task.
- Test task detail hiện thread.
- Test thread hiện task.
- Test search theo message.
- Test search theo file.
- Test search theo sender.
- Test search permission.
- Test pin/unpin thread.
- Test pin/unpin message.

---

## Sprint 8 — Notification, Dashboard, QA & Stabilization

### Mục tiêu

Hoàn thiện notification, dashboard, kiểm thử toàn bộ hệ thống và ổn định release.

### Deliverables

- Notification icon/dropdown.
- Notification read/unread.
- Mark all as read.
- Click notification mở target.
- Deadline notifications.
- Dashboard cards/lists.
- Full QA.
- Bug fixing.
- Release checklist.

### User Stories

#### US-21: Notification in-app

Là user, tôi muốn nhận notification để không bỏ sót việc quan trọng.

Acceptance Criteria:

- Notification badge hiển thị unread count.
- Dropdown hiển thị danh sách notification.
- Click notification mở đúng target.
- Mark as read hoạt động.
- Mark all as read hoạt động.

#### US-22: Deadline notification

Là user, tôi muốn được nhắc khi task sắp đến hạn/quá hạn.

Acceptance Criteria:

- Tạo notification còn 1 ngày.
- Tạo notification hôm nay đến hạn.
- Tạo notification quá hạn.
- Không tạo trùng quá nhiều notification cho cùng task trong cùng ngày.

#### US-23: Dashboard

Là user, tôi muốn xem tổng quan task của mình.

Acceptance Criteria:

- Card tổng task đúng.
- Card status đúng.
- Card deadline đúng.
- List task quá hạn đúng.
- List task hôm nay đúng.
- Data theo quyền user.

### Backend Tasks

- Tạo bảng `notifications`.
- Notification service.
- API list notifications.
- API mark read.
- API mark all as read.
- API delete notification của mình.
- Deadline notification job.
- Dashboard summary API.
- Dashboard task list API.

### Frontend Tasks

- Notification icon.
- Notification dropdown.
- Notification badge.
- Dashboard cards.
- Dashboard task lists.
- Empty/loading/error states.

### QA Tasks

- Full regression.
- Permission matrix testing.
- Notification testing.
- Dashboard data testing.
- Realtime testing.
- File upload testing.
- Soft delete testing.
- Cross-browser testing.
- UX bug sweep.

### Release Tasks

- Chuẩn bị staging.
- Deploy staging.
- UAT với team nội bộ.
- Fix UAT bugs.
- Chuẩn bị production env.
- Deploy production.
- Theo dõi lỗi sau release.

---

## 26. Backlog dạng Epic / Task

### Epic 1 — Authentication & User

- Setup settings domain.
- Login/logout.
- Force change password.
- Admin create user.
- Admin edit user.
- Admin deactivate user.
- Admin reset password.
- Role middleware.
- Permission middleware.

### Epic 2 — Employee Directory

- Employee grid card.
- User status badge.
- Role badge.
- Calculate age.
- Admin actions.
- Search/filter employee nếu cần đơn giản.

### Epic 3 — Task Core

- Create task.
- Generate task code.
- Owner field.
- Multiple assignees.
- Status field.
- Priority field.
- Start date/due date.
- Task list.
- Task detail.
- Filter/sort.
- Deadline warning.

### Epic 4 — Task Collaboration

- Task comments.
- Mention in comments.
- Activity log.
- Linked threads block.
- Notification from comments.
- Notification from mentions.

### Epic 5 — Task Delete & Trash

- Delete confirm.
- Soft delete task.
- Trash list.
- Restore task.
- Admin hard delete.
- Cleanup after 30 days.

### Epic 6 — Chat Workspace

- Create Chat Workspace.
- List Chat Workspace.
- Edit Chat Workspace.
- Delete Chat Workspace.
- Manage members.
- Permission for Chat Workspace.

### Epic 7 — Thread & Message

- Create thread.
- List threads.
- Thread detail.
- Send message.
- Realtime message.
- Rich text message.
- Delete message.
- Delete thread.
- Thread members.

### Epic 8 — Chat Advanced

- Mention in chat.
- File attachment.
- Image preview.
- Search chat.
- Pin thread.
- Pin message.
- Link task-thread.
- Create task from thread.

### Epic 9 — Notification

- Notification model.
- Notification dropdown.
- Mention notification.
- Task assignment notification.
- Deadline notification.
- Chat notification.
- Mark read.
- Mark all read.

### Epic 10 — Dashboard

- Dashboard summary.
- Dashboard task cards.
- Dashboard deadline lists.
- Dashboard recent updates.
- Role-based dashboard data.

### Epic 11 — QA & Release

- Test plan.
- Permission test.
- Regression test.
- UAT.
- Bug fixing.
- Release notes.
- Production deploy.

---

## 27. Definition of Done

Một task dev được coi là Done khi:

1. Code hoàn thành.
2. Đã xử lý loading/error states.
3. Đã check permission frontend.
4. Đã check permission backend.
5. Đã có validation dữ liệu.
6. Đã test case cơ bản.
7. Không có lỗi console nghiêm trọng.
8. API trả response rõ ràng.
9. UI đúng design.
10. QA pass.
11. PM/Product nghiệm thu.

---

## 28. Release Criteria Phase 1

Phase 1 được release khi:

- Tất cả sprint critical tasks hoàn thành.
- Không còn bug blocker.
- Không còn bug critical.
- Permission matrix pass.
- Auth/login pass.
- Task core pass.
- Chat realtime pass.
- File upload pass.
- Soft delete pass.
- Notification pass.
- Dashboard pass.
- UAT pass.
- Có backup database trước production release.
- Có tài khoản Admin đầu tiên.
- Có settings domain `9chum.vn`.
- Có hướng dẫn sử dụng nội bộ bản ngắn.

---

## 29. Rủi ro cần lưu ý

### 29.1. Scope Phase 1 khá lớn

Phase 1 có nhiều tính năng nâng cao như realtime, file upload, search chat, pin, notification. Cần chia sprint rõ, không làm dàn trải.

### 29.2. Permission dễ sai

Permission là phần dễ phát sinh bug nhất. Backend bắt buộc phải check quyền, không chỉ dựa vào frontend.

### 29.3. Realtime có thể phức tạp

Realtime cần test nhiều user cùng lúc, test mất kết nối, gửi lỗi, reconnect.

### 29.4. File upload cần kiểm soát

Cần validate extension, MIME type, size. Không cho upload file thực thi.

### 29.5. Soft delete cần job ổn định

Cần đảm bảo dữ liệu bị xóa sau 30 ngày đúng logic, nhưng không xóa nhầm dữ liệu chưa đến hạn.

---

## 30. Kết luận

9Chum Manager Phase 1 là hệ thống lõi để quản lý công việc và trao đổi nội bộ cho 9Chum.

Bản Phase 1 bao gồm đầy đủ các trục chính:

- Quản lý user bằng email domain.
- Quản lý task với owner, assignees, status, priority, deadline.
- Comment và activity log trong task.
- Chat Workspace theo thread realtime.
- Mention, file attachment, search chat, pin, link task-thread.
- Notification trong app.
- Soft delete task/thread/message với Trash 30 ngày.
- Permission matrix rõ ràng cho Admin, Manager và Normal User.

Tài liệu này là căn cứ để team dự án triển khai UI/UX, frontend, backend, QA và quản lý sprint.
