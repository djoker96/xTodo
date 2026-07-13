"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { api } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import {
  CaretDown as ChevronDown,
  Pencil,
  Trash,
  Alarm,
} from "@phosphor-icons/react";
import {
  describeReminderRepeat,
  describeNotifyBefore,
  NotifyBefore,
} from "@9chum/shared";
import ReminderDialog, {
  ReminderDraft,
} from "@/components/reminders/ReminderDialog";
import { toast } from "sonner";

type ReminderKind = "SELF" | "TASK" | "MESSAGE";

const KIND_MAP: Record<ReminderKind, string> = {
  SELF: "Tự tạo",
  TASK: "Công việc",
  MESSAGE: "Tin nhắn",
};

const kindOf = (r: any): ReminderKind =>
  r.taskId ? "TASK" : r.messageId ? "MESSAGE" : "SELF";

const getKindBadge = (kind: ReminderKind) => {
  const colors: Record<ReminderKind, string> = {
    SELF: "bg-slate-100 text-slate-800 border-transparent dark:bg-slate-800 dark:text-slate-100",
    TASK: "bg-blue-100 text-blue-800 border-transparent dark:bg-blue-900 dark:text-blue-100",
    MESSAGE:
      "bg-green-100 text-green-800 border-transparent dark:bg-green-900 dark:text-green-100",
  };
  return (
    <Badge variant="outline" className={`rounded-full ${colors[kind]}`}>
      {KIND_MAP[kind]}
    </Badge>
  );
};

export default function RemindersPage() {
  const [reminders, setReminders] = useState<any[]>([]);
  const [kindFilter, setKindFilter] = useState<ReminderKind[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<any | null>(null);

  const fetchReminders = async () => {
    try {
      const res = await api.get("/reminders");
      setReminders(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  const filtered = useMemo(
    () =>
      reminders.filter(
        (r) => kindFilter.length === 0 || kindFilter.includes(kindOf(r)),
      ),
    [reminders, kindFilter],
  );

  const handleSave = async (draft: ReminderDraft) => {
    try {
      if (editingReminder) {
        await api.put(`/reminders/${editingReminder.id}`, draft);
        toast.success("Đã cập nhật nhắc hẹn");
      } else {
        await api.post("/reminders", draft);
        toast.success("Đã tạo nhắc hẹn");
      }
      fetchReminders();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Có lỗi xảy ra");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa nhắc hẹn này?")) return;
    try {
      await api.delete(`/reminders/${id}`);
      fetchReminders();
    } catch (err) {
      console.error(err);
    }
  };

  const linkOf = (r: any) => {
    if (r.taskId) return `/tasks/${r.taskId}`;
    if (r.messageId && r.threadId)
      return `/chat?thread=${r.threadId}&msg=${r.messageId}`;
    return null;
  };

  return (
    <div className="p-8 w-full flex flex-col h-full overflow-hidden">
      <div className="flex justify-between items-center mb-6 shrink-0">
        <h1 className="text-3xl font-bold tracking-tight">Nhắc Hẹn</h1>
        <Button
          onClick={() => {
            setEditingReminder(null);
            setDialogOpen(true);
          }}
        >
          Tạo Nhắc Hẹn
        </Button>
      </div>

      <div className="flex gap-6 shrink-0 mb-4 items-end">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-muted-foreground uppercase">
            Loại nhắc hẹn
          </label>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  className="w-[220px] h-10 justify-between font-normal bg-background"
                />
              }
            >
              <span
                className={
                  kindFilter.length === 0
                    ? "text-muted-foreground"
                    : "text-foreground"
                }
              >
                {kindFilter.length === 0
                  ? "Tất cả loại"
                  : `Đã chọn ${kindFilter.length} loại`}
              </span>
              <ChevronDown className="h-4 w-4 opacity-50" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[220px]">
              {(Object.entries(KIND_MAP) as [ReminderKind, string][]).map(
                ([key, label]) => (
                  <DropdownMenuCheckboxItem
                    key={key}
                    checked={kindFilter.includes(key)}
                    onCheckedChange={(checked) => {
                      setKindFilter(
                        checked
                          ? [...kindFilter, key]
                          : kindFilter.filter((x) => x !== key),
                      );
                    }}
                  >
                    {label}
                  </DropdownMenuCheckboxItem>
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Card className="overflow-hidden flex-1 flex flex-col border-0 shadow-none bg-transparent">
        <div className="overflow-auto flex-1 border rounded-md">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase w-[40%] whitespace-nowrap">
                  Tiêu đề
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                  Loại
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                  Thời gian nhắc
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                  Lặp lại
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                  Thông báo trước
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((r) => {
                const kind = kindOf(r);
                const href = linkOf(r);
                return (
                  <tr
                    key={r.id}
                    className="hover:bg-muted/30 transition-colors even:bg-muted/30"
                  >
                    <td className="px-6 py-4 text-sm font-semibold">
                      <div className="flex items-center gap-2">
                        <Alarm
                          className={`w-4 h-4 shrink-0 ${r.isActive ? "text-primary" : "text-muted-foreground/50"}`}
                        />
                        <div>
                          <div
                            className={
                              r.isActive
                                ? ""
                                : "text-muted-foreground line-through"
                            }
                          >
                            {r.title}
                          </div>
                          {kind === "TASK" && r.task && (
                            <Link
                              href={href!}
                              className="text-xs text-muted-foreground hover:underline font-normal"
                            >
                              {r.task.code} — {r.task.title}
                            </Link>
                          )}
                          {kind === "MESSAGE" && r.message && (
                            <Link
                              href={href!}
                              className="text-xs text-muted-foreground hover:underline font-normal line-clamp-1"
                            >
                              {r.message.user?.fullName}:{" "}
                              {r.message.contentText}
                            </Link>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {getKindBadge(kind)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {new Date(r.remindAt).toLocaleString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {describeReminderRepeat(r.recurrence ?? null)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {r.notifyBefore
                        ? describeNotifyBefore(r.notifyBefore as NotifyBefore)
                        : "Không"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="flex gap-1 justify-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Sửa nhắc hẹn"
                          onClick={() => {
                            setEditingReminder(r);
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Xóa nhắc hẹn"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(r.id)}
                        >
                          <Trash className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-muted-foreground"
                  >
                    Chưa có nhắc hẹn nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ReminderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        value={editingReminder}
        taskPicker={!editingReminder} // update() không đổi taskId — picker chỉ khi tạo mới
        onSave={handleSave}
      />
    </div>
  );
}
