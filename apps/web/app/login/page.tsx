"use client";

import { useState } from "react";
import Image from "next/image";
import { Inter, Space_Grotesk } from "next/font/google";
import { useRouter } from "next/navigation";
import { Eye, EyeSlash, LockSimple, User } from "@phosphor-icons/react";
import { toast } from "sonner";
import { api } from "@/lib/axios";
import { useAuthStore } from "@/lib/auth-store";

const inter = Inter({ subsets: ["latin", "vietnamese"] });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "vietnamese"],
  weight: "700",
});

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await api.post("/auth/login", { email, password });
      setUser(res.data.user);
      router.replace(
        res.data.user.mustChangePassword
          ? "/settings/profile"
          : "/tasks?tab=board",
      );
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
    <main
      className={`${inter.className} min-h-screen bg-white text-black xl:grid xl:grid-cols-[846fr_594fr]`}
    >
      <section className="relative hidden min-h-screen xl:block">
        <div className="absolute bottom-[12px] left-[12px] right-0 top-[12px] overflow-hidden rounded-[20px]">
          <Image
            src="/xtodo-login-city.png"
            alt="Thành phố Hồ Chí Minh về đêm"
            fill
            className="object-cover"
            sizes="58.75vw"
            priority
          />
        </div>
      </section>

      <section className="relative flex min-h-screen flex-col items-center px-6 py-12 xl:block xl:px-0 xl:py-0">
        <div
          className="flex w-full max-w-[460px] flex-col items-center xl:absolute xl:left-1/2 xl:-translate-x-1/2"
          style={{ top: "min(15.8203125vh, 162px)" }}
        >
          <Image
            src="/xtodo-logo.png"
            alt="xTodo"
            width={230}
            height={57}
            className="h-auto w-[230px]"
            priority
          />

          <div className="mt-16 w-full xl:mt-[110px]">
            <div>
              <h1
                className={`${spaceGrotesk.className} text-[42px] font-bold leading-[54px] tracking-normal`}
              >
                Đăng nhập
              </h1>
              <p className="mt-3 text-[15px] leading-[18px] text-[#666666]">
                Nhập địa chỉ email và mật khẩu để truy cập.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-2">
              <div className="relative h-[52px]">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#666666]"
                  weight="regular"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  aria-label="Địa chỉ email"
                  placeholder="Địa chỉ email ..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-full w-full rounded-lg border border-[#d9d9d9] bg-white py-0 pl-12 pr-4 text-[15px] text-black outline-none transition-colors placeholder:text-[#999999] focus:border-[#7c4dff] focus:ring-2 focus:ring-[#7c4dff]/15"
                />
              </div>

              <div className="relative h-[52px]">
                <LockSimple
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#666666]"
                  weight="regular"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  aria-label="Mật khẩu"
                  placeholder="Mật khẩu ..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-full w-full rounded-lg border border-[#d9d9d9] bg-white py-0 pl-12 pr-12 text-[15px] text-black outline-none transition-colors placeholder:text-[#999999] focus:border-[#7c4dff] focus:ring-2 focus:ring-[#7c4dff]/15"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#999999] transition-colors hover:text-[#666666] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c4dff]"
                >
                  {showPassword ? (
                    <EyeSlash aria-hidden="true" className="size-5" />
                  ) : (
                    <Eye aria-hidden="true" className="size-5" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="h-[52px] w-full rounded-lg bg-[linear-gradient(90deg,#1769ff_0%,#8b3dff_34%,#f24b9d_68%,#ff9700_100%)] text-[15px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c4dff] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>
          </div>
        </div>

        <a
          href="https://zalo.me/0979827896"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto pt-16 text-center text-[14px] leading-[18px] text-[#666666] transition-colors hover:text-[#7c4dff] xl:absolute xl:bottom-[38px] xl:left-1/2 xl:mt-0 xl:-translate-x-1/2 xl:pt-0"
        >
          Chưa có tài khoản? Quên tài khoản?
          <br />
          Liên hệ admin để cấp tài khoản.
        </a>
      </section>
    </main>
  );
}
