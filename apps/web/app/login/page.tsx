"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { api } from "@/lib/axios";
import { useAuthStore } from "@/lib/auth-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import logo from "../9chum-logo.svg";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await api.post("/auth/login", { email, password });
      setUser(res.data.user);
      router.push(res.data.user.mustChangePassword ? "/settings/profile" : "/");
    } catch (err: any) {
      console.error("Login error:", err);
      if (err.response) {
        toast.error(err.response?.data?.message || "Server error");
      } else {
        toast.error(
          `Network error: ${err.message}. Check if API is reachable.`,
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen w-full bg-white lg:grid-cols-[minmax(420px,1fr)_minmax(520px,1fr)]">
      <section className="relative hidden overflow-hidden bg-[#f9c900] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="absolute -left-28 -top-28 size-80 rounded-full border-[64px] border-black/5"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-40 -right-28 size-[440px] rounded-full border-[92px] border-black/5"
        />

        <Image
          src={logo}
          alt="9CHUM"
          className="relative h-auto w-44 xl:w-52"
          preload
        />

        <div className="relative max-w-xl pb-8">
          <p className="mb-5 text-sm font-bold uppercase tracking-[0.24em] text-black/60">
            9CHUM Management
          </p>
          <h1 className="text-5xl font-bold leading-[1.12] tracking-[-0.04em] text-black xl:text-6xl">
            Quản lý công việc hiệu quả hơn mỗi ngày.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-black/65">
            Tập trung công việc, đội ngũ và tiến độ trong một không gian chung.
          </p>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-[440px]">
          <Image
            src={logo}
            alt="9CHUM"
            className="mb-14 h-auto w-36 lg:hidden"
            preload
          />

          <div className="mb-10">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#b48e00]">
              Chào mừng trở lại
            </p>
            <h2 className="text-4xl font-bold tracking-[-0.035em] text-black">
              Đăng nhập
            </h2>
            <p className="mt-3 text-[15px] leading-6 text-neutral-500">
              Nhập thông tin tài khoản để tiếp tục.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2.5">
              <label htmlFor="email" className="text-sm font-semibold text-neutral-900">
                Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="Nhập địa chỉ email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-13 rounded-lg border-neutral-300 bg-white px-4 text-base shadow-none focus-visible:border-[#d7aa00] focus-visible:ring-[#f9c900]/30"
              />
            </div>

            <div className="space-y-2.5">
              <label htmlFor="password" className="text-sm font-semibold text-neutral-900">
                Mật khẩu
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-13 rounded-lg border-neutral-300 bg-white px-4 text-base shadow-none focus-visible:border-[#d7aa00] focus-visible:ring-[#f9c900]/30"
              />
            </div>

            <Button
              type="submit"
              className="h-13 w-full rounded-lg bg-[#f9c900] text-base font-bold text-black shadow-none hover:bg-[#e8bb00] focus-visible:ring-[#f9c900]/40"
              disabled={isLoading}
            >
              {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm leading-6 text-neutral-500">
            Chưa có tài khoản? Quên tài khoản?{" "}
            <a
              href="https://zalo.me/0979827896"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-neutral-950 underline decoration-[#f9c900] decoration-2 underline-offset-4 transition-colors hover:text-[#9a7900]"
            >
              Liên hệ admin để cấp tài khoản
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
