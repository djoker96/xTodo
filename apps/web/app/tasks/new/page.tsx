"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import TaskForm from "@/components/tasks/TaskForm";

function NewTaskFormWrapper() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dueDate = searchParams.get("dueDate") || "";

  return (
    <div className="p-8 w-full mx-auto">
      <TaskForm
        defaultDueDate={dueDate}
        onSuccess={() => router.push("/tasks")}
      />
    </div>
  );
}

export default function NewTaskPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <NewTaskFormWrapper />
    </Suspense>
  );
}
