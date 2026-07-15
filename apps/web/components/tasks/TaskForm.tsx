"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/axios";
import TaskEditor from "@/components/TaskEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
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
import { DatePicker } from "@/components/date-picker/date-picker";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ArrowsClockwise, Alarm, Question } from "@phosphor-icons/react";
import ReminderDialog, {
  ReminderDraft,
} from "@/components/reminders/ReminderDialog";
import RecurrenceDialog from "@/components/tasks/RecurrenceDialog";
import {
  Recurrence,
  describeRecurrence,
  describeReminderRepeat,
} from "@9chum/shared";
import { todayLocalYMD } from "@/lib/utils";
import { showAppDialog } from "@/components/app-dialog";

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

interface TaskFormProps {
  defaultDueDate?: string;
  onSuccess?: () => void;
  isModal?: boolean;
}

export default function TaskForm({
  defaultDueDate = "",
  onSuccess,
  isModal = false,
}: TaskFormProps) {
  const [title, setTitle] = useState("");
  const [descriptionText, setDescriptionText] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [priority, setPriority] = useState("MEDIUM");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [recurrence, setRecurrence] = useState<Recurrence | null>(null);
  const [recDialogOpen, setRecDialogOpen] = useState(false);
  const [reminderDraft, setReminderDraft] = useState<ReminderDraft | null>(
    null,
  );
  const [remDialogOpen, setRemDialogOpen] = useState(false);
  const [users, setUsers] = useState<any[]>([]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        // /users is ADMIN-only; the directory endpoint is available to every role
        const res = await api.get("/users/directory");
        setUsers(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    if (defaultDueDate) {
      setDueDate(defaultDueDate);
    }
  }, [defaultDueDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post("/tasks", {
        title,
        descriptionJson: null,
        descriptionText,
        status,
        priority,
        assigneeIds,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        recurrence,
      });
      if (reminderDraft) {
        try {
          await api.post("/reminders", {
            ...reminderDraft,
            taskId: res.data.id,
          });
        } catch (remErr) {
          // Task đã tạo xong — không chặn điều hướng; người dùng bổ sung lại nhắc hẹn ở trang chi tiết
          console.error(remErr);
          showAppDialog({
            title: "Không thể tạo nhắc hẹn",
            description:
              "Công việc đã được tạo. Bạn có thể đặt lại nhắc hẹn trong trang chi tiết công việc.",
            ctaLabel: "Tiếp tục",
          });
        }
      }
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formContent = (
    <form onSubmit={handleSubmit}>
      {!isModal && (
        <CardHeader className="flex flex-row items-center justify-between pb-0 mb-6">
          <CardTitle className="text-2xl font-bold m-0">
            Tạo Công Việc Mới
          </CardTitle>
          <Button
            type="submit"
            className="w-[300px] h-[50px] text-[15px] font-semibold"
          >
            Tạo Công Việc
          </Button>
        </CardHeader>
      )}
      <CardContent
        className={`space-y-6 ${isModal ? "pt-6 pb-2 px-0" : "pb-8"}`}
      >
        <div className="flex items-start gap-8">
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none mb-2 block">
              Trạng thái
            </label>
            <Select
              value={status}
              onValueChange={(val) => setStatus(val || "")}
            >
              <SelectTrigger className="w-[300px] h-[50px]">
                <SelectValue placeholder="Chọn trạng thái">
                  {STATUS_MAP[status]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OPEN">Mở</SelectItem>
                <SelectItem value="IN_PROGRESS">Đang làm</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none mb-2 block">
              Mức độ ưu tiên
            </label>
            <Select
              value={priority}
              onValueChange={(val) => setPriority(val || "")}
            >
              <SelectTrigger className="w-[300px] h-[50px]">
                <SelectValue placeholder="Chọn mức độ ưu tiên">
                  {PRIORITY_MAP[priority]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Thấp</SelectItem>
                <SelectItem value="MEDIUM">Trung bình</SelectItem>
                <SelectItem value="HIGH">Cao</SelectItem>
                <SelectItem value="URGENT">Khẩn cấp</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium leading-none mb-2 block">
            Tiêu đề
          </label>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nhập tiêu đề công việc..."
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium leading-none mb-2 block">
            Mô tả
          </label>
          <TaskEditor value={descriptionText} onChange={setDescriptionText} />
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none mb-2 block">
              Người thực hiện
            </label>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="w-[300px] h-[50px] justify-start font-normal bg-background"
                  />
                }
              >
                <span
                  className={
                    assigneeIds.length === 0
                      ? "text-muted-foreground"
                      : "text-foreground"
                  }
                >
                  {assigneeIds.length === 0
                    ? "Chọn người để giao việc"
                    : `Đã chọn ${assigneeIds.length} người`}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[300px]">
                {users.map((u: any) => {
                  const isAssigned = assigneeIds.includes(u.id);
                  return (
                    <DropdownMenuCheckboxItem
                      key={u.id}
                      checked={isAssigned}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setAssigneeIds([...assigneeIds, u.id]);
                        } else {
                          setAssigneeIds(
                            assigneeIds.filter((id) => id !== u.id),
                          );
                        }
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

            {assigneeIds.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2 w-[300px]">
                {assigneeIds.map((id) => {
                  const u = users.find((user) => user.id === id);
                  if (!u) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center gap-2 bg-muted px-2 py-1 rounded-md"
                    >
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={u.avatarUrl || ""} />
                        <AvatarFallback>
                          {u.fullName?.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs font-medium">{u.fullName}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-start gap-8">
            <div className="space-y-2">
              <div className="flex items-center justify-start gap-3 mb-2">
                <label className="text-sm font-medium leading-none block">
                  Ngày bắt đầu
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-5 p-[2px] px-1 text-[10px] border rounded-sm"
                  onClick={() => setStartDate(todayLocalYMD())}
                >
                  Chọn hôm nay
                </Button>
              </div>
              <DatePicker
                date={startDate}
                setDate={setStartDate}
                className="w-[300px] h-[50px]"
              />
            </div>

            {(!recurrence || dueDate) && (
              <div className="space-y-2">
                <div className="flex items-center justify-start gap-3 mb-2">
                  <label className="text-sm font-medium leading-none block">
                    Ngày dự kiến kết thúc
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-5 p-[2px] px-1 text-[10px] border rounded-sm"
                    onClick={() => {
                      const today = todayLocalYMD();
                      if (startDate && today < startDate) {
                        showAppDialog({
                          title: "Ngày kết thúc không hợp lệ",
                          description:
                            "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.",
                          ctaLabel: "Chọn lại",
                        });
                        return;
                      }
                      setDueDate(today);
                    }}
                  >
                    Chọn hôm nay
                  </Button>
                </div>
                <DatePicker
                  date={dueDate}
                  setDate={(newDate) => {
                    if (startDate && newDate && newDate < startDate) {
                      showAppDialog({
                        title: "Ngày kết thúc không hợp lệ",
                        description:
                          "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.",
                        ctaLabel: "Chọn lại",
                      });
                      setDueDate(startDate);
                    } else {
                      setDueDate(newDate);
                    }
                  }}
                  className="w-[300px] h-[50px]"
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Switch
                id="recurrence-switch"
                checked={!!recurrence}
                onCheckedChange={(checked) => {
                  if (checked)
                    setRecDialogOpen(true); // chưa bật ngay — bật khi Lưu trong dialog
                  else setRecurrence(null);
                }}
              />
              <Tooltip>
                <TooltipTrigger
                  render={
                    <label
                      htmlFor="recurrence-switch"
                      className="inline-flex items-center gap-1 text-sm font-medium cursor-pointer"
                    >
                      Đặt tần suất lặp lại
                      <Question className="h-4 w-4 text-muted-foreground" />
                    </label>
                  }
                />
                <TooltipContent>
                  Bật để cài đặt chế độ lặp lại cho task này.
                </TooltipContent>
              </Tooltip>
            </div>
            {recurrence && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ArrowsClockwise className="w-4 h-4" />
                <span>{describeRecurrence(recurrence)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-6 px-2 text-xs border rounded-sm"
                  onClick={() => setRecDialogOpen(true)}
                >
                  Sửa
                </Button>
              </div>
            )}
            <RecurrenceDialog
              open={recDialogOpen}
              onOpenChange={setRecDialogOpen}
              value={recurrence}
              dueDate={dueDate}
              onSave={(rec, nextDueDate) => {
                setRecurrence(rec);
                setDueDate(nextDueDate ?? "");
              }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Switch
                id="reminder-switch"
                checked={!!reminderDraft}
                onCheckedChange={(checked) => {
                  if (checked)
                    setRemDialogOpen(true); // chưa bật ngay — bật khi Lưu trong dialog
                  else setReminderDraft(null);
                }}
              />
              <Tooltip>
                <TooltipTrigger
                  render={
                    <label
                      htmlFor="reminder-switch"
                      className="inline-flex items-center gap-1 text-sm font-medium cursor-pointer"
                    >
                      Đặt nhắc hẹn
                      <Question className="h-4 w-4 text-muted-foreground" />
                    </label>
                  }
                />
                <TooltipContent>Đặt nhắc hẹn cho task này</TooltipContent>
              </Tooltip>
            </div>
            {reminderDraft && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Alarm className="w-4 h-4" />
                <span>
                  {new Date(reminderDraft.remindAt).toLocaleString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                  {" · "}
                  {describeReminderRepeat(reminderDraft.recurrence)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-6 px-2 text-xs border rounded-sm"
                  onClick={() => setRemDialogOpen(true)}
                >
                  Sửa
                </Button>
              </div>
            )}
            <ReminderDialog
              open={remDialogOpen}
              onOpenChange={setRemDialogOpen}
              value={reminderDraft}
              defaults={{ title }}
              onSave={(draft) => setReminderDraft(draft)}
            />
          </div>
        </div>
      </CardContent>
      {isModal && (
        <CardFooter className="flex justify-end pt-4 border-t px-0 pb-0 mt-4">
          <Button
            type="submit"
            className="w-[300px] h-[50px] text-[15px] font-semibold"
          >
            Tạo Công Việc
          </Button>
        </CardFooter>
      )}
    </form>
  );

  if (isModal) {
    return formContent;
  }

  return <Card>{formContent}</Card>;
}
