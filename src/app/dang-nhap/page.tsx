import React from "react";
import { redirect } from "next/navigation";
import { getSession, ROLE_META } from "@/lib/auth";
import { AuthClient } from "@/components/auth/AuthClient";

export const dynamic = "force-dynamic";

function mapAuthError(errorCode?: string): string | null {
  if (!errorCode) return null;
  if (errorCode === "auth_callback_failed") {
    return "Xác thực Google không thành công hoặc phiên đăng nhập đã hết hạn. Vui lòng thử lại.";
  }
  if (errorCode === "account_disabled") {
    return "Tài khoản này đã ngừng hoạt động. Vui lòng liên hệ quản lý phòng khám.";
  }
  return `Lỗi đăng nhập Google: ${errorCode}`;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [session, sp] = await Promise.all([getSession(), searchParams]);
  if (session) {
    redirect(ROLE_META[session.role]?.dashboardPath || "/");
  }

  return (
    <AuthClient
      initialTab="login"
      initialError={mapAuthError(sp?.error)}
    />
  );
}
