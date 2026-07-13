"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/axios";
import { useAuthStore } from "@/lib/auth-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatePicker } from "@/components/date-picker/date-picker";
import { Key, Pencil, Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";

const ROLE_MAP: Record<string, string> = {
  ADMIN: "Quản trị",
  MANAGER: "Quản lý",
  USER: "Nhân viên",
};
const STATUS_MAP: Record<string, string> = {
  ACTIVE: "Hoạt động",
  INACTIVE: "Vô hiệu",
};

export default function UsersPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [users, setUsers] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("USER");
  const [status, setStatus] = useState("ACTIVE");
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newRole, setNewRole] = useState("USER");
  const [newDateOfBirth, setNewDateOfBirth] = useState("");
  const [newJoinDate, setNewJoinDate] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    try {
      const res = await api.get("/users");
      setUsers(res.data);
    } catch (error) {
      console.error("Failed to fetch users", error);
    }
  }

  const openCreate = () => {
    setNewEmail("");
    setNewFullName("");
    setNewRole("USER");
    setNewDateOfBirth("");
    setNewJoinDate("");
    setNewPassword("");
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await api.post("/users", {
        email: newEmail.trim(),
        fullName: newFullName.trim(),
        role: newRole,
        dateOfBirth: newDateOfBirth || null,
        joinDate: newJoinDate || null,
        password: newPassword || undefined,
      });
      toast.success("Tạo người dùng thành công");
      if (res.data.temporaryPassword) {
        window.prompt(
          "Sao chép mật khẩu tạm thời và gửi cho người dùng:",
          res.data.temporaryPassword,
        );
      }
      setCreateOpen(false);
      fetchUsers();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Tạo người dùng thất bại");
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (user: any) => {
    setEditing(user);
    setFullName(user.fullName);
    setRole(user.role);
    setStatus(user.status);
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await api.put(`/users/${editing.id}`, { fullName, role, status });
      toast.success("Cập nhật người dùng thành công");
      setEditing(null);
      fetchUsers();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Cập nhật thất bại");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (user: any) => {
    if (
      !confirm(
        `Tạo mật khẩu tạm thời mới cho "${user.fullName}"? Người dùng sẽ phải đổi mật khẩu khi đăng nhập lần sau.`,
      )
    ) {
      return;
    }
    try {
      const res = await api.put(`/users/${user.id}/reset-password`);
      toast.success("Đã tạo mật khẩu tạm thời mới");
      window.prompt(
        "Sao chép mật khẩu tạm thời và gửi cho người dùng:",
        res.data.temporaryPassword,
      );
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Đặt lại mật khẩu thất bại",
      );
    }
  };

  const handleDelete = async (user: any) => {
    if (
      !confirm(
        `Vô hiệu hoá tài khoản "${user.fullName}"? Người dùng sẽ không thể đăng nhập.`,
      )
    ) {
      return;
    }
    try {
      await api.delete(`/users/${user.id}`);
      toast.success("Đã vô hiệu hoá người dùng");
      fetchUsers();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Xoá thất bại");
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "ADMIN":
        return "destructive";
      case "MANAGER":
        return "default";
      default:
        return "secondary";
    }
  };

  return (
    <div className="p-8">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-2xl font-bold">
            Quản Lý Người Dùng
          </CardTitle>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" />
            Thêm người dùng
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Tên</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const isSelf = currentUser?.id === user.id;
                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        {user.email}
                      </TableCell>
                      <TableCell>{user.fullName}</TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(user.role)}>
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            user.status === "ACTIVE" ? "default" : "secondary"
                          }
                        >
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Sửa"
                            onClick={() => openEdit(user)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              isSelf
                                ? "Không thể tự đặt lại mật khẩu"
                                : "Đặt lại mật khẩu"
                            }
                            disabled={isSelf}
                            onClick={() => handleResetPassword(user)}
                          >
                            <Key className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              isSelf
                                ? "Không thể xoá chính mình"
                                : "Vô hiệu hoá"
                            }
                            disabled={isSelf || user.status !== "ACTIVE"}
                            onClick={() => handleDelete(user)}
                          >
                            <Trash className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {users.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center h-24 text-muted-foreground"
                    >
                      Không tìm thấy người dùng nào.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sửa người dùng</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={editing?.email || ""} disabled />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fullName">Tên</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Vai trò</Label>
              <Select
                value={role}
                onValueChange={(val) => setRole(val || "USER")}
                disabled={currentUser?.id === editing?.id}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{ROLE_MAP[role]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Quản trị</SelectItem>
                  <SelectItem value="MANAGER">Quản lý</SelectItem>
                  <SelectItem value="USER">Nhân viên</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Trạng thái</Label>
              <Select
                value={status}
                onValueChange={(val) => setStatus(val || "ACTIVE")}
                disabled={currentUser?.id === editing?.id}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{STATUS_MAP[status]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Hoạt động</SelectItem>
                  <SelectItem value="INACTIVE">Vô hiệu</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Huỷ
            </Button>
            <Button onClick={saveEdit} disabled={saving || !fullName.trim()}>
              {saving ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thêm người dùng</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="newEmail">Email</Label>
              <Input
                id="newEmail"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newFullName">Họ tên</Label>
              <Input
                id="newFullName"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Vai trò</Label>
              <Select
                value={newRole}
                onValueChange={(val) => setNewRole(val || "USER")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{ROLE_MAP[newRole]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Quản trị</SelectItem>
                  <SelectItem value="MANAGER">Quản lý</SelectItem>
                  <SelectItem value="USER">Nhân viên</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Ngày sinh</Label>
              <DatePicker date={newDateOfBirth} setDate={setNewDateOfBirth} />
            </div>
            <div className="space-y-2">
              <Label>Ngày vào làm</Label>
              <DatePicker date={newJoinDate} setDate={setNewJoinDate} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Mật khẩu</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Bỏ trống để hệ thống tạo mật khẩu mạnh ngẫu nhiên. Người dùng
                phải đổi mật khẩu khi đăng nhập lần đầu.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Huỷ
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating || !newEmail.trim() || !newFullName.trim()}
            >
              {creating ? "Đang tạo..." : "Tạo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
