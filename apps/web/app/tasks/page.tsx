"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { api, getBaseUrl } from "@/lib/axios";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ListDashes as LayoutList,
  Columns as KanbanSquare,
  Calendar as CalendarIcon,
  CaretDown as ChevronDown,
  CaretLeft,
  CaretRight,
  Fire as Flame,
  ArrowsClockwise,
  Alarm,
} from "@phosphor-icons/react";
import { describeRecurrence, occursOn, toYMD } from "@9chum/shared";
import KanbanBoard from "@/components/tasks/KanbanBoard";
import TaskCalendar from "@/components/tasks/TaskCalendar";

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

const BOARD_TODAY_ONLY_KEY = "tasks-board-today-only";
const BOARD_INCOMPLETE_ONLY_KEY = "tasks-board-incomplete-only";
const BOARD_DUE_THROUGH_TODAY_KEY = "tasks-board-due-through-today";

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
    <Badge variant="outline" className={`rounded-full ${colors[status] || ""}`}>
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
    <Badge
      variant="outline"
      className={`rounded-full ${colors[priority] || ""}`}
    >
      {PRIORITY_MAP[priority]}
    </Badge>
  );
};

const renderDueDate = (dueDate: string | null, isComplete = false) => {
  if (!dueDate) return "-";

  const targetDate = new Date(dueDate);
  targetDate.setHours(0, 0, 0, 0);

  // Completed tasks show the expected end date only, never an overdue/warning state.
  if (isComplete) return targetDate.toLocaleDateString("vi-VN");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffTime = targetDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return (
      <span className="text-red-600 flex items-center font-semibold">
        <Flame className="w-4 h-4 mr-1" /> Quá hạn {Math.abs(diffDays)} ngày
      </span>
    );
  }

  if (diffDays === 0) {
    return (
      <span className="text-red-600 flex items-center font-semibold">
        <Flame className="w-4 h-4 mr-1" /> Ngày cuối
      </span>
    );
  }

  if (diffDays > 0 && diffDays <= 3) {
    return (
      <span className="text-amber-500 font-semibold">Còn {diffDays} ngày</span>
    );
  }

  return targetDate.toLocaleDateString("vi-VN");
};

function TasksPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const currentTab = searchParams.get("tab") || "list";

  const handleTabChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };
  const [tasks, setTasks] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<string[]>([]);
  const [assigneeFilter, setAssigneeFilter] = useState<string[]>([]);
  const [hideCancelled, setHideCancelled] = useState<boolean>(false);
  const [hidePending, setHidePending] = useState<boolean>(false);
  const [boardTodayOnly, setBoardTodayOnly] = useState(false);
  const [boardIncompleteOnly, setBoardIncompleteOnly] = useState(false);
  const [boardDueThroughToday, setBoardDueThroughToday] = useState(false);

  const uniqueOwners = useMemo(() => {
    const owners = new Map();
    tasks.forEach((t) => {
      if (t.owner && t.owner.id) {
        owners.set(t.owner.id, t.owner.fullName);
      }
    });
    return Array.from(owners.entries());
  }, [tasks]);

  const uniqueAssignees = useMemo(() => {
    const assignees = new Map();
    tasks.forEach((t) => {
      if (t.assignees && Array.isArray(t.assignees)) {
        t.assignees.forEach((a: any) => {
          if (a.user && a.user.id) {
            assignees.set(a.user.id, a.user.fullName);
          }
        });
      }
    });
    return Array.from(assignees.entries());
  }, [tasks]);

  const nonArchivedTasks = useMemo(
    () => tasks.filter((t) => !t.isArchived),
    [tasks],
  );

  const boardTasks = useMemo(() => {
    const today = toYMD(new Date());
    return nonArchivedTasks.filter((task) => {
      if (boardIncompleteOnly && task.status === "COMPLETE") return false;
      const taskDate = task.dueDate ? toYMD(new Date(task.dueDate)) : null;
      const isTodayTask = task.recurrence
        ? occursOn(task.recurrence, today)
        : taskDate === today;
      if (boardDueThroughToday) {
        return (
          isTodayTask ||
          (!task.recurrence &&
            task.status !== "COMPLETE" &&
            taskDate !== null &&
            taskDate < today)
        );
      }
      return !boardTodayOnly || isTodayTask;
    });
  }, [
    nonArchivedTasks,
    boardTodayOnly,
    boardIncompleteOnly,
    boardDueThroughToday,
  ]);

  const filteredTasks = useMemo(() => {
    return nonArchivedTasks.filter((t) => {
      if (statusFilter.length > 0 && !statusFilter.includes(t.status))
        return false;
      if (priorityFilter.length > 0 && !priorityFilter.includes(t.priority))
        return false;
      if (ownerFilter.length > 0 && !ownerFilter.includes(t.owner?.id))
        return false;
      if (assigneeFilter.length > 0) {
        const taskAssigneeIds = t.assignees?.map((a: any) => a.user?.id) || [];
        const hasMatch = assigneeFilter.some((id) =>
          taskAssigneeIds.includes(id),
        );
        if (!hasMatch) return false;
      }
      if (hideCancelled && t.status === "CANCELLED") return false;
      if (hidePending && t.status === "PENDING") return false;
      return true;
    });
  }, [
    nonArchivedTasks,
    statusFilter,
    priorityFilter,
    ownerFilter,
    assigneeFilter,
    hideCancelled,
    hidePending,
  ]);

  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedTasks = filteredTasks.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [
    statusFilter,
    priorityFilter,
    ownerFilter,
    assigneeFilter,
    hideCancelled,
    hidePending,
  ]);

  useEffect(() => {
    fetchTasks();
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setBoardTodayOnly(localStorage.getItem(BOARD_TODAY_ONLY_KEY) === "true");
      setBoardIncompleteOnly(
        localStorage.getItem(BOARD_INCOMPLETE_ONLY_KEY) === "true",
      );
      setBoardDueThroughToday(
        localStorage.getItem(BOARD_DUE_THROUGH_TODAY_KEY) === "true",
      );
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  async function fetchTasks() {
    try {
      const res = await api.get("/tasks");
      setTasks(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="p-8 w-full flex flex-col h-full overflow-hidden">
      <div className="flex justify-between items-center mb-6 shrink-0">
        <h1 className="text-3xl font-bold tracking-tight">Công Việc</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() =>
              window.open(`${getBaseUrl()}/tasks/export`, "_blank")
            }
          >
            Xuất CSV
          </Button>
          <Link href="/tasks/archive">
            <Button variant="outline">Lưu trữ</Button>
          </Link>
          <Link href="/tasks/new">
            <Button>Tạo Công Việc</Button>
          </Link>
        </div>
      </div>

      <Tabs
        value={currentTab}
        onValueChange={handleTabChange}
        className="flex-1 flex flex-col overflow-hidden"
      >
        <div className="mb-4 flex shrink-0 flex-wrap items-center gap-6">
          <TabsList className="self-start">
            <TabsTrigger value="list" className="flex items-center gap-2">
              <LayoutList className="h-4 w-4" />
              Danh sách
            </TabsTrigger>
            <TabsTrigger value="board" className="flex items-center gap-2">
              <KanbanSquare className="h-4 w-4" />
              Bảng Kanban
            </TabsTrigger>
            <TabsTrigger value="calendar" className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4" />
              Lịch
            </TabsTrigger>
          </TabsList>

          {currentTab === "board" && (
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  id="board-today-only"
                  checked={boardTodayOnly}
                  onCheckedChange={(checked) => {
                    setBoardTodayOnly(checked);
                    localStorage.setItem(BOARD_TODAY_ONLY_KEY, String(checked));
                    if (checked) {
                      setBoardDueThroughToday(false);
                      localStorage.setItem(
                        BOARD_DUE_THROUGH_TODAY_KEY,
                        "false",
                      );
                    }
                  }}
                />
                <label
                  htmlFor="board-today-only"
                  className="cursor-pointer whitespace-nowrap text-sm font-medium text-muted-foreground"
                >
                  Chỉ hiện task hôm nay
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="board-incomplete-only"
                  checked={boardIncompleteOnly}
                  onCheckedChange={(checked) => {
                    setBoardIncompleteOnly(checked);
                    localStorage.setItem(
                      BOARD_INCOMPLETE_ONLY_KEY,
                      String(checked),
                    );
                  }}
                />
                <label
                  htmlFor="board-incomplete-only"
                  className="cursor-pointer whitespace-nowrap text-sm font-medium text-muted-foreground"
                >
                  Chỉ hiện task chưa hoàn thành
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="board-due-through-today"
                  checked={boardDueThroughToday}
                  onCheckedChange={(checked) => {
                    setBoardDueThroughToday(checked);
                    localStorage.setItem(
                      BOARD_DUE_THROUGH_TODAY_KEY,
                      String(checked),
                    );
                    if (checked) {
                      setBoardTodayOnly(false);
                      localStorage.setItem(BOARD_TODAY_ONLY_KEY, "false");
                    }
                  }}
                />
                <label
                  htmlFor="board-due-through-today"
                  className="cursor-pointer whitespace-nowrap text-sm font-medium text-muted-foreground"
                >
                  Hôm nay + task chưa xong trước đó
                </label>
              </div>
            </div>
          )}
        </div>

        <TabsContent
          value="list"
          className="flex-1 overflow-hidden m-0 flex flex-col gap-4"
        >
          <div className="flex gap-6 shrink-0 mb-4 items-end">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase">
                Trạng thái
              </label>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-[200px] h-10 justify-between font-normal bg-background"
                    />
                  }
                >
                  <span
                    className={
                      statusFilter.length === 0
                        ? "text-muted-foreground"
                        : "text-foreground"
                    }
                  >
                    {statusFilter.length === 0
                      ? "Tất cả trạng thái"
                      : `Đã chọn ${statusFilter.length} trạng thái`}
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[200px]">
                  {Object.entries(STATUS_MAP).map(([key, label]) => (
                    <DropdownMenuCheckboxItem
                      key={key}
                      checked={statusFilter.includes(key)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setStatusFilter([...statusFilter, key]);
                        } else {
                          setStatusFilter(
                            statusFilter.filter((x) => x !== key),
                          );
                        }
                      }}
                    >
                      {label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase">
                Mức độ ưu tiên
              </label>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-[200px] h-10 justify-between font-normal bg-background"
                    />
                  }
                >
                  <span
                    className={
                      priorityFilter.length === 0
                        ? "text-muted-foreground"
                        : "text-foreground"
                    }
                  >
                    {priorityFilter.length === 0
                      ? "Tất cả mức độ ưu tiên"
                      : `Đã chọn ${priorityFilter.length} ưu tiên`}
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[200px]">
                  {Object.entries(PRIORITY_MAP).map(([key, label]) => (
                    <DropdownMenuCheckboxItem
                      key={key}
                      checked={priorityFilter.includes(key)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setPriorityFilter([...priorityFilter, key]);
                        } else {
                          setPriorityFilter(
                            priorityFilter.filter((x) => x !== key),
                          );
                        }
                      }}
                    >
                      {label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase">
                Người tạo
              </label>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-[200px] h-10 justify-between font-normal bg-background"
                    />
                  }
                >
                  <span
                    className={
                      ownerFilter.length === 0
                        ? "text-muted-foreground"
                        : "text-foreground"
                    }
                  >
                    {ownerFilter.length === 0
                      ? "Tất cả mọi người"
                      : `Đã chọn ${ownerFilter.length} người`}
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[200px]">
                  {uniqueOwners.map(([id, name]) => (
                    <DropdownMenuCheckboxItem
                      key={id}
                      checked={ownerFilter.includes(id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setOwnerFilter([...ownerFilter, id]);
                        } else {
                          setOwnerFilter(ownerFilter.filter((x) => x !== id));
                        }
                      }}
                    >
                      {name as string}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase">
                Người thực hiện
              </label>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-[200px] h-10 justify-between font-normal bg-background"
                    />
                  }
                >
                  <span
                    className={
                      assigneeFilter.length === 0
                        ? "text-muted-foreground"
                        : "text-foreground"
                    }
                  >
                    {assigneeFilter.length === 0
                      ? "Tất cả mọi người"
                      : `Đã chọn ${assigneeFilter.length} người`}
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[200px]">
                  {uniqueAssignees.map(([id, name]) => (
                    <DropdownMenuCheckboxItem
                      key={id}
                      checked={assigneeFilter.includes(id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setAssigneeFilter([...assigneeFilter, id]);
                        } else {
                          setAssigneeFilter(
                            assigneeFilter.filter((x) => x !== id),
                          );
                        }
                      }}
                    >
                      {name as string}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex items-center gap-6 pb-2.5 ml-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="hide-cancelled"
                  checked={hideCancelled}
                  onCheckedChange={setHideCancelled}
                />
                <label
                  htmlFor="hide-cancelled"
                  className="text-sm font-medium text-muted-foreground cursor-pointer whitespace-nowrap"
                >
                  Ẩn task Huỷ
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="hide-pending"
                  checked={hidePending}
                  onCheckedChange={setHidePending}
                />
                <label
                  htmlFor="hide-pending"
                  className="text-sm font-medium text-muted-foreground cursor-pointer whitespace-nowrap"
                >
                  Ẩn task Tạm hoãn
                </label>
              </div>
            </div>
          </div>

          <Card className="overflow-hidden flex-1 flex flex-col border-0 shadow-none bg-transparent">
            <div className="overflow-auto flex-1 border rounded-md">
              <table className="min-w-full divide-y divide-border">
                <thead className="bg-muted/50 sticky top-0 z-10">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase w-[1%] whitespace-nowrap">
                      Mã
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase w-[50%] whitespace-nowrap">
                      Tiêu đề
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      Trạng thái
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      Ưu tiên
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      Due date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      Người tạo
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">
                      Thực hiện
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedTasks.map((task) => {
                    const isComplete = task.status === "COMPLETE";
                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-muted/30 transition-colors even:bg-muted/30"
                      >
                        <td
                          className={`px-6 py-4 whitespace-nowrap text-sm font-normal ${isComplete ? "line-through" : ""}`}
                        >
                          <Link
                            href={`/tasks/${task.id}`}
                            className="text-foreground hover:underline"
                          >
                            {task.code}
                          </Link>
                        </td>
                        <td
                          className={`px-6 py-4 text-sm ${isComplete ? "font-normal line-through" : "font-semibold"}`}
                        >
                          <Link
                            href={`/tasks/${task.id}`}
                            className="text-foreground hover:underline"
                          >
                            {task.title}
                            {task.reminders?.length > 0 && (
                              <Alarm
                                className="w-4 h-4 inline ml-1.5 align-[-2px] text-muted-foreground"
                                aria-label="Có nhắc hẹn"
                              />
                            )}
                          </Link>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {getStatusBadge(task.status)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {getPriorityBadge(task.priority)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                          <div className="space-y-1">
                            {task.recurrence && (
                              <span className="flex items-center gap-1">
                                <ArrowsClockwise className="w-4 h-4" />{" "}
                                {describeRecurrence(task.recurrence)}
                              </span>
                            )}
                            {(task.dueDate || !task.recurrence) &&
                              renderDueDate(task.dueDate, isComplete)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                          {task.owner?.fullName || "N/A"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                          {task.assignees?.length > 0 ? (
                            <div className="flex -space-x-2">
                              {task.assignees.slice(0, 3).map((a: any) => (
                                <Tooltip key={a.id}>
                                  <TooltipTrigger
                                    render={
                                      <Avatar className="w-6 h-6 border-2 border-background">
                                        <AvatarImage
                                          src={a.user?.avatarUrl || ""}
                                          alt={a.user?.fullName}
                                        />
                                        <AvatarFallback className="text-[10px]">
                                          {a.user?.fullName?.[0] || "?"}
                                        </AvatarFallback>
                                      </Avatar>
                                    }
                                  />
                                  <TooltipContent>
                                    {a.user?.fullName || "Người dùng"}
                                  </TooltipContent>
                                </Tooltip>
                              ))}
                              {task.assignees.length > 3 && (
                                <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium border-2 border-background z-10">
                                  +{task.assignees.length - 3}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground/50 italic text-xs">
                              Chưa giao
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTasks.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-8 text-center text-sm text-muted-foreground"
                      >
                        Không có công việc nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredTasks.length > 0 && (
              <div className="flex items-center justify-between shrink-0 pt-3">
                <span className="text-sm text-muted-foreground">
                  {Math.min(currentPage * PAGE_SIZE, filteredTasks.length)}/
                  {filteredTasks.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label="Trang trước"
                  >
                    <CaretLeft className="h-4 w-4" />
                  </Button>
                  {/* ponytail: render all page buttons; add windowing if a workspace ever holds hundreds of tasks */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (p) => (
                      <Button
                        key={p}
                        variant={p === currentPage ? "default" : "outline"}
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={currentPage === totalPages}
                    onClick={() => setPage(currentPage + 1)}
                    aria-label="Trang sau"
                  >
                    <CaretRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent
          value="board"
          className="flex-1 min-h-0 m-0 overflow-auto custom-scrollbar"
        >
          <KanbanBoard tasks={boardTasks} onTaskUpdate={fetchTasks} />
        </TabsContent>

        <TabsContent value="calendar" className="flex-1 min-h-0 m-0">
          <TaskCalendar tasks={tasks} onTaskCreated={fetchTasks} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading tasks...</div>}>
      <TasksPageContent />
    </Suspense>
  );
}
