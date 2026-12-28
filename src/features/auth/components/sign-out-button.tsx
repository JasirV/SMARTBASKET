"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";

/** Calls the logout API (which clears the HttpOnly session cookies) and returns home. */
export function SignOutButton({
  variant = "outline",
}: {
  variant?: "outline" | "ghost" | "destructive";
}) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setFailed(true);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={variant}
        size="sm"
        onClick={signOut}
        disabled={busy}
      >
        <LogOut className="size-4 rtl:rotate-180" aria-hidden="true" />
        {busy ? t("signingOut") : t("signOut")}
      </Button>
      {failed ? (
        <p role="alert" className="text-xs text-destructive">
          {t("errors.generic")}
        </p>
      ) : null}
    </div>
  );
}
