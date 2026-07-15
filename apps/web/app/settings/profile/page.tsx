"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DatePicker } from "@/components/date-picker/date-picker";
import { api } from "@/lib/axios";
import { useAuthStore } from "@/lib/auth-store";
import { showAppDialog } from "@/components/app-dialog";
import {
  isStrongPassword,
  PasswordRequirements,
} from "@/components/password-requirements";

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const [fullName, setFullName] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(true);
  const [savingReadReceipts, setSavingReadReceipts] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [joinDate, setJoinDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Password fields
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      fetchProfile();
    }
  }, [user]);

  async function fetchProfile() {
    try {
      const res = await api.get("/auth/me");
      setFullName(res.data.fullName || "");
      setAvatarUrl(res.data.avatarUrl || "");
      setEmailNotifications(res.data.emailNotifications ?? true);
      setDateOfBirth(
        res.data.dateOfBirth ? res.data.dateOfBirth.split("T")[0] : "",
      );
      setJoinDate(res.data.joinDate ? res.data.joinDate.split("T")[0] : "");
      if (!res.data.mustChangePassword) {
        const preferences = await api.get("/chat/preferences");
        setReadReceiptsEnabled(preferences.data.readReceiptsEnabled ?? true);
      }
    } catch (err) {
      console.error(err);
    }
  }

  const handleReadReceiptsChange = async (enabled: boolean) => {
    const previous = readReceiptsEnabled;
    setReadReceiptsEnabled(enabled);
    setSavingReadReceipts(true);
    try {
      await api.patch("/chat/preferences", { readReceiptsEnabled: enabled });
      if (user) setUser({ ...user, readReceiptsEnabled: enabled });
    } catch (err) {
      console.error(err);
      setReadReceiptsEnabled(previous);
      showAppDialog({
        title: "Không thể lưu cài đặt",
        description:
          "Cài đặt hiển thị trạng thái đã xem chưa được cập nhật. Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    } finally {
      setSavingReadReceipts(false);
    }
  };

  const calculateAge = (dobString: string) => {
    if (!dobString) return null;
    const dob = new Date(dobString);
    const diffMs = Date.now() - dob.getTime();
    const ageDt = new Date(diffMs);
    return Math.abs(ageDt.getUTCFullYear() - 1970);
  };
  const age = calculateAge(dateOfBirth);

  const calculateDaysWorked = (jdString: string) => {
    if (!jdString) return null;
    const jd = new Date(jdString);
    const today = new Date();
    const diffTime = today.getTime() - jd.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 ? diffDays : 0;
  };
  const daysWorked = calculateDaysWorked(joinDate);

  const handleSave = async () => {
    try {
      setLoading(true);
      const res = await api.put("/users/me/profile", {
        fullName,
        avatarUrl,
        emailNotifications,
        dateOfBirth: dateOfBirth || null,
        joinDate: joinDate || null,
      });
      if (user) {
        setUser({ ...user, ...res.data });
      }
      showAppDialog({
        title: "Cập nhật hồ sơ thành công",
        description: "Thông tin cá nhân của bạn đã được lưu.",
        ctaLabel: "Hoàn tất",
      });
    } catch (err) {
      console.error(err);
      showAppDialog({
        title: "Không thể cập nhật hồ sơ",
        description: "Thông tin cá nhân chưa được lưu. Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", e.target.files[0]);

      const res = await api.post("/files/upload", formData);
      const newAvatarUrl = res.data.url;
      setAvatarUrl(newAvatarUrl);

      // Auto-save the profile with the new avatar immediately
      const profileRes = await api.put("/users/me/profile", {
        fullName,
        avatarUrl: newAvatarUrl,
        emailNotifications,
        dateOfBirth: dateOfBirth || null,
        joinDate: joinDate || null,
      });
      if (user) {
        setUser({ ...user, ...profileRes.data });
      }
      showAppDialog({
        title: "Đổi ảnh đại diện thành công",
        description:
          "Ảnh đại diện mới đã được cập nhật trên tài khoản của bạn.",
        ctaLabel: "Hoàn tất",
      });
    } catch (err: any) {
      console.error(err);
      showAppDialog({
        title: "Không thể tải ảnh đại diện",
        description:
          err.response?.data?.message || err.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      showAppDialog({
        title: "Thiếu thông tin",
        description:
          "Vui lòng nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu.",
        ctaLabel: "Kiểm tra lại",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showAppDialog({
        title: "Mật khẩu chưa khớp",
        description: "Mật khẩu mới và phần xác nhận phải giống nhau.",
        ctaLabel: "Kiểm tra lại",
      });
      return;
    }
    if (!isStrongPassword(newPassword)) {
      showAppDialog({
        title: "Mật khẩu chưa đủ mạnh",
        description:
          "Mật khẩu cần ít nhất 8 ký tự, 1 ký tự viết hoa và 1 ký tự đặc biệt.",
        ctaLabel: "Kiểm tra lại",
      });
      return;
    }
    try {
      setPasswordLoading(true);
      await api.put("/users/me/password", { oldPassword, newPassword });
      if (user) setUser({ ...user, mustChangePassword: false });
      showAppDialog({
        title: "Đổi mật khẩu thành công",
        description:
          "Phiên đăng nhập của bạn đã được làm mới bằng mật khẩu mới.",
        ctaLabel: "Hoàn tất",
      });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      window.location.assign("/tasks?tab=board");
    } catch (err: any) {
      console.error(err);
      showAppDialog({
        title: "Không thể đổi mật khẩu",
        description:
          err.response?.data?.message ||
          "Vui lòng kiểm tra mật khẩu hiện tại và thử lại.",
        ctaLabel: "Đóng",
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl mx-auto w-full">
      <h1 className="text-3xl font-bold tracking-tight mb-6">Cài đặt Hồ sơ</h1>
      {user?.mustChangePassword && (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Bạn cần đổi mật khẩu tạm thời trước khi sử dụng các chức năng khác.
        </p>
      )}

      <Card className="p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Thông tin cá nhân</h2>

        <div className="flex items-center gap-6 mb-6">
          <Avatar className="h-24 w-24">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback className="text-2xl">
              {fullName.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <div>
            <Label htmlFor="avatar-upload" className="cursor-pointer">
              <div className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 h-9 px-4 py-2">
                {uploading ? "Đang tải lên..." : "Đổi ảnh đại diện"}
              </div>
            </Label>
            <input
              id="avatar-upload"
              type="file"
              accept=".png,.jpg,.jpeg,.gif,.webp,image/png,image/jpeg,image/gif,image/webp"
              className="hidden"
              onChange={handleAvatarUpload}
              disabled={uploading}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Địa chỉ Email</Label>
            <Input id="email" value={user?.email || ""} disabled />
            <p className="text-xs text-muted-foreground">
              Email không thể thay đổi.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fullName">Họ và Tên</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dateOfBirth">
              Ngày sinh {age !== null && `(Tuổi: ${age})`}
            </Label>
            <DatePicker date={dateOfBirth} setDate={setDateOfBirth} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="joinDate">
              Ngày vào làm{" "}
              {daysWorked !== null && `(Đã làm: ${daysWorked} ngày)`}
            </Label>
            <DatePicker date={joinDate} setDate={setJoinDate} />
          </div>
        </div>
      </Card>

      <Card className="p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Đổi mật khẩu</h2>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="oldPassword">Mật khẩu cũ</Label>
            <Input
              id="oldPassword"
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">Mật khẩu mới</Label>
            <Input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <PasswordRequirements password={newPassword} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Xác nhận mật khẩu mới</Label>
            <Input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <Button
            onClick={handleChangePassword}
            disabled={
              passwordLoading ||
              (!!newPassword && !isStrongPassword(newPassword))
            }
          >
            {passwordLoading ? "Đang xử lý..." : "Đổi mật khẩu"}
          </Button>
        </div>
      </Card>

      <Card className="p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Thông báo</h2>
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-base">Thông báo qua Email</Label>
            <p className="text-sm text-muted-foreground">
              Nhận cảnh báo qua email khi bạn được nhắc đến hoặc được giao việc.
            </p>
          </div>
          <Switch
            checked={emailNotifications}
            onCheckedChange={setEmailNotifications}
          />
        </div>
      </Card>

      <Card className="p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Quyền riêng tư Chat</h2>
        <div className="flex items-center justify-between gap-6">
          <div>
            <Label className="text-base">Hiển thị trạng thái đã xem</Label>
            <p className="text-sm text-muted-foreground">
              Khi tắt, bạn không thấy người khác đã xem và họ cũng không thấy
              bạn đã xem tin nhắn.
            </p>
          </div>
          <Switch
            aria-label="Hiển thị trạng thái đã xem"
            checked={readReceiptsEnabled}
            onCheckedChange={handleReadReceiptsChange}
            disabled={savingReadReceipts}
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={loading || uploading}>
          {loading ? "Đang lưu..." : "Lưu thay đổi"}
        </Button>
      </div>
    </div>
  );
}
