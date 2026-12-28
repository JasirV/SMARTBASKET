"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Permission, Role } from "@/types/database";

type RP = { role_id: string; permission_id: string };

const emptyForm = { name: "", description: "", isSystem: false };

export function RolesManager({ roles, permissions, rolePermissions }: { roles: Role[]; permissions: Permission[]; rolePermissions: RP[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const router = useRouter();
  const [editing, setEditing] = useState<Role | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const permIdsByRole = new Map<string, Set<string>>();
  for (const rp of rolePermissions) {
    if (!permIdsByRole.has(rp.role_id)) permIdsByRole.set(rp.role_id, new Set());
    permIdsByRole.get(rp.role_id)!.add(rp.permission_id);
  }

  function startEdit(item: Role) {
    setEditing(item);
    setForm({ name: item.name, description: item.description ?? "", isSystem: item.is_system });
  }
  function reset() { setEditing(null); setForm(emptyForm); setMessage(null); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = editing
      ? { name: form.name, description: form.description || null }
      : { name: form.name, description: form.description || null, isSystem: form.isSystem };
    const url = editing ? `/api/admin/roles/${editing.id}` : "/api/admin/roles";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    reset();
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this role?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/roles/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  async function togglePermission(roleId: string, permissionId: string, currently: boolean) {
    setBusy(true);
    const method = currently ? "DELETE" : "POST";
    const res = await fetch("/api/admin/role-permissions", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleId, permissionId }),
    });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editing ? "Edit role" : "New role"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            {!editing ? (
              <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isSystem} onChange={(e) => setForm({ ...form, isSystem: e.target.checked })} /> System role</label>
            ) : null}
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editing ? "Save" : "Create"}</Button>
              {editing ? <Button type="button" variant="outline" onClick={reset}>Cancel</Button> : null}
            </div>
          </form>
          {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "mt-3 text-sm text-destructive" : "mt-3 text-sm text-success"}>{message.text}</p> : null}
        </CardContent>
      </Card>

      {roles.map((role) => {
        const granted = permIdsByRole.get(role.id) ?? new Set();
        return (
          <Card key={role.id} className="gap-4 py-5">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base">{role.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{role.description ?? ""}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => startEdit(role)}>Edit</Button>
                  <Button size="sm" variant="destructive" onClick={() => remove(role.id)} disabled={busy || role.is_system}>Delete</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {permissions.map((p) => {
                  const checked = granted.has(p.id);
                  return (
                    <label key={p.id} className="inline-flex items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={checked}
                        disabled={busy}
                        onChange={() => togglePermission(role.id, p.id, checked)}
                      />
                      {p.code}
                    </label>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}