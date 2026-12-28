"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isRoleName } from "@/lib/auth/permissions";

export interface ManagedUser {
  id: string;
  email: string | null;
  fullName: string | null;
  isActive: boolean;
  roleIds: string[];
  supermarketIds: string[];
}

export interface ManagedRole {
  id: string;
  name: string;
}

export interface ManagedSupermarket {
  id: string;
  nameEn: string;
  nameAr: string;
}

const errorKeyByCode: Record<string, string> = {
  forbidden: "forbidden",
  own_roles: "ownRoles",
  own_status: "ownStatus",
  last_super_admin: "lastSuperAdmin",
  super_admin_only: "superAdminOnly",
  insufficient_permissions: "insufficientPermissions",
  not_found: "notFound",
  invalid_input: "invalidInput",
};

async function sendJson(
  url: string,
  method: "PUT" | "PATCH",
  body: unknown,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string }
      | null;

    if (!response.ok || !data?.ok) {
      return { ok: false, error: data?.error };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function UsersManager({
  users,
  roles,
  supermarkets,
  actorId,
  actorIsSuperAdmin,
}: {
  users: ManagedUser[];
  roles: ManagedRole[];
  supermarkets: ManagedSupermarket[];
  actorId: string;
  actorIsSuperAdmin: boolean;
}) {
  const t = useTranslations("Admin.users");

  if (users.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {users.map((user) => (
        <UserCard
          key={`${user.id}:${user.isActive}:${user.roleIds.join(",")}:${user.supermarketIds.join(",")}`}
          user={user}
          roles={roles}
          supermarkets={supermarkets}
          actorId={actorId}
          actorIsSuperAdmin={actorIsSuperAdmin}
        />
      ))}
    </div>
  );
}

function UserCard({
  user,
  roles,
  supermarkets,
  actorId,
  actorIsSuperAdmin,
}: {
  user: ManagedUser;
  roles: ManagedRole[];
  supermarkets: ManagedSupermarket[];
  actorId: string;
  actorIsSuperAdmin: boolean;
}) {
  const t = useTranslations("Admin.users");
  const tRole = useTranslations("Admin.roles");
  const tError = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();

  const [roleIds, setRoleIds] = useState<string[]>(user.roleIds);
  const [supermarketIds, setSupermarketIds] = useState<string[]>(
    user.supermarketIds,
  );
  const [isActive, setIsActive] = useState(user.isActive);
  const [busy, setBusy] = useState<"roles" | "supermarkets" | "active" | null>(
    null,
  );
  const [message, setMessage] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const isSelf = user.id === actorId;
  const targetRoleNames = roles
    .filter((role) => user.roleIds.includes(role.id))
    .map((role) => role.name);
  const lockedBySuper = !actorIsSuperAdmin && targetRoleNames.includes("super_admin");
  const locked = busy !== null || isSelf || lockedBySuper;

  const displayName = user.fullName ?? user.email ?? user.id;
  const roleLabel = (name: string) => (isRoleName(name) ? tRole(name) : name);
  const supermarketLabel = (supermarket: ManagedSupermarket) =>
    locale === "ar" ? supermarket.nameAr : supermarket.nameEn;

  function errorText(code?: string): string {
    const key = code ? errorKeyByCode[code] : undefined;
    return key ? tError(key as "generic") : tError("generic");
  }

  function toggleId(
    current: string[],
    setCurrent: (value: string[]) => void,
    id: string,
  ) {
    setCurrent(
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function saveRoles() {
    setBusy("roles");
    setMessage(null);
    const result = await sendJson(`/api/admin/users/${user.id}/roles`, "PUT", {
      roleIds,
    });
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: errorText(result.error) });
      return;
    }
    setMessage({ kind: "ok", text: t("saved") });
    router.refresh();
  }

  async function saveSupermarkets() {
    setBusy("supermarkets");
    setMessage(null);
    const result = await sendJson(
      `/api/admin/users/${user.id}/supermarkets`,
      "PUT",
      { supermarketIds },
    );
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: errorText(result.error) });
      return;
    }
    setMessage({ kind: "ok", text: t("saved") });
    router.refresh();
  }

  async function toggleActive() {
    setBusy("active");
    setMessage(null);
    const next = !isActive;
    const result = await sendJson(`/api/admin/users/${user.id}`, "PATCH", {
      isActive: next,
    });
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: errorText(result.error) });
      return;
    }
    setIsActive(next);
    setMessage({ kind: "ok", text: t("saved") });
    router.refresh();
  }

  return (
    <Card className="gap-4 py-5">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base break-all">{displayName}</CardTitle>
              {isSelf ? <Badge variant="outline">{t("you")}</Badge> : null}
              <Badge variant={isActive ? "success" : "destructive"}>
                {isActive ? t("active") : t("inactive")}
              </Badge>
            </div>
            {user.email && user.email !== displayName ? (
              <p className="text-xs break-all text-muted-foreground">{user.email}</p>
            ) : null}
            <div className="mt-1 flex flex-wrap gap-1.5">
              {targetRoleNames.map((name) => (
                <Badge key={name} variant="secondary">
                  {roleLabel(name)}
                </Badge>
              ))}
            </div>
          </div>
          {!isSelf && !lockedBySuper ? (
            <Button
              type="button"
              variant={isActive ? "outline" : "default"}
              size="sm"
              onClick={toggleActive}
              disabled={busy !== null}
            >
              {busy === "active"
                ? t("saving")
                : isActive
                  ? t("deactivate")
                  : t("activate")}
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {isSelf ? (
          <p className="text-xs text-muted-foreground">{t("selfHint")}</p>
        ) : null}
        {lockedBySuper ? (
          <p className="text-xs text-warning">{t("superAdminHint")}</p>
        ) : null}

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t("rolesLabel")}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {roles.map((role) => {
              const isSuperRole = role.name === "super_admin";
              const disabled =
                locked || (isSuperRole && !actorIsSuperAdmin);
              return (
                <label
                  key={role.id}
                  className="inline-flex items-center gap-2 text-sm text-foreground"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={roleIds.includes(role.id)}
                    disabled={disabled}
                    onChange={() => toggleId(roleIds, setRoleIds, role.id)}
                  />
                  {roleLabel(role.name)}
                </label>
              );
            })}
          </div>
          <div>
            <Button
              type="button"
              size="sm"
              onClick={saveRoles}
              disabled={locked}
            >
              {busy === "roles" ? t("saving") : t("saveRoles")}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t("supermarketsLabel")}</p>
          <p className="text-xs text-muted-foreground">{t("scopeHint")}</p>
          {supermarkets.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noSupermarkets")}</p>
          ) : (
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {supermarkets.map((supermarket) => (
                <label
                  key={supermarket.id}
                  className="inline-flex items-center gap-2 text-sm text-foreground"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={supermarketIds.includes(supermarket.id)}
                    disabled={locked}
                    onChange={() =>
                      toggleId(
                        supermarketIds,
                        setSupermarketIds,
                        supermarket.id,
                      )
                    }
                  />
                  {supermarketLabel(supermarket)}
                </label>
              ))}
            </div>
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={saveSupermarkets}
              disabled={locked}
            >
              {busy === "supermarkets"
                ? t("saving")
                : t("saveSupermarkets")}
            </Button>
          </div>
        </div>

        {message ? (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={
              message.kind === "error"
                ? "text-sm text-destructive"
                : "text-sm text-success"
            }
          >
            {message.text}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
