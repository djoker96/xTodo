"use client";

import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { CalendarBlank as CalendarIcon } from "@phosphor-icons/react";
import * as React from "react";

export function DatePicker({
  date,
  setDate,
  className,
}: {
  date?: string | Date | null;
  setDate: (date: string) => void;
  className?: string;
}) {
  const parsedDate = React.useMemo(() => {
    if (!date) return undefined;
    return typeof date === "string" ? new Date(date) : date;
  }, [date]);

  const handleSelect = (selectedDate: Date | undefined) => {
    if (selectedDate) {
      // Convert to local YYYY-MM-DD to avoid timezone shifting
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, "0");
      const day = String(selectedDate.getDate()).padStart(2, "0");
      setDate(`${year}-${month}-${day}`);
    } else {
      setDate("");
    }
  };

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className={cn(
          buttonVariants({ variant: "outline" }),
          "w-full justify-start text-left font-normal",
          !parsedDate && "text-muted-foreground",
          className,
        )}
      >
        <CalendarIcon className="mr-2 h-4 w-4" />
        {parsedDate ? (
          format(parsedDate, "dd 'thg' MM, yyyy", { locale: vi })
        ) : (
          <span>Chọn ngày</span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={parsedDate}
          onSelect={handleSelect}
          autoFocus
          locale={vi}
        />
      </PopoverContent>
    </Popover>
  );
}
