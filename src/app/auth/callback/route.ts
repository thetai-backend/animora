import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { ROLE_META, UserRole } from "@/lib/session-token";

function getSafeOrigin(request: Request, fallbackOrigin: string): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    const forwardedProto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    return `${forwardedProto}://${forwardedHost}`;
  }

  const configuredUrl = (
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  ).replace(/\/+$/, "");
  if (configuredUrl && process.env.NODE_ENV !== "development") {
    return configuredUrl;
  }

  return fallbackOrigin;
}

export async function GET(request: Request) {
  const { searchParams, origin: rawOrigin } = new URL(request.url);
  const origin = getSafeOrigin(request, rawOrigin);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const oauthError = searchParams.get("error_description") || searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/dang-nhap?error=${encodeURIComponent(oauthError)}`
    );
  }

  if (code && isSupabaseServerConfigured()) {
    const cookieStore = await cookies();
    const cookiesToApply: {
      name: string;
      value: string;
      options: Parameters<NextResponse["cookies"]["set"]>[2];
    }[] = [];

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookiesToApply.push({ name, value, options });
              try {
                cookieStore.set(name, value, options);
              } catch {
                // Cookie store may be read-only in some contexts; we also apply to response below.
              }
            });
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error("Supabase exchangeCodeForSession error:", error);
    }

    if (!error && data?.user) {
      const user = data.user;
      const email = user.email?.toLowerCase();
      let dbRole: UserRole = (user.user_metadata?.role as UserRole) || "CUSTOMER";

      if (email) {
        try {
          const fullName =
            user.user_metadata?.fullName ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            email.split("@")[0];
          const phone = user.user_metadata?.phone || null;

          const existing = await prisma.user.findUnique({ where: { email } });
          if (!existing) {
            const created = await prisma.user.create({
              data: {
                email,
                fullName,
                phone,
                role: dbRole,
                isActive: true,
                emailVerified: true,
              },
            });
            dbRole = created.role as UserRole;
          } else {
            if (!existing.isActive) {
              await supabase.auth.signOut();
              const disabledRes = NextResponse.redirect(
                `${origin}/dang-nhap?error=account_disabled`
              );
              return disabledRes;
            }
            dbRole = existing.role as UserRole;
          }
        } catch (e) {
          console.error("Lỗi đồng bộ hồ sơ người dùng sau OAuth:", e);
        }
      }

      const targetPath =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : ROLE_META[dbRole]?.dashboardPath || "/tai-khoan";

      const response = NextResponse.redirect(`${origin}${targetPath}`);
      cookiesToApply.forEach(({ name, value, options }) => {
        response.cookies.set(name, value, options);
      });
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/dang-nhap?error=auth_callback_failed`);
}
