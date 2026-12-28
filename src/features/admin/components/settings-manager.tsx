"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
interface ProfileLite {
  id: string;
  full_name: string | null;
  preferred_locale: string;
  phone: string | null;
}

export function SettingsManager({ profile }: { profile: ProfileLite }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const router = useRouter();
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [preferredLocale, setPreferredLocale] = useState(profile.preferred_locale);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, preferredLocale, phone: phone || null }),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    router.refresh();
  }

  return (
    <Card className="gap-4 py-5 max-w-xl">
      <CardHeader><CardTitle className="text-base">Profile</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5"><Label>Full name</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
          <div className="flex flex-col gap-1.5"><Label>Preferred locale</Label>
            <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={preferredLocale} onChange={(e) => setPreferredLocale(e.target.value)}>
              <option value="en">English</option>
              <option value="ar">Arabic</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
          {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-sm text-destructive" : "text-sm text-success"}>{message.text}</p> : null}
        </form>
      </CardContent>
    </Card>
  );
}