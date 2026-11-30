"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseClientConfigured } from "@/lib/supabase/client";

/**
 * Fallback xử lý khi Supabase OAuth redirect về trang chủ kèm hash (#access_token=... hoặc #error=...)
 * thay vì /auth/callback?code=...
 */
export function OAuthHashHandler() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;

    const params = new URLSearchParams(hash.slice(1));
    const oauthError = params.get("error_description") || params.get("error");
    if (oauthError) {
      router.replace(`/dang-nhap?error=${encodeURIComponent(oauthError)}`);
      return;
    }

    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !isSupabaseClientConfigured()) return;

    const syncSession = async () => {
      try {
        const supabase = createClient();
        if (refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            router.replace("/dang-nhap?error=auth_callback_failed");
            return;
          }
        } else {
          await supabase.auth.getSession();
        }
        window.history.replaceState(null, "", window.location.pathname);
        router.replace("/tai-khoan");
        router.refresh();
      } catch {
        router.replace("/dang-nhap?error=auth_callback_failed");
      }
    };

    void syncSession();
  }, [router]);

  return null;
}
