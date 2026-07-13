"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/axios";
import Link from "next/link";
import { useAuthStore } from "@/lib/auth-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function TrashPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const { user } = useAuthStore();

  useEffect(() => {
    fetchTasks();
  }, []);

  async function fetchTasks() {
    try {
      const res = await api.get("/tasks/trash");
      setTasks(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  const handleRestore = async (id: string) => {
    try {
      await api.post(`/tasks/${id}/restore`);
      setTasks(tasks.filter((t) => t.id !== id));
    } catch (err) {
      console.error("Failed to restore task", err);
    }
  };

  const handleHardDelete = async (id: string) => {
    if (
      !confirm(
        "Bạn có chắc chắn muốn xóa vĩnh viễn công việc này không? Hành động này không thể hoàn tác.",
      )
    ) {
      return;
    }
    try {
      await api.delete(`/tasks/${id}/hard`);
      setTasks(tasks.filter((t) => t.id !== id));
    } catch (err) {
      console.error("Failed to permanently delete task", err);
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-destructive">Thùng rác</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Công việc đã xóa</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Tiêu đề</TableHead>
                  <TableHead>Đã xóa lúc</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium text-primary hover:underline">
                      <Link href={`/tasks/${task.id}`}>{task.code}</Link>
                    </TableCell>
                    <TableCell>{task.title}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {task.deletedAt
                        ? new Date(task.deletedAt).toLocaleString()
                        : ""}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRestore(task.id)}
                      >
                        Khôi phục
                      </Button>
                      {user?.role === "ADMIN" && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleHardDelete(task.id)}
                        >
                          Xóa vĩnh viễn
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {tasks.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Thùng rác trống.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
