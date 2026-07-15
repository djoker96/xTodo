"use client";

import { useState, useEffect, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/lib/auth-store";
import { useNotifications } from "@/lib/useNotifications";
import { formatNotifyTime } from "@/lib/formatNotifyTime";
import { io } from "socket.io-client";
import { api, getSocketUrl } from "@/lib/axios";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  House,
  ClipboardText,
  Trash,
  Users,
  ChatTeardropText,
  Gear,
  SignOut,
  MagnifyingGlass,
  Bell,
  File,
  Calendar,
  Columns,
  ListDashes,
  Alarm,
  Buildings,
} from "@phosphor-icons/react";
import { ModeToggle } from "@/components/mode-toggle";

function SidebarLinks({ pathname }: { pathname: string }) {
  const searchParams = useSearchParams();
  const { user } = useAuthStore();
  const isTasksSection =
    pathname.startsWith("/tasks") && !pathname.startsWith("/tasks/trash");
  const isTasksList =
    isTasksSection &&
    !["board", "calendar"].includes(searchParams.get("tab") ?? "");

  return (
    <div className="flex-1 py-6 px-4 space-y-2">
      <Link
        href="/"
        className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname === "/" ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
      >
        <House className="w-5 h-5" />
        <span>Tổng quan</span>
      </Link>

      <div role="separator" className="border-t" />

      <div>
        <Link
          href="/tasks?tab=list"
          className="flex items-center space-x-3 px-4 py-3 rounded-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ClipboardText className="w-5 h-5" />
          <span>Công việc</span>
        </Link>

        <div
          className="ml-6 border-l pl-2 space-y-1"
          data-testid="tasks-submenu"
        >
          <Link
            href="/tasks?tab=list"
            className={`flex items-center gap-3 px-3 py-2 rounded-[10px] text-sm transition-colors ${isTasksList ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            <ListDashes className="w-4 h-4" />
            <span>Danh sách Task</span>
          </Link>

          <Link
            href="/tasks?tab=board"
            className={`flex items-center gap-3 px-3 py-2 rounded-[10px] text-sm transition-colors ${pathname === "/tasks" && searchParams.get("tab") === "board" ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            <Columns className="w-4 h-4" />
            <span>Bảng Kanban</span>
          </Link>

          <Link
            href="/tasks?tab=calendar"
            className={`flex items-center gap-3 px-3 py-2 rounded-[10px] text-sm transition-colors ${pathname === "/tasks" && searchParams.get("tab") === "calendar" ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            <Calendar className="w-4 h-4" />
            <span>Lịch</span>
          </Link>
        </div>
      </div>

      <div role="separator" className="border-t" />

      <Link
        href="/reminders"
        className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname.startsWith("/reminders") ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
      >
        <Alarm className="w-5 h-5" />
        <span>Nhắc hẹn</span>
      </Link>

      <Link
        href="/chat"
        className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname.startsWith("/chat") ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
      >
        <ChatTeardropText className="w-5 h-5" />
        <span>Chat</span>
      </Link>

      <Link
        href="/employees"
        className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname.startsWith("/employees") ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
      >
        <Users className="w-5 h-5" />
        <span>Nhân viên</span>
      </Link>

      <div role="separator" className="border-t" />

      <Link
        href="/files"
        className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname.startsWith("/files") ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
      >
        <File className="w-5 h-5" />
        <span>Tệp tin</span>
      </Link>

      <Link
        href="/tasks/trash"
        className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname.startsWith("/tasks/trash") ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
      >
        <Trash className="w-5 h-5" />
        <span>Thùng rác</span>
      </Link>

      {user?.role === "ADMIN" && (
        <>
          <Link
            href="/admin/users"
            className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname === "/admin/users" ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            <Users className="w-5 h-5" />
            <span>Quản Lý Người Dùng</span>
          </Link>

          <Link
            href="/settings/company"
            className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname === "/settings/company" ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            <Gear className="w-5 h-5" />
            <span>Cài Đặt Công Ty</span>
          </Link>
        </>
      )}

      {user?.isSuperAdmin && (
        <Link
          href="/superadmin"
          className={`flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${pathname.startsWith("/superadmin") ? "bg-[#e5e5e5] text-[#737373]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
        >
          <Buildings className="w-5 h-5" />
          <span>Quản Lý Công Ty</span>
        </Link>
      )}
    </div>
  );
}

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearAuth } = useAuthStore();
  const {
    notifications,
    unreadCount,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    addNotification,
  } = useNotifications();

  useEffect(() => {
    if (user?.mustChangePassword && pathname !== "/settings/profile") {
      router.replace("/settings/profile");
    }
  }, [pathname, router, user?.mustChangePassword]);

  // Global Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    users: any[];
    tasks: any[];
    chat: any[];
  } | null>(null);
  const [showSearch, setShowSearch] = useState(false);

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (!user || user.mustChangePassword) return;

    fetchNotifications();

    const newSocket = io(getSocketUrl(), {
      withCredentials: true,
    });
    newSocket.on("newNotification", (notif) => {
      addNotification(notif);
    });

    return () => {
      newSocket.close();
    };
  }, [user]);

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      console.error("Failed to logout on server", err);
    }
    clearAuth();
    window.location.href = "/login";
  };

  const handleNotificationClick = (n: any) => {
    markAsRead(n.id);
    if (n.targetUrl) {
      router.push(n.targetUrl);
    }
  };

  const handleGlobalSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (q.length < 2) {
      setSearchResults(null);
      setShowSearch(false);
      return;
    }
    try {
      const res = await api.get(`/search?q=${encodeURIComponent(q)}`);
      setSearchResults(res.data);
      setShowSearch(true);
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden text-foreground">
      {/* Global Sidebar */}
      <div className="w-64 bg-muted/20 border-r flex flex-col text-foreground">
        <div className="h-16 flex items-center px-6 border-b">
          {user?.organization?.logoUrl ? (
            <img
              src={user.organization.logoUrl}
              alt="Logo công ty"
              style={{ height: "40px", width: "auto" }}
            />
          ) : (
            <img
              src="/xtodo-logo.png"
              alt="xTodo"
              style={{ height: "40px", width: "auto" }}
            />
          )}
        </div>

        <Suspense
          fallback={
            <div className="flex-1 py-6 px-4 space-y-2">Loading...</div>
          }
        >
          <SidebarLinks pathname={pathname} />
        </Suspense>

        <div className="p-4 border-t">
          <div className="flex items-center justify-between">
            <Link
              href="/settings/profile"
              className="flex items-center space-x-3 truncate hover:opacity-80 transition-opacity"
            >
              <Avatar className="w-8 h-8 rounded-full border shadow-sm">
                <AvatarImage src={user?.avatarUrl} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {user?.fullName?.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="truncate">
                <p className="text-sm font-medium truncate text-foreground">
                  {user?.fullName}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.role}
                </p>
              </div>
            </Link>
            <div className="flex space-x-1">
              <ModeToggle />
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                title="Đăng xuất"
              >
                <SignOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Global Header */}
        <header className="h-16 bg-background border-b flex items-center justify-between px-6 z-20">
          <div className="flex-1 max-w-xl relative">
            <div className="relative">
              <MagnifyingGlass className="absolute left-3 top-2.5 w-5 h-5 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Tìm kiếm công việc, người dùng, tin nhắn..."
                value={searchQuery}
                onChange={handleGlobalSearch}
                onFocus={() => {
                  if (searchQuery.length >= 2) setShowSearch(true);
                }}
                className="w-full pl-10 bg-muted/50 border-transparent shadow-none focus-visible:ring-1 focus-visible:bg-background focus-visible:border-primary"
              />
            </div>

            {showSearch && searchResults && (
              <div className="absolute top-full mt-2 w-full bg-popover text-popover-foreground border rounded-md shadow-md overflow-hidden z-50">
                <div className="max-h-96 overflow-y-auto p-2">
                  {searchResults.tasks.length > 0 && (
                    <div className="mb-2">
                      <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 px-2">
                        Công Việc
                      </div>
                      {searchResults.tasks.map((t) => (
                        <Link
                          key={t.id}
                          href={`/tasks/${t.id}`}
                          onClick={() => setShowSearch(false)}
                          className="block px-3 py-2 rounded-sm hover:bg-accent hover:text-accent-foreground"
                        >
                          <div className="text-sm font-medium">
                            {t.code} - {t.title}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Trạng thái: {t.status}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  {searchResults.users.length > 0 && (
                    <div className="mb-2">
                      <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 px-2">
                        Người Dùng
                      </div>
                      {searchResults.users.map((u) => (
                        <div
                          key={u.id}
                          className="block px-3 py-2 rounded-sm hover:bg-accent hover:text-accent-foreground"
                        >
                          <div className="text-sm font-medium">
                            {u.fullName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {u.email}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.chat.length > 0 && (
                    <div className="mb-2">
                      <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 px-2">
                        Tin Nhắn
                      </div>
                      {searchResults.chat.map((c) => (
                        <Link
                          key={c.id}
                          href={`/chat?thread=${c.thread.id}`}
                          onClick={() => setShowSearch(false)}
                          className="block px-3 py-2 rounded-sm hover:bg-accent hover:text-accent-foreground"
                        >
                          <div className="text-sm font-medium line-clamp-1">
                            {c.contentText}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            trong {c.thread.title} bởi {c.user.fullName}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  {searchResults.tasks.length === 0 &&
                    searchResults.users.length === 0 &&
                    searchResults.chat.length === 0 && (
                      <div className="p-4 text-center text-sm text-muted-foreground">
                        Không tìm thấy kết quả nào cho &quot;{searchQuery}&quot;
                      </div>
                    )}
                </div>
              </div>
            )}
          </div>

          <div className="relative ml-4">
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-[color,box-shadow] disabled:pointer-events-none disabled:opacity-50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive hover:bg-accent hover:text-accent-foreground h-9 w-9 relative rounded-full">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <Badge
                    variant="destructive"
                    className="absolute -top-1 -right-1 min-w-[1.25rem] bg-red-600 px-1 text-[12px] text-white dark:bg-red-600"
                  >
                    {unreadCount}
                  </Badge>
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <div className="flex items-center justify-between px-4 py-2">
                  {/* Không dùng DropdownMenuLabel: base-ui GroupLabel bắt buộc nằm trong Menu.Group — crash khi mở */}
                  <span className="text-xs text-muted-foreground">
                    Thông Báo
                  </span>
                  {unreadCount > 0 && (
                    <Button
                      variant="link"
                      size="sm"
                      onClick={markAllAsRead}
                      className="h-auto p-0 text-xs"
                    >
                      Đánh dấu tất cả đã đọc
                    </Button>
                  )}
                </div>
                <DropdownMenuSeparator />
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-muted-foreground text-sm">
                      Không có thông báo
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <DropdownMenuItem
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={`p-4 flex flex-col items-start cursor-pointer border-b last:border-0 rounded-none ${n.isRead ? "opacity-70" : "bg-muted/50 font-medium"}`}
                      >
                        <div className="flex items-start justify-between w-full">
                          <p className="text-sm">{n.title}</p>
                          {!n.isRead && (
                            <span className="w-2 h-2 bg-blue-600 rounded-full mt-1 shrink-0 ml-2"></span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {n.content}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-2">
                          {formatNotifyTime(n.createdAt)}
                        </p>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-muted/10">{children}</main>
      </div>
    </div>
  );
}
