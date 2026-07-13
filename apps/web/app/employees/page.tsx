"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/axios";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export default function DirectoryPage() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchDirectory();
  }, []);

  async function fetchDirectory() {
    try {
      const res = await api.get("/users/directory");
      setEmployees(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  const calculateAge = (dob: string | null) => {
    if (!dob) return null;
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    const d = date.getDate().toString().padStart(2, "0");
    const m = (date.getMonth() + 1).toString().padStart(2, "0");
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const calculateDaysWorked = (jdString: string | null) => {
    if (!jdString) return null;
    const jd = new Date(jdString);
    const today = new Date();
    const diffTime = today.getTime() - jd.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 ? diffDays : 0;
  };

  const filtered = employees.filter(
    (emp) =>
      emp.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="p-8 w-full">
      <h1 className="text-3xl font-bold tracking-tight mb-6">Nhân viên</h1>

      <div className="mb-8">
        <Input
          type="text"
          placeholder="Tìm kiếm theo tên hoặc email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filtered.map((emp) => (
          <div key={emp.id} className="block">
            <Card className="h-full">
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <Avatar className="h-12 w-12 border">
                    {emp.avatarUrl && <AvatarImage src={emp.avatarUrl} />}
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                      {emp.fullName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col gap-2 overflow-hidden">
                    <h3 className="font-semibold text-foreground truncate leading-none">
                      {emp.fullName}
                    </h3>
                    {emp.dateOfBirth ? (
                      <p className="text-sm text-muted-foreground truncate leading-none">
                        {formatDate(emp.dateOfBirth)} (
                        {calculateAge(emp.dateOfBirth)} tuổi)
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground truncate leading-none italic">
                        Chưa nhập ngày sinh
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground truncate leading-none">
                      {emp.email}
                    </p>
                    {emp.joinDate ? (
                      <p className="text-sm text-muted-foreground truncate leading-none">
                        Vào làm: {formatDate(emp.joinDate)} (
                        {calculateDaysWorked(emp.joinDate)} ngày)
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground truncate leading-none italic">
                        Chưa nhập ngày vào làm
                      </p>
                    )}
                    <div className="flex">
                      <Badge variant="secondary">{emp.role}</Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full text-muted-foreground">
            Không tìm thấy nhân viên nào.
          </div>
        )}
      </div>
    </div>
  );
}
