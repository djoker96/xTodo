"use client";

import { useState } from "react";
import { api } from "@/lib/axios";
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
import {
  isStrongPassword,
  PasswordRequirements,
} from "@/components/password-requirements";
import { toast } from "sonner";

const ROLE_MAP: Record<string, string> = {
  ADMIN: "Quản trị",
  MANAGER: "Quản lý",
  USER: "Nhân viên",
};

export default function UserCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("USER");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [joinDate, setJoinDate] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const reset = () => {
    setEmail("");
    setFullName("");
    setRole("USER");
    setDateOfBirth("");
    setJoinDate("");
    setPassword("");
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await api.post("/users", {
        email: email.trim(),
        fullName: fullName.trim(),
        role,
        dateOfBirth: dateOfBirth || null,
        joinDate: joinDate || null,
        password: password || undefined,
      });
      toast.success("Tạo người dùng thành công");
      if (res.data.temporaryPassword) {
        window.prompt(
          "Sao chép mật khẩu tạm thời và gửi cho người dùng:",
          res.data.temporaryPassword,
        );
      }
      handleOpenChange(false);
      onCreated();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Tạo người dùng thất bại");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="newFullName">Họ tên</Label>
            <Input
              id="newFullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Vai trò</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value || "USER")}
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
            <Label>Ngày sinh</Label>
            <DatePicker date={dateOfBirth} setDate={setDateOfBirth} />
          </div>
          <div className="space-y-2">
            <Label>Ngày vào làm</Label>
            <DatePicker date={joinDate} setDate={setJoinDate} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">Mật khẩu</Label>
            <Input
              id="newPassword"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PasswordRequirements password={password} />
            <p className="text-xs text-muted-foreground">
              Bỏ trống để hệ thống tạo mật khẩu ngẫu nhiên. Người dùng phải đổi
              mật khẩu khi đăng nhập lần đầu.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            onClick={handleCreate}
            disabled={
              creating ||
              !email.trim() ||
              !fullName.trim() ||
              (!!password && !isStrongPassword(password))
            }
          >
            {creating ? "Đang tạo..." : "Tạo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
