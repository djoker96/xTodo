"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TaskEditor from "@/components/TaskEditor";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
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
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DatePicker } from "@/components/date-picker/date-picker";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import RecurrenceDialog from "@/components/tasks/RecurrenceDialog";
import { describeRecurrence } from "@9chum/shared";
import {
  Pencil,
  Copy,
  Fire as Flame,
  ArrowsClockwise,
  Alarm,
  Question,
} from "@phosphor-icons/react";
import { ArrowLeft, Trash as Trash2, Clock } from "@phosphor-icons/react";
import { toast } from "sonner";
import ReminderDialog, {
  ReminderDraft,
} from "@/components/reminders/ReminderDialog";
import DOMPurify from "isomorphic-dompurify";
import { todayLocalYMD } from "@/lib/utils";
import { showAppDialog } from "@/components/app-dialog";

const linkifyHtml = (html: string) => {
  if (!html) return html;
  let counter = 0;
  const placeholders: Record<string, string> = {};

  // Temporarily hide existing <a> tags
  let processedHtml = html.replace(/<a\b[^>]*>(.*?)<\/a>/gi, (match) => {
    const key = `__LINK_PLACEHOLDER_${counter++}__`;
    placeholders[key] = match;
    return key;
  });

  // Convert plain URLs to links
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  processedHtml = processedHtml.replace(
    urlRegex,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>',
  );

  // Restore placeholders
  for (const key in placeholders) {
    processedHtml = processedHtml.replace(key, placeholders[key]);
  }

  // Sanitize before it reaches dangerouslySetInnerHTML — the API does not sanitize,
  // so any stored <script>/onerror payload must be stripped here.
  return DOMPurify.sanitize(processedHtml, { ADD_ATTR: ["target"] });
};

const STATUS_MAP: Record<string, string> = {
  OPEN: "Mở",
  IN_PROGRESS: "Đang làm",
  PENDING: "Tạm hoãn",
  CANCELLED: "Huỷ",
  COMPLETE: "Hoàn thành",
};

const PRIORITY_MAP: Record<string, string> = {
  LOW: "Thấp",
  MEDIUM: "Trung bình",
  HIGH: "Cao",
  URGENT: "Khẩn cấp",
};

const getStatusBadge = (status: string) => {
  const colors: Record<string, string> = {
    OPEN: "bg-slate-100 text-slate-800 hover:bg-slate-200 border-transparent dark:bg-slate-800 dark:text-slate-100",
    IN_PROGRESS:
      "bg-blue-100 text-blue-800 hover:bg-blue-200 border-transparent dark:bg-blue-900 dark:text-blue-100",
    PENDING:
      "bg-orange-100 text-orange-800 hover:bg-orange-200 border-transparent dark:bg-orange-900 dark:text-orange-100",
    COMPLETE:
      "bg-green-100 text-green-800 hover:bg-green-200 border-transparent dark:bg-green-900 dark:text-green-100",
    CANCELLED:
      "bg-red-100 text-red-800 hover:bg-red-200 border-transparent dark:bg-red-900 dark:text-red-100",
  };
  return (
    <Badge variant="outline" className={colors[status] || ""}>
      {STATUS_MAP[status]}
    </Badge>
  );
};

const getPriorityBadge = (priority: string) => {
  const colors: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-800 hover:bg-slate-200 border-transparent dark:bg-slate-800 dark:text-slate-100",
    MEDIUM:
      "bg-blue-100 text-blue-800 hover:bg-blue-200 border-transparent dark:bg-blue-900 dark:text-blue-100",
    HIGH: "bg-orange-100 text-orange-800 hover:bg-orange-200 border-transparent dark:bg-orange-900 dark:text-orange-100",
    URGENT:
      "bg-red-100 text-red-800 hover:bg-red-200 border-transparent dark:bg-red-900 dark:text-red-100",
  };
  return (
    <Badge variant="outline" className={colors[priority] || ""}>
      {PRIORITY_MAP[priority]}
    </Badge>
  );
};

export default function TaskDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [task, setTask] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentContent, setCommentContent] = useState("");
  const [commentJson, setCommentJson] = useState<any>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [recDialogOpen, setRecDialogOpen] = useState(false);
  const [remDialogOpen, setRemDialogOpen] = useState(false);

  useEffect(() => {
    if (params.id) {
      fetchTask();
      fetchComments();
      fetchUsers();
    }
  }, [params.id]);

  // Deep-link ?comment=<id> (thông báo đề cập) — cuộn tới bình luận sau khi đã load
  useEffect(() => {
    const commentId = searchParams.get("comment");
    if (!commentId || comments.length === 0) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(`comment-${commentId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.classList.add("ring-2", "ring-primary", "rounded-lg");
    });
  }, [comments, searchParams]);

  async function fetchUsers() {
    try {
      // /users is ADMIN-only; the directory endpoint is available to every role
      const res = await api.get("/users/directory");
      setUsers(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  async function fetchTask() {
    try {
      const res = await api.get(`/tasks/${params.id}`);
      setTask(res.data);
      setEditTitle(res.data.title || "");
      setEditDescription(res.data.descriptionText || "");
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchComments() {
    try {
      const res = await api.get(`/tasks/${params.id}/comments`);
      setComments(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  const handleUpdate = async (field: string, value: any) => {
    try {
      const res = await api.put(`/tasks/${params.id}`, { [field]: value });
      setTask(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateFields = async (fields: Record<string, any>) => {
    try {
      const res = await api.put(`/tasks/${params.id}`, fields);
      setTask(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const taskReminder = task?.reminders?.[0] ?? null;

  const handleSaveReminder = async (draft: ReminderDraft) => {
    try {
      if (taskReminder) {
        await api.put(`/reminders/${taskReminder.id}`, draft);
      } else {
        await api.post("/reminders", { ...draft, taskId: params.id });
      }
      toast.success("Đã lưu nhắc hẹn");
      fetchTask();
    } catch (err: any) {
      toast.error(
        err.response?.data?.message || "Có lỗi xảy ra khi lưu nhắc hẹn",
      );
    }
  };

  const handleRemoveReminder = async () => {
    if (!taskReminder) return;
    try {
      await api.delete(`/reminders/${taskReminder.id}`);
      fetchTask();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateDetails = async () => {
    try {
      const res = await api.put(`/tasks/${params.id}`, {
        title: editTitle,
        descriptionText: editDescription,
      });
      setTask(res.data);
      setIsEditing(false);
    } catch (err) {
      console.error(err);
      showAppDialog({
        title: "Không thể cập nhật công việc",
        description: "Các thay đổi chưa được lưu. Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    }
  };

  const handleAddComment = async () => {
    if (!commentContent.trim()) return;

    // Extract mentions from JSON
    const extractMentions = (node: any, mentions: string[] = []) => {
      if (node.type === "mention" && node.attrs?.id) {
        mentions.push(node.attrs.id);
      }
      if (node.content) {
        node.content.forEach((child: any) => extractMentions(child, mentions));
      }
      return mentions;
    };

    const mentions = commentJson ? extractMentions(commentJson) : [];

    try {
      const res = await api.post(`/tasks/${params.id}/comments`, {
        contentJson: commentJson,
        contentText: commentContent,
        mentions: Array.from(new Set(mentions)),
      });
      setComments([...comments, res.data]);
      setCommentContent("");
      setCommentJson(null);
    } catch (err) {
      console.error(err);
    }
  };

  const getDueDateStatus = (dueDate: string | null) => {
    if (!dueDate) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return "DANGER";
    if (diffDays === 1) return "WARNING";
    return "NORMAL";
  };

  const getDueDateIcon = (dueDate: string | null) => {
    const status = getDueDateStatus(dueDate);
    if (status === "DANGER")
      return (
        <Flame className="w-4 h-4 text-destructive absolute right-3 top-3" />
      );
    if (status === "WARNING")
      return (
        <Clock className="w-4 h-4 text-amber-500 absolute right-3 top-3" />
      );
    return null;
  };

  if (loading)
    return (
      <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
    );
  if (!task)
    return (
      <div className="p-8 text-center text-muted-foreground">
        Không tìm thấy công việc
      </div>
    );

  return (
    <div className="p-8 w-full space-y-6">
      <div className="flex justify-between items-center">
        <Button variant="ghost" onClick={() => router.back()} className="gap-2">
          <ArrowLeft className="w-4 h-4" /> Quay lại
        </Button>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success("Đã sao chép đường dẫn công việc");
            }}
            className="gap-2 bg-background"
          >
            <Copy className="w-4 h-4" /> Sao chép Link
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (confirm("Bạn có chắc chắn muốn xóa công việc này không?")) {
                try {
                  await api.delete(`/tasks/${params.id}`);
                  router.push("/tasks");
                } catch (err) {
                  console.error("Failed to delete task", err);
                }
              }
            }}
            className="gap-2"
          >
            <Trash2 className="w-4 h-4" /> Xóa Công Việc
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="w-full">
                  <div className="flex justify-between items-center mb-2">
                    <CardDescription>{task.code}</CardDescription>
                    {!isEditing && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsEditing(true)}
                      >
                        <Pencil className="h-4 w-4 mr-2" />
                        Chỉnh sửa
                      </Button>
                    )}
                  </div>
                  {isEditing ? (
                    <Input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="text-2xl font-bold h-auto py-2 px-3 border border-input focus-visible:ring-1"
                    />
                  ) : (
                    <CardTitle className="text-2xl">{task.title}</CardTitle>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <h3 className="font-semibold text-sm mb-2 text-muted-foreground">
                  Mô tả
                </h3>
                {isEditing ? (
                  <div className="border rounded-md overflow-hidden">
                    <TaskEditor
                      value={editDescription}
                      onChange={(text) => setEditDescription(text)}
                    />
                  </div>
                ) : (
                  <div
                    className="prose max-w-none text-foreground mt-4"
                    dangerouslySetInnerHTML={{
                      __html:
                        linkifyHtml(task.descriptionText) ||
                        '<p class="text-muted-foreground italic">Không có mô tả</p>',
                    }}
                  />
                )}
              </div>
              {isEditing && (
                <div className="flex justify-end pt-4 gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setEditTitle(task.title || "");
                      setEditDescription(task.descriptionText || "");
                    }}
                  >
                    Hủy
                  </Button>
                  <Button onClick={handleUpdateDetails} className="w-[200px]">
                    Lưu thay đổi
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Bình luận</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-6">
                {comments.map((comment: any) => (
                  <div
                    key={comment.id}
                    id={`comment-${comment.id}`}
                    className="flex gap-4 p-1 transition-all"
                  >
                    <Avatar className="w-8 h-8">
                      <AvatarImage
                        src={comment.user?.avatarUrl || ""}
                        alt={comment.user?.fullName}
                      />
                      <AvatarFallback>
                        {comment.user?.fullName?.[0] || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">
                          {comment.user?.fullName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(comment.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div
                        className="prose prose-sm max-w-none text-sm text-foreground bg-muted/20 p-3 rounded-lg"
                        dangerouslySetInnerHTML={{
                          __html: linkifyHtml(comment.contentText),
                        }}
                      />
                    </div>
                  </div>
                ))}
                {comments.length === 0 && (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    Chưa có bình luận nào. Hãy là người đầu tiên bình luận!
                  </p>
                )}
              </div>

              <div className="pt-6 border-t">
                <div className="border rounded-lg overflow-hidden mb-3">
                  <TaskEditor
                    value={commentContent}
                    onChange={(text) => {
                      setCommentContent(text);
                      setCommentJson(null);
                    }}
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    onClick={handleAddComment}
                    disabled={
                      !commentContent.trim() || commentContent === "<p></p>"
                    }
                  >
                    Gửi Bình Luận
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Chi tiết</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-muted-foreground uppercase">
                  Trạng thái
                </label>
                <Select
                  value={task.status}
                  onValueChange={(val) => handleUpdate("status", val)}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue>
                      {task.status
                        ? getStatusBadge(task.status)
                        : "Chọn trạng thái"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OPEN">
                      {getStatusBadge("OPEN")}
                    </SelectItem>
                    <SelectItem value="IN_PROGRESS">
                      {getStatusBadge("IN_PROGRESS")}
                    </SelectItem>
                    <SelectItem value="PENDING">
                      {getStatusBadge("PENDING")}
                    </SelectItem>
                    <SelectItem value="COMPLETE">
                      {getStatusBadge("COMPLETE")}
                    </SelectItem>
                    <SelectItem value="CANCELLED">
                      {getStatusBadge("CANCELLED")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-muted-foreground uppercase">
                  Mức độ ưu tiên
                </label>
                <Select
                  value={task.priority}
                  onValueChange={(val) => handleUpdate("priority", val)}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue>
                      {task.priority
                        ? getPriorityBadge(task.priority)
                        : "Chọn mức độ ưu tiên"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">
                      {getPriorityBadge("LOW")}
                    </SelectItem>
                    <SelectItem value="MEDIUM">
                      {getPriorityBadge("MEDIUM")}
                    </SelectItem>
                    <SelectItem value="HIGH">
                      {getPriorityBadge("HIGH")}
                    </SelectItem>
                    <SelectItem value="URGENT">
                      {getPriorityBadge("URGENT")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 pt-2">
                <label className="block text-xs font-semibold text-muted-foreground uppercase">
                  Người thực hiện
                </label>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="outline"
                        className="w-full h-10 justify-between font-normal bg-background"
                      />
                    }
                  >
                    <span
                      className={
                        !task.assignees || task.assignees.length === 0
                          ? "text-muted-foreground"
                          : "text-foreground"
                      }
                    >
                      {!task.assignees || task.assignees.length === 0
                        ? "Chưa giao"
                        : `Đã giao cho ${task.assignees.length} người`}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-[300px]">
                    {users.map((u: any) => {
                      const isAssigned = task.assignees?.some(
                        (a: any) => a.userId === u.id,
                      );
                      return (
                        <DropdownMenuCheckboxItem
                          key={u.id}
                          checked={isAssigned}
                          onCheckedChange={async (checked) => {
                            let newAssigneeIds = (task.assignees || []).map(
                              (a: any) => a.userId,
                            );
                            if (checked) {
                              newAssigneeIds.push(u.id);
                            } else {
                              newAssigneeIds = newAssigneeIds.filter(
                                (id: string) => id !== u.id,
                              );
                            }
                            await handleUpdate("assigneeIds", newAssigneeIds);
                          }}
                        >
                          <span className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={u.avatarUrl || ""} />
                              <AvatarFallback>
                                {u.fullName?.[0] || "?"}
                              </AvatarFallback>
                            </Avatar>
                            {u.fullName}
                          </span>
                        </DropdownMenuCheckboxItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>

                {task.assignees?.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {task.assignees.map((a: any) => (
                      <div
                        key={a.id}
                        className="flex items-center gap-1.5 bg-muted/50 rounded-full px-2 py-1 text-xs"
                      >
                        <Avatar className="w-5 h-5">
                          <AvatarImage
                            src={a.user?.avatarUrl || ""}
                            alt={a.user?.fullName}
                          />
                          <AvatarFallback>
                            {a.user?.fullName?.[0] || "?"}
                          </AvatarFallback>
                        </Avatar>
                        <span>{a.user?.fullName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1 pt-2">
                <label className="block text-xs font-semibold text-muted-foreground uppercase">
                  Người tạo
                </label>
                <div className="flex items-center gap-2 mt-1">
                  <Avatar className="w-6 h-6">
                    <AvatarImage
                      src={task.owner?.avatarUrl || ""}
                      alt={task.owner?.fullName}
                    />
                    <AvatarFallback>
                      {task.owner?.fullName?.[0] || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium">
                    {task.owner?.fullName || "Chưa giao"}
                  </span>
                </div>
              </div>

              <div className="space-y-1 pt-2">
                <label className="block text-xs font-semibold text-muted-foreground uppercase">
                  Tạo lúc
                </label>
                <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  {new Date(task.createdAt).toLocaleString()}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Khung thời gian</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-muted-foreground uppercase">
                    Ngày bắt đầu
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-5 p-[2px] px-1 text-[10px] border border-input rounded-sm"
                    onClick={() =>
                      handleUpdate(
                        "startDate",
                        new Date(todayLocalYMD()).toISOString(),
                      )
                    }
                  >
                    Hôm nay
                  </Button>
                </div>
                <DatePicker
                  date={
                    task.startDate
                      ? new Date(task.startDate).toISOString().split("T")[0]
                      : ""
                  }
                  setDate={(dateStr) =>
                    handleUpdate(
                      "startDate",
                      dateStr ? new Date(dateStr).toISOString() : null,
                    )
                  }
                />
              </div>
              {(!task.recurrence || task.dueDate) && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-muted-foreground uppercase">
                      Ngày dự kiến kết thúc
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-5 p-[2px] px-1 text-[10px] border border-input rounded-sm"
                      onClick={() => {
                        const today = todayLocalYMD();
                        const startStr = task.startDate
                          ? new Date(task.startDate).toISOString().split("T")[0]
                          : null;
                        if (startStr && today < startStr) {
                          showAppDialog({
                            title: "Ngày kết thúc không hợp lệ",
                            description:
                              "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.",
                            ctaLabel: "Chọn lại",
                          });
                          return;
                        }
                        handleUpdate("dueDate", new Date(today).toISOString());
                      }}
                    >
                      Hôm nay
                    </Button>
                  </div>
                  <div className="relative">
                    <DatePicker
                      date={
                        task.dueDate
                          ? new Date(task.dueDate).toISOString().split("T")[0]
                          : ""
                      }
                      setDate={(dateStr) => {
                        const startStr = task.startDate
                          ? new Date(task.startDate).toISOString().split("T")[0]
                          : null;
                        if (startStr && dateStr && dateStr < startStr) {
                          showAppDialog({
                            title: "Ngày kết thúc không hợp lệ",
                            description:
                              "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.",
                            ctaLabel: "Chọn lại",
                          });
                          handleUpdate("dueDate", task.startDate);
                        } else {
                          handleUpdate(
                            "dueDate",
                            dateStr ? new Date(dateStr).toISOString() : null,
                          );
                        }
                      }}
                    />
                    {getDueDateIcon(task.dueDate)}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="recurrence-switch"
                      checked={!!task.recurrence}
                      onCheckedChange={(checked) => {
                        if (checked) setRecDialogOpen(true);
                        else handleUpdate("recurrence", null);
                      }}
                    />
                    <label
                      htmlFor="recurrence-switch"
                      className="text-xs font-semibold text-muted-foreground uppercase cursor-pointer"
                    >
                      Lặp lại
                    </label>
                  </div>
                  {task.recurrence && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-5 p-[2px] px-1 text-[10px] border border-input rounded-sm"
                      onClick={() => setRecDialogOpen(true)}
                    >
                      Sửa
                    </Button>
                  )}
                </div>
                {task.recurrence && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <ArrowsClockwise className="w-4 h-4" />
                    <span>{describeRecurrence(task.recurrence)}</span>
                  </div>
                )}
                <RecurrenceDialog
                  open={recDialogOpen}
                  onOpenChange={setRecDialogOpen}
                  value={task.recurrence ?? null}
                  dueDate={
                    task.dueDate
                      ? new Date(task.dueDate).toISOString().split("T")[0]
                      : null
                  }
                  onSave={(rec, dueDate) =>
                    handleUpdateFields({
                      recurrence: rec,
                      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
                    })
                  }
                />
              </div>

              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="reminder-switch"
                      checked={!!taskReminder}
                      onCheckedChange={(checked) => {
                        if (checked) setRemDialogOpen(true);
                        else handleRemoveReminder();
                      }}
                    />
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <label
                            htmlFor="reminder-switch"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase cursor-pointer"
                          >
                            Đặt nhắc hẹn
                            <Question className="h-3.5 w-3.5" />
                          </label>
                        }
                      />
                      <TooltipContent>Đặt nhắc hẹn cho task này</TooltipContent>
                    </Tooltip>
                  </div>
                  {taskReminder && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-5 p-[2px] px-1 text-[10px] border border-input rounded-sm"
                      onClick={() => setRemDialogOpen(true)}
                    >
                      Sửa
                    </Button>
                  )}
                </div>
                {taskReminder && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Alarm className="w-4 h-4" />
                    <span>
                      {new Date(taskReminder.remindAt).toLocaleString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                )}
                <ReminderDialog
                  open={remDialogOpen}
                  onOpenChange={setRemDialogOpen}
                  value={taskReminder}
                  defaults={{ title: task.title }}
                  onSave={handleSaveReminder}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Lịch sử hoạt động</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {task.activityLogs?.map((log: any) => (
                  <div
                    key={log.id}
                    className="text-sm border-l-2 border-muted pl-3 py-1 relative"
                  >
                    <div className="absolute w-2 h-2 rounded-full bg-primary -left-[5px] top-2" />
                    <div className="text-xs text-muted-foreground mb-1">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                    {log.action === "COMMENT" ? (
                      <div>Đã thêm bình luận</div>
                    ) : (
                      <div>
                        Đã thay đổi{" "}
                        <strong className="font-semibold">
                          {log.actionType}
                        </strong>{" "}
                        từ{" "}
                        <em className="text-muted-foreground">
                          {log.oldValue}
                        </em>{" "}
                        sang <em className="text-foreground">{log.newValue}</em>
                      </div>
                    )}
                  </div>
                ))}
                {(!task.activityLogs || task.activityLogs.length === 0) && (
                  <p className="text-sm text-muted-foreground text-center">
                    Chưa có hoạt động nào gần đây
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
