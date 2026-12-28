"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createRegisterSchema, type RegisterValues } from "../schemas";

const errorKeyByCode: Record<string, string> = {
  auth_not_configured: "errors.authNotConfigured",
  invalid_input: "errors.invalidInput",
  rate_limited: "errors.rateLimited",
  register_failed: "errors.registerFailed",
};

/**
 * Registration form. Creates a customer account with Supabase Auth.
 * The server always assigns the customer role. Role fields in the request
 * body are ignored.
 */
export function RegisterForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const schema = useMemo(
    () =>
      createRegisterSchema({
        nameMin: t("errors.nameMin"),
        email: t("errors.email"),
        passwordMin: t("errors.passwordMin"),
        passwordMatch: t("errors.passwordMatch"),
      }),
    [t],
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: values.fullName,
          email: values.email,
          password: values.password,
          locale,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; requiresEmailConfirmation?: boolean; redirectTo?: string }
        | null;

      if (!response.ok || !data?.ok) {
        const key = data?.error ? errorKeyByCode[data.error] : undefined;
        setFormError(key ? t(key) : t("errors.generic"));
        return;
      }

      if (data.requiresEmailConfirmation) {
        setNeedsEmailConfirmation(true);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setFormError(t("errors.generic"));
    }
  });

  if (needsEmailConfirmation) {
    return (
      <p
        role="status"
        className="rounded-md border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground"
      >
        {t("checkEmail")}
      </p>
    );
  }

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
        <Label htmlFor="register-name">{t("fullName")}</Label>
        <Input
          id="register-name"
          type="text"
          autoComplete="name"
          placeholder={t("fullNamePlaceholder")}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "register-name-error" : undefined}
          {...register("fullName")}
        />
        {errors.fullName ? (
          <p id="register-name-error" role="alert" className="text-sm text-error">
            {errors.fullName.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="register-email">{t("email")}</Label>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "register-email-error" : undefined}
          {...register("email")}
        />
        {errors.email ? (
          <p
            id="register-email-error"
            role="alert"
            className="text-sm text-error"
          >
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="register-password">{t("password")}</Label>
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            placeholder={t("passwordPlaceholder")}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? "register-password-error" : undefined
            }
            {...register("password")}
          />
          {errors.password ? (
            <p
              id="register-password-error"
              role="alert"
              className="text-sm text-error"
            >
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="register-confirm">{t("confirmPassword")}</Label>
          <Input
            id="register-confirm"
            type="password"
            autoComplete="new-password"
            placeholder={t("passwordPlaceholder")}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={
              errors.confirmPassword ? "register-confirm-error" : undefined
            }
            {...register("confirmPassword")}
          />
          {errors.confirmPassword ? (
            <p
              id="register-confirm-error"
              role="alert"
              className="text-sm text-error"
            >
              {errors.confirmPassword.message}
            </p>
          ) : null}
        </div>
      </div>

      <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
        {isSubmitting ? t("signingUp") : t("submitRegister")}
      </Button>
    </form>
  );
}
