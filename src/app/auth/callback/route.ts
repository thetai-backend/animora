import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { ROLE_META, UserRole } from "@/lib/session-token";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      const user = data.user;
      const email = user.email?.toLowerCase();

      if (email) {
        try {
          // Sync with Prisma User model to ensure relations work properly
          const roleFromMeta = (user.user_metadata?.role as UserRole) || "CUSTOMER";
          const fullName =
            user.user_metadata?.fullName ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            email.split("@")[0];
          const phone = user.user_metadata?.phone || null;

          const existing = await prisma.user.findUnique({ where: { email } });
          if (!existing) {
            await prisma.user.create({
              data: {
                email,
                fullName,
                phone,
                role: roleFromMeta,
                isActive: true,
                emailVerified: true,
              },
            });
          }
        } catch (e) {
          console.error("Lỗi đồng bộ hồ sơ người dùng sau OAuth:", e);
        }
      }

      if (next) {
        return NextResponse.redirect(`${origin}${next}`);
      }

      const role = (user.user_metadata?.role as UserRole) || "CUSTOMER";
      const targetPath = ROLE_META[role]?.dashboardPath || "/tai-khoan";
      return NextResponse.redirect(`${origin}${targetPath}`);
    }
  }

  // Return user to an error page with instructions
  return NextResponse.redirect(`${origin}/dang-nhap?error=auth_callback_failed`);
}
