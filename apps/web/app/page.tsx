"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/axios";
import Link from "next/link";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// % label drawn inside each donut slice (white on the colored band)
const renderSliceLabel = ({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
}: any) => {
  if ((percent ?? 0) < 0.08) return null;
  const RAD = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) / 2;
  const x = cx + r * Math.cos(-midAngle * RAD);
  const y = cy + r * Math.sin(-midAngle * RAD);
  return (
    <text
      x={x}
      y={y}
      fill="#fff"
      textAnchor="middle"
      dominantBaseline="central"
      style={{ fontSize: 12, fontWeight: 600 }}
    >
      {Math.round((percent ?? 0) * 100)}%
    </text>
  );
};

export default function Home() {
  const { user } = useAuthStore();
  const [userSummary, setUserSummary] = useState<any>(null);
  const [adminSummary, setAdminSummary] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchSummary();
    } else {
      // Try to restore session if cookie exists but state is empty
      api
        .get("/auth/me")
        .then((res) => {
          if (res.data) {
            useAuthStore.getState().setUser(res.data);
          }
        })
        .catch(() => {
          // If auth fails, axios interceptor will handle the logout and redirect
        });
    }
  }, [user]);

  async function fetchSummary() {
    try {
      setLoading(true);
      const userRes = await api.get("/dashboard/summary");
      setUserSummary(userRes.data);

      if (user?.role === "ADMIN" || user?.role === "MANAGER") {
        const adminRes = await api.get("/dashboard/admin/summary");
        setAdminSummary(adminRes.data);

        if (user?.role === "ADMIN") {
          const auditRes = await api.get("/dashboard/admin/audit-logs");
          setAuditLogs(auditRes.data);
        }
      }
    } catch (error) {
      console.error("Failed to fetch dashboard summary", error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-muted-foreground">
        Đang tải bảng điều khiển...
      </div>
    );
  }

  const renderUserDashboard = () => {
    if (!userSummary) return null;
    const { overview, recentActivity } = userSummary;

    const pieData = [
      { name: "Cần làm", value: overview.tasksTodo, color: "#f59e0b" },
      { name: "Đang xử lý", value: overview.tasksInProgress, color: "#3b82f6" },
      { name: "Hoàn thành", value: overview.tasksDone, color: "#22c55e" },
    ].filter((d) => d.value > 0);
    const totalTasks = pieData.reduce((sum, d) => sum + d.value, 0);

    return (
      <div className="space-y-8">
        <h2 className="text-2xl font-bold tracking-tight">
          Bảng Điều Khiển Của Tôi
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Công Việc Được Giao
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-foreground">
                {overview.totalTasks}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Công Việc Hoàn Thành
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-green-500">
                {overview.tasksDone}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Không Gian Làm Việc
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-blue-500">
                {overview.workspaces}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Tiến Độ Công Việc</CardTitle>
            </CardHeader>
            <CardContent className="h-[300px]">
              {pieData.length > 0 ? (
                <div className="flex flex-col h-full">
                  <div className="relative flex-1 min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={65}
                          outerRadius={95}
                          paddingAngle={pieData.length > 1 ? 3 : 0}
                          dataKey="value"
                          labelLine={false}
                          label={renderSliceLabel}
                        >
                          {pieData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={entry.color}
                              stroke="var(--background)"
                              strokeWidth={2}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: any, name: any) => [
                            `${value} công việc`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-3xl font-bold text-foreground leading-none">
                        {totalTasks}
                      </span>
                      <span className="text-xs text-muted-foreground mt-1">
                        công việc
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 pt-3">
                    {pieData.map((d) => (
                      <div
                        key={d.name}
                        className="flex items-center gap-1.5 text-sm"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: d.color }}
                        />
                        <span className="text-muted-foreground">{d.name}</span>
                        <span className="font-semibold text-foreground">
                          {d.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  Không có dữ liệu
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Hoạt Động Gần Đây</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActivity?.map((log: any) => (
                  <div
                    key={log.id}
                    className="flex flex-col space-y-1 pb-4 border-b last:border-0"
                  >
                    <div className="text-sm">
                      <span className="font-semibold text-foreground">
                        {log.action}
                      </span>{" "}
                      - {log.task?.title}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(log.createdAt), "PPpp")}
                    </div>
                  </div>
                ))}
                {recentActivity?.length === 0 && (
                  <div className="text-muted-foreground text-sm">
                    Không có hoạt động gần đây
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  const renderAdminDashboard = () => {
    if (!adminSummary) return null;
    const { systemOverview, tasksByStatus } = adminSummary;

    const barData = tasksByStatus.map((t: any) => ({
      name: t.status,
      count: t._count.status,
    }));

    return (
      <div className="space-y-8 mt-12 border-t pt-8">
        <h2 className="text-2xl font-bold tracking-tight text-primary">
          Tổng Quan Hệ Thống (Admin)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Tổng Người Dùng
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">
                {systemOverview.totalUsers}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Không Gian Làm Việc
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">
                {systemOverview.totalWorkspaces}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Tổng Công Việc
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">
                {systemOverview.totalTasks}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Tin Nhắn
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">
                {systemOverview.totalMessages}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Công Việc Theo Trạng Thái</CardTitle>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {user?.role === "ADMIN" && (
            <Card>
              <CardHeader>
                <CardTitle>Lịch Sử Hoạt Động (100 Gần Nhất)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-[300px] overflow-y-auto">
                  {auditLogs.map((log: any) => (
                    <div
                      key={log.id}
                      className="flex flex-col space-y-1 pb-4 border-b last:border-0 text-sm"
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="font-semibold text-foreground break-all">
                          {log.action}
                        </div>
                        <div className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(log.createdAt), "MM/dd HH:mm:ss")}
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Người dùng: {log.user?.email || "Ẩn danh"} | IP:{" "}
                        {log.ipAddress}
                      </div>
                    </div>
                  ))}
                  {auditLogs.length === 0 && (
                    <div className="text-muted-foreground text-sm">
                      Không có lịch sử hoạt động
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-8 space-y-8 w-full max-w-7xl mx-auto">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Bảng Điều Khiển
          </h1>
          <p className="text-muted-foreground mt-1">
            Chào mừng quay trở lại, {user?.fullName}!
          </p>
        </div>
        <Link href="/tasks/new">
          <Button>+ Việc Mới</Button>
        </Link>
      </div>

      {renderUserDashboard()}
      {(user?.role === "ADMIN" || user?.role === "MANAGER") &&
        renderAdminDashboard()}
    </div>
  );
}
