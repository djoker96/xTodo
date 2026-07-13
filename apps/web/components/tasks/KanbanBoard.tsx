"use client";

import React, { useState, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from "@hello-pangea/dnd";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from "next/link";
import { api } from "@/lib/axios";
import {
  Pencil,
  ArrowsClockwise,
  Trash,
  Alarm,
  DotsSixVertical,
} from "@phosphor-icons/react";
import { describeRecurrence } from "@9chum/shared";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

const STATUS_COLUMNS = [
  { id: "OPEN", title: "Mở", color: "bg-muted" },
  { id: "IN_PROGRESS", title: "Đang làm", color: "bg-blue-500/10" },
  { id: "COMPLETE", title: "Hoàn thành", color: "bg-green-500/10" },
  { id: "PENDING", title: "Tạm hoãn", color: "bg-orange-500/10" },
  { id: "CANCELLED", title: "Huỷ", color: "bg-red-500/10" },
];

const getPriorityColor = (priority: string) => {
  const colors: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-800 border-transparent dark:bg-slate-800 dark:text-slate-100",
    MEDIUM:
      "bg-blue-100 text-blue-800 border-transparent dark:bg-blue-900 dark:text-blue-100",
    HIGH: "bg-orange-100 text-orange-800 border-transparent dark:bg-orange-900 dark:text-orange-100",
    URGENT:
      "bg-red-100 text-red-800 border-transparent dark:bg-red-900 dark:text-red-100",
  };
  return colors[priority] || "";
};

export default function KanbanBoard({
  tasks,
  onTaskUpdate,
}: {
  tasks: any[];
  onTaskUpdate: () => void;
}) {
  const [columns, setColumns] = useState<Record<string, any[]>>({});
  const [isMounted, setIsMounted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<{
    taskId: string;
    sourceColId: string;
    sourceIndex: number;
    title: string;
  } | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const cols: Record<string, any[]> = {};
    STATUS_COLUMNS.forEach((c) => (cols[c.id] = []));
    tasks.forEach((t) => {
      if (cols[t.status]) cols[t.status].push(t);
      else cols["OPEN"]?.push(t); // fallback
    });
    setColumns(cols);
  }, [tasks]);

  useEffect(() => {
    if (celebrationKey === 0) return;
    setShowCelebration(true);
    const timer = setTimeout(() => setShowCelebration(false), 3000);
    return () => clearTimeout(timer);
  }, [celebrationKey]);

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination) return;

    const { source, destination, draggableId } = result;

    // Drop onto the trash box: ask for confirmation before soft-deleting
    if (destination.droppableId === "TRASH") {
      const task = (columns[source.droppableId] || [])[source.index];
      setPendingDelete({
        taskId: draggableId,
        sourceColId: source.droppableId,
        sourceIndex: source.index,
        title: task?.title || "",
      });
      return;
    }

    // Handle same column reordering
    if (source.droppableId === destination.droppableId) {
      if (source.index === destination.index) return;
      const col = Array.from(columns[source.droppableId] || []);
      const [movedTask] = col.splice(source.index, 1);
      col.splice(destination.index, 0, movedTask);
      setColumns({ ...columns, [source.droppableId]: col });
      return;
    }

    const taskId = draggableId;
    const newStatus = destination.droppableId;

    // Optimistic UI update without mutating frozen object
    const sourceCol = Array.from(columns[source.droppableId] || []);
    const destCol = Array.from(columns[destination.droppableId] || []);

    const taskToMove = sourceCol[source.index];
    const movedTask = { ...taskToMove, status: newStatus }; // Shallow copy to avoid mutating frozen prop

    sourceCol.splice(source.index, 1);
    destCol.splice(destination.index, 0, movedTask);

    setColumns({
      ...columns,
      [source.droppableId]: sourceCol,
      [destination.droppableId]: destCol,
    });

    if (newStatus === "COMPLETE") {
      setCelebrationKey((k) => k + 1);
    }

    try {
      await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      onTaskUpdate();
    } catch (err) {
      console.error(err);
      onTaskUpdate(); // revert on fail
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { taskId, sourceColId, sourceIndex } = pendingDelete;
    setPendingDelete(null);

    const sourceCol = Array.from(columns[sourceColId] || []);
    sourceCol.splice(sourceIndex, 1);
    setColumns({ ...columns, [sourceColId]: sourceCol });

    try {
      await api.delete(`/tasks/${taskId}`);
      onTaskUpdate();
    } catch (err) {
      console.error(err);
      onTaskUpdate(); // revert on fail
    }
  };

  if (!isMounted) return null; // fix Next.js hydration issues with dnd

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 pb-4 w-max">
        {STATUS_COLUMNS.map((col) => (
          <div
            key={col.id}
            className={`w-[300px] flex flex-col flex-shrink-0 ${col.id === "COMPLETE" ? "relative" : ""}`}
          >
            <div className="flex items-center justify-between mb-4 px-1 flex-shrink-0">
              <h3 className="font-semibold text-sm tracking-wide uppercase text-muted-foreground">
                {col.title}
              </h3>
              <Badge variant="secondary" className="rounded-full">
                {columns[col.id]?.length || 0}
              </Badge>
            </div>
            <Droppable droppableId={col.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={`flex-1 rounded-[5px] p-4 ${col.color} ${snapshot.isDraggingOver ? "ring-2 ring-primary/50" : ""}`}
                >
                  {columns[col.id]?.map((task, index) => (
                    <Draggable
                      key={task.id}
                      draggableId={task.id}
                      index={index}
                    >
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className={`mb-4 ${snapshot.isDragging ? "opacity-70" : ""}`}
                        >
                          <Card className="p-2 rounded-[5px] cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow flex flex-col gap-3">
                            <div className="flex justify-between items-start">
                              <div className="flex items-center gap-1">
                                <DotsSixVertical
                                  className="h-4 w-4 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <Link
                                  href={`/tasks/${task.id}`}
                                  className="text-xs font-semibold text-[#999] hover:underline"
                                >
                                  {task.code}
                                </Link>
                                {task.recurrence && (
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <ArrowsClockwise
                                          className="w-3.5 h-3.5 text-blue-500"
                                          aria-label="Đang bật chế độ lặp lại"
                                        />
                                      }
                                    />
                                    <TooltipContent>
                                      Lặp lại:{" "}
                                      {describeRecurrence(task.recurrence)}
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                {task.reminders?.length > 0 && (
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <Alarm
                                          className="w-3.5 h-3.5 text-orange-500"
                                          aria-label="Đang bật nhắc hẹn"
                                        />
                                      }
                                    />
                                    <TooltipContent>
                                      Đang bật nhắc hẹn
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                              <Badge
                                variant="outline"
                                className={`rounded-full text-[9px] uppercase ${getPriorityColor(task.priority)}`}
                              >
                                {task.priority === "LOW"
                                  ? "Thấp"
                                  : task.priority === "MEDIUM"
                                    ? "Trung bình"
                                    : task.priority === "HIGH"
                                      ? "Cao"
                                      : task.priority === "URGENT"
                                        ? "Khẩn cấp"
                                        : task.priority}
                              </Badge>
                            </div>
                            <h4 className="text-sm font-medium leading-tight line-clamp-2">
                              {task.title}
                            </h4>
                            <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                              <div className="flex items-center">
                                {task.assignees?.length > 0 ? (
                                  <div className="flex -space-x-2 overflow-hidden">
                                    {task.assignees.map((assignee: any) => (
                                      <Tooltip key={assignee.user.id}>
                                        <TooltipTrigger
                                          render={
                                            <Avatar className="inline-block h-6 w-6 rounded-full ring-2 ring-background">
                                              <AvatarImage
                                                src={
                                                  assignee.user.avatarUrl || ""
                                                }
                                                alt={assignee.user.fullName}
                                              />
                                              <AvatarFallback className="text-[10px]">
                                                {assignee.user.fullName.charAt(
                                                  0,
                                                )}
                                              </AvatarFallback>
                                            </Avatar>
                                          }
                                        />
                                        <TooltipContent>
                                          {assignee.user.fullName}
                                        </TooltipContent>
                                      </Tooltip>
                                    ))}
                                  </div>
                                ) : task.owner ? (
                                  <div className="flex items-center gap-[6px]">
                                    <span className="text-[10px] text-muted-foreground">
                                      Người tạo
                                    </span>
                                    <Tooltip>
                                      <TooltipTrigger
                                        render={
                                          <Avatar className="inline-block h-6 w-6 rounded-full ring-2 ring-background">
                                            <AvatarImage
                                              src={task.owner.avatarUrl || ""}
                                              alt={task.owner.fullName}
                                            />
                                            <AvatarFallback className="text-[10px]">
                                              {task.owner.fullName.charAt(0)}
                                            </AvatarFallback>
                                          </Avatar>
                                        }
                                      />
                                      <TooltipContent>
                                        {task.owner.fullName}
                                      </TooltipContent>
                                    </Tooltip>
                                  </div>
                                ) : (
                                  <span className="italic">Chưa giao</span>
                                )}
                              </div>
                              <Link href={`/tasks/${task.id}`}>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </div>
                          </Card>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
            {col.id === "COMPLETE" && showCelebration && (
              <div className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center">
                <div className="w-120 h-120">
                  <DotLottieReact
                    key={`c1-${celebrationKey}`}
                    src="/Celebration.lottie"
                    autoplay
                  />
                </div>
                <div className="w-120 h-120 -ml-30">
                  <DotLottieReact
                    key={`c2-${celebrationKey}`}
                    src="/Celebration2.lottie"
                    autoplay
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <Droppable droppableId="TRASH">
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`fixed bottom-6 right-6 z-50 w-[100px] h-[100px] rounded-[5px] border-2 border-dashed border-destructive bg-destructive/20 flex flex-col items-center justify-center gap-1 text-destructive transition-opacity ${snapshot.isDraggingOver ? "opacity-100" : "opacity-50"}`}
          >
            <Trash className="w-8 h-8" />
            <span className="text-[10px] font-medium">Xoá</span>
            <div className="hidden">{provided.placeholder}</div>
          </div>
        )}
      </Droppable>

      <Dialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá công việc</DialogTitle>
            <DialogDescription>
              Bạn có chắc chắn muốn xoá công việc &quot;{pendingDelete?.title}
              &quot; không?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Huỷ
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Xoá
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DragDropContext>
  );
}
