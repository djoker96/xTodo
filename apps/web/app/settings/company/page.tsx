"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/axios";
import { useAuthStore } from "@/lib/auth-store";
import { showAppDialog } from "@/components/app-dialog";

export default function CompanySettingsPage() {
  const { user, setUser } = useAuthStore();
  const [uploading, setUploading] = useState(false);
  const logoUrl = user?.organization?.logoUrl || "";

  // Cập nhật logo trong store để sidebar đổi ngay, không cần re-login.
  const applyLogo = (newLogoUrl: string | null) => {
    if (!user) return;
    setUser({
      ...user,
      organization: {
        name: user.organization?.name || "",
        logoUrl: newLogoUrl,
      },
    });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", e.target.files[0]);
      const up = await api.post("/files/upload", formData);
      const url = up.data.url;
      await api.patch("/my-organization/logo", { logoUrl: url });
      applyLogo(url);
      showAppDialog({
        title: "Cập nhật logo thành công",
        description: "Logo công ty mới đã được lưu và hiển thị trên thanh bên.",
        ctaLabel: "Hoàn tất",
      });
    } catch (err: any) {
      showAppDialog({
        title: "Không thể tải logo",
        description:
          err.response?.data?.message || err.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    try {
      setUploading(true);
      await api.patch("/my-organization/logo", { logoUrl: null });
      applyLogo(null);
    } catch (err: any) {
      showAppDialog({
        title: "Không thể gỡ logo",
        description:
          err.response?.data?.message || err.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    } finally {
      setUploading(false);
    }
  };

  if (user?.role !== "ADMIN") {
    return (
      <div className="p-8 text-muted-foreground">
        Chỉ admin công ty mới truy cập được trang này.
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto w-full">
      <h1 className="text-3xl font-bold tracking-tight mb-6">
        Cài đặt Công ty
      </h1>
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">Logo công ty</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Logo hiển thị ở thanh bên sau khi đăng nhập. Chưa đặt sẽ hiện logo
          xTodo mặc định.
        </p>
        <div className="flex items-center gap-6 mb-6">
          <div className="h-20 w-40 flex items-center justify-center border rounded-md bg-muted/30">
            {logoUrl ? (
              <img
                src={logoUrl}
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
          <div className="space-x-2">
            <Label htmlFor="logo-upload" className="cursor-pointer">
              <div className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 h-9 px-4 py-2">
                {uploading ? "Đang tải lên..." : "Đổi logo"}
              </div>
            </Label>
            <input
              id="logo-upload"
              type="file"
              accept=".png,.jpg,.jpeg,.gif,.webp,image/png,image/jpeg,image/gif,image/webp"
              className="hidden"
              onChange={handleUpload}
              disabled={uploading}
            />
            {logoUrl && (
              <Button
                variant="outline"
                onClick={handleRemove}
                disabled={uploading}
              >
                Gỡ logo
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
