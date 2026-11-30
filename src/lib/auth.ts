import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  ROLE_META,
  SESSION_COOKIE_NAME,
  SessionPayload,
  UserRole,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session-token";

export {
  ROLE_META,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
  type UserRole,
};

/**
 * Lấy phiên đăng nhập hiện tại:
 * 1. Nếu đã cấu hình Supabase Auth -> kiểm tra Supabase session từ Cookie và đồng bộ Prisma.
 * 2. Tuân thủ Rule 12 (Xóa mềm nhân sự): nếu isActive = false thì hủy phiên.
 * 3. Fallback cho cookie phiên JWT nội bộ (`animora_session`).
 */
export async function getSession(): Promise<SessionPayload | null> {
  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user: sbUser },
      } = await supabase.auth.getUser();

      if (sbUser && sbUser.email) {
        const email = sbUser.email.toLowerCase();

        let dbUser = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            isActive: true,
          },
        });

        if (!dbUser) {
          const role = (sbUser.user_metadata?.role as UserRole) || "CUSTOMER";
          const fullName =
            sbUser.user_metadata?.fullName ||
            sbUser.user_metadata?.full_name ||
            sbUser.user_metadata?.name ||
            email.split("@")[0];
          const phone = sbUser.user_metadata?.phone || null;

          dbUser = await prisma.user.create({
            data: {
              email,
              fullName,
              phone,
              role,
              isActive: true,
              emailVerified: true,
            },
            select: {
              id: true,
              email: true,
              fullName: true,
              role: true,
              isActive: true,
            },
          });
        }

        if (!dbUser.isActive) {
          return null;
        }

        return {
          userId: dbUser.id,
          email: dbUser.email,
          fullName: dbUser.fullName,
          role: dbUser.role as UserRole,
        };
      }
    } catch (err) {
      console.error("Lỗi xác thực Supabase getSession:", err);
    }
  }

  // Fallback cho cookie phiên JWT nội bộ
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.APP_URL?.startsWith("https://")),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Không chặn việc xóa cookie nếu Supabase signOut gặp lỗi
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
