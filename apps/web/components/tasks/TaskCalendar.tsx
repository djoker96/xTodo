"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";
import { vi } from "date-fns/locale";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  CaretLeft,
  CaretRight,
  Plus,
  ArrowsClockwise,
  Alarm,
} from "@phosphor-icons/react";
import { occursOn, toYMD } from "@9chum/shared";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import TaskForm from "@/components/tasks/TaskForm";

export default function TaskCalendar({
  tasks,
  onTaskCreated,
}: {
  tasks: any[];
  onTaskCreated?: () => void;
}) {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState(new Date());

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedDateForNewTask, setSelectedDateForNewTask] = useState("");

  // Navigation
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const goToday = () => setCurrentDate(new Date());

  // Generate calendar grid days
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: startDate, end: endDate });

  const weekDays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

  const handleSelectTask = (taskId: string) => {
    router.push(`/tasks/${taskId}`);
  };

  const handleCreateTask = (day: Date, e: React.MouseEvent) => {
    e.stopPropagation();
    const dateStr = format(day, "yyyy-MM-dd");
    setSelectedDateForNewTask(dateStr);
    setIsCreateModalOpen(true);
  };

  return (
    <div className="h-[600px] w-full flex flex-col bg-background border rounded-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goToday}>
            Hôm nay
          </Button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={prevMonth}>
              <CaretLeft className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={nextMonth}>
              <CaretRight className="w-5 h-5" />
            </Button>
          </div>
        </div>
        <h2 className="text-lg font-semibold capitalize">
          {format(currentDate, "MMMM yyyy", { locale: vi })}
        </h2>
      </div>

      {/* Grid */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="grid grid-cols-7 border-b bg-muted/30">
          {weekDays.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-sm font-semibold text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="flex-1 grid grid-cols-7 grid-rows-5 bg-border gap-px">
          <TooltipProvider delay={0}>
            {days.map((day, idx) => {
              const dayTasks = tasks.filter((t) =>
                t.recurrence
                  ? occursOn(t.recurrence, toYMD(day)) // task lặp: hiện ở mọi ngày lặp (ảo, cùng 1 task)
                  : t.dueDate && isSameDay(new Date(t.dueDate), day),
              );
              const isToday = isSameDay(day, new Date());
              const inMonth = isSameMonth(day, currentDate);

              return (
                <div
                  key={idx}
                  className={`group bg-background flex flex-col min-h-0 ${!inMonth ? "opacity-50" : ""}`}
                >
                  <div className="flex justify-between p-1 items-start">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Thêm công việc"
                      onClick={(e) => handleCreateTask(day, e)}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                    <div
                      className={`text-xs w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-primary text-primary-foreground font-bold" : "text-muted-foreground"}`}
                    >
                      {format(day, "d")}
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-1 flex flex-col gap-1 custom-scrollbar">
                    {dayTasks.map((task) => {
                      const getTaskStatusColor = (status: string) => {
                        switch (status) {
                          case "IN_PROGRESS":
                            return "bg-blue-500/20 text-blue-900 dark:bg-blue-500/20 dark:text-blue-100 border-blue-500/30";
                          case "PENDING":
                            return "bg-orange-500/20 text-orange-900 dark:bg-orange-500/20 dark:text-orange-100 border-orange-500/30";
                          case "CANCELLED":
                            return "bg-red-500/20 text-red-900 dark:bg-red-500/20 dark:text-red-100 border-red-500/30";
                          case "COMPLETE":
                            return "bg-muted/50 text-foreground border-border line-through opacity-70";
                          case "OPEN":
                          default:
                            return "bg-muted/50 text-foreground border-border";
                        }
                      };
                      return (
                        <Tooltip key={task.id}>
                          <TooltipTrigger
                            render={
                              <div
                                onClick={() => handleSelectTask(task.id)}
                                className={`w-full truncate text-[11px] cursor-pointer border rounded-[4px] px-1.5 py-0.5 hover:opacity-80 transition-opacity shrink-0 ${getTaskStatusColor(task.status)}`}
                              >
                                {task.recurrence && (
                                  <ArrowsClockwise className="w-3 h-3 inline mr-0.5 align-[-1px]" />
                                )}
                                {task.reminders?.length > 0 && (
                                  <Alarm className="w-3 h-3 inline mr-0.5 align-[-1px]" />
                                )}
                                {task.code}: {task.title}
                              </div>
                            }
                          />
                          <TooltipContent
                            side="top"
                            className="z-[100] max-w-sm whitespace-normal"
                          >
                            <p className="font-semibold">{task.code}</p>
                            <p>{task.title}</p>
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </TooltipProvider>
        </div>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: hsl(var(--border));
          border-radius: 4px;
        }
      `}</style>
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="w-auto max-w-none sm:max-w-none max-h-[90vh] overflow-y-auto p-[40px]">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">
              Tạo Công Việc Mới
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 min-w-[600px]">
            <TaskForm
              defaultDueDate={selectedDateForNewTask}
              isModal={true}
              onSuccess={() => {
                setIsCreateModalOpen(false);
                // Client-side data is fetched in an effect on the parent; router.refresh()
                // only re-runs server components and would not reload the task list.
                onTaskCreated?.();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
