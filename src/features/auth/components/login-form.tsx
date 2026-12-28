"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createLoginSchema, type LoginValues } from "../schemas";

type LoginIntent = "site" | "admin";

const errorKeyByCode: Record<string, string> = {
  auth_not_configured: "errors.authNotConfigured",
  invalid_credentials: "errors.invalidCredentials",
  account_inactive: "errors.accountInactive",
  no_admin_access: "errors.noAdminAccess",
  invalid_input: "errors.invalidInput",
};

/**
 * Sign-in form. Posts to /api/auth/login. The server sets HttpOnly session
 * cookies and decides the redirect target from the database roles.
 */
export function LoginForm({ intent = "site" }: { intent?: LoginIntent }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const schema = useMemo(
    () =>
      createLoginSchema({
        email: t("errors.email"),
        passwordMin: t("errors.passwordMin"),
      }),
    [t],
  );

  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.email,
          password: values.password,
          admin: intent === "admin",
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; redirectTo?: string }
        | null;

      if (!response.ok || !data?.ok) {
        const key = data?.error ? errorKeyByCode[data.error] : undefined;
        setFormError(key ? t(key) : t("errors.generic"));
        return;
      }

      const target = data.redirectTo === "/admin" ? "/admin" : "/";
      router.replace(target);
      router.refresh();
    } catch {
      setFormError(t("errors.generic"));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="login-email">{t("email")}</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "login-email-error" : undefined}
          {...register("email")}
        />
        {errors.email ? (
          <p id="login-email-error" role="alert" className="text-sm text-error">
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="login-password">{t("password")}</Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder={t("passwordPlaceholder")}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "login-password-error" : undefined}
          {...register("password")}
        />
        {errors.password ? (
          <p
            id="login-password-error"
            role="alert"
            className="text-sm text-error"
          >
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
        {isSubmitting ? t("signingIn") : t("submitLogin")}
      </Button>
    </form>
  );
}
