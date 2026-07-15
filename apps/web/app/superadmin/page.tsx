"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/axios";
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus } from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  isStrongPassword,
  PasswordRequirements,
} from "@/components/password-requirements";

export default function SuperAdminPage() {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const [adminOrg, setAdminOrg] = useState<any>(null); // org đang mở dialog quản lý admin
  const [admins, setAdmins] = useState<any[]>([]);
  const [newAdmin, setNewAdmin] = useState({
    email: "",
    fullName: "",
    password: "",
  });

  const openAdmins = async (org: any) => {
    setAdminOrg(org);
    setNewAdmin({ email: "", fullName: "", password: "" });
    setAdmins([]);
    try {
      const res = await api.get(`/organizations/${org.id}/admins`);
      setAdmins(res.data);
    } catch (e: any) {
      toast.error(
        e?.response?.data?.message || "Không tải được danh sách admin",
      );
    }
  };

  const addAdmin = async () => {
    try {
      const res = await api.post(`/organizations/${adminOrg.id}/admins`, {
        email: newAdmin.email.trim(),
        fullName: newAdmin.fullName.trim(),
        password: newAdmin.password || undefined,
      });
      toast.success("Đã thêm admin");
      if (res.data.temporaryPassword) {
        window.prompt(
          "Sao chép mật khẩu tạm thời và gửi cho admin:",
          res.data.temporaryPassword,
        );
      }
      openAdmins(adminOrg);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Thêm admin thất bại");
    }
  };

  const resetAdminPassword = async (admin: any) => {
    const pw = prompt(`Mật khẩu mới cho ${admin.email}:`);
    if (!pw) return;
    try {
      await api.patch(`/organizations/${adminOrg.id}/admins/${admin.id}`, {
        password: pw,
      });
      toast.success("Đã reset mật khẩu");
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Reset thất bại");
    }
  };

  const toggleAdminStatus = async (admin: any) => {
    const next = admin.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await api.patch(`/organizations/${adminOrg.id}/admins/${admin.id}`, {
        status: next,
      });
      toast.success(next === "INACTIVE" ? "Đã khoá admin" : "Đã mở khoá admin");
      openAdmins(adminOrg);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Cập nhật thất bại");
    }
  };

  useEffect(() => {
    fetchOrgs();
  }, []);

  async function fetchOrgs() {
    try {
      const res = await api.get("/organizations");
      setOrgs(res.data);
    } catch (error) {
      console.error("Failed to fetch organizations", error);
    }
  }

  const openCreate = () => {
    setName("");
    setAdminEmail("");
    setAdminFullName("");
    setAdminPassword("");
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await api.post("/organizations", {
        name: name.trim(),
        adminEmail: adminEmail.trim(),
        adminFullName: adminFullName.trim(),
        adminPassword: adminPassword || undefined,
      });
      toast.success("Tạo công ty thành công");
      if (res.data.temporaryPassword) {
        window.prompt(
          "Sao chép mật khẩu tạm thời của admin đầu tiên:",
          res.data.temporaryPassword,
        );
      }
      setCreateOpen(false);
      fetchOrgs();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Tạo công ty thất bại");
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (org: any) => {
    const next = !org.isActive;
    if (
      !confirm(
        next
          ? `Kích hoạt lại công ty "${org.name}"?`
          : `Vô hiệu hoá công ty "${org.name}"? Người dùng của công ty sẽ không đăng nhập được.`,
      )
    ) {
      return;
    }
    try {
      await api.patch(`/organizations/${org.id}`, { isActive: next });
      toast.success(next ? "Đã kích hoạt công ty" : "Đã vô hiệu hoá công ty");
      fetchOrgs();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Cập nhật thất bại");
    }
  };

  return (
    <div className="p-8">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-2xl font-bold">Quản Lý Công Ty</CardTitle>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" />
            Tạo công ty mới
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên công ty</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Người dùng</TableHead>
                  <TableHead className="text-right">Công việc</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orgs.map((org) => (
                  <TableRow key={org.id}>
                    <TableCell className="font-medium">{org.name}</TableCell>
                    <TableCell>
                      <Badge variant={org.isActive ? "default" : "secondary"}>
                        {org.isActive ? "Hoạt động" : "Vô hiệu"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {org._count?.users ?? 0}
                    </TableCell>
                    <TableCell className="text-right">
                      {org._count?.tasks ?? 0}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openAdmins(org)}
                      >
                        Quản lý admin
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleActive(org)}
                      >
                        {org.isActive ? "Vô hiệu hoá" : "Kích hoạt"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {orgs.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center h-24 text-muted-foreground"
                    >
                      Chưa có công ty nào.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo công ty mới</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="orgName">Tên công ty</Label>
              <Input
                id="orgName"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminEmail">Email admin công ty</Label>
              <Input
                id="adminEmail"
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminFullName">Họ tên admin</Label>
              <Input
                id="adminFullName"
                value={adminFullName}
                onChange={(e) => setAdminFullName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminPassword">Mật khẩu admin</Label>
              <Input
                id="adminPassword"
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
              <PasswordRequirements password={adminPassword} />
              <p className="text-sm text-muted-foreground">
                Bỏ trống để hệ thống tạo mật khẩu mạnh ngẫu nhiên. Admin phải
                đổi mật khẩu khi đăng nhập lần đầu.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Huỷ
            </Button>
            <Button
              onClick={handleCreate}
              disabled={
                creating ||
                !name.trim() ||
                !adminEmail.trim() ||
                (!!adminPassword && !isStrongPassword(adminPassword))
              }
            >
              {creating ? "Đang tạo..." : "Tạo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!adminOrg} onOpenChange={(o) => !o && setAdminOrg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quản lý admin — {adminOrg?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {admins.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between border rounded-md p-3"
              >
                <div>
                  <p className="text-sm font-medium">{a.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.email} ·{" "}
                    {a.status === "ACTIVE" ? "Hoạt động" : "Đã khoá"}
                  </p>
                </div>
                <div className="space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => resetAdminPassword(a)}
                  >
                    Reset mật khẩu
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleAdminStatus(a)}
                  >
                    {a.status === "ACTIVE" ? "Khoá" : "Mở khoá"}
                  </Button>
                </div>
              </div>
            ))}
            {admins.length === 0 && (
              <p className="text-sm text-muted-foreground">Chưa có admin.</p>
            )}
            <div className="border-t pt-3 space-y-2">
              <Label>Thêm admin mới</Label>
              <Input
                placeholder="Email"
                value={newAdmin.email}
                onChange={(e) =>
                  setNewAdmin({ ...newAdmin, email: e.target.value })
                }
              />
              <Input
                placeholder="Họ tên"
                value={newAdmin.fullName}
                onChange={(e) =>
                  setNewAdmin({ ...newAdmin, fullName: e.target.value })
                }
              />
              <Input
                placeholder="Mật khẩu (bỏ trống = tạo ngẫu nhiên)"
                type="password"
                value={newAdmin.password}
                onChange={(e) =>
                  setNewAdmin({ ...newAdmin, password: e.target.value })
                }
              />
              <PasswordRequirements password={newAdmin.password} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdminOrg(null)}>
              Đóng
            </Button>
            <Button
              onClick={addAdmin}
              disabled={
                !newAdmin.email.trim() ||
                (!!newAdmin.password && !isStrongPassword(newAdmin.password))
              }
            >
              Thêm admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
