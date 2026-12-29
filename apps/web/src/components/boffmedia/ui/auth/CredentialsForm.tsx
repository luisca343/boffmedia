"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@/lib/forms/zod-resolver"
import { signIn } from "next-auth/react"
import { ApiErrorCode } from "@boffmedia/shared/error-codes"
import { Banner, Button, Field, Input, PasswordField, toast } from "@boffmedia/ui"
import { UsersService } from "@/services/api/boffmedia/usersService"
import { AuthService } from "@/services/api/boffmedia/authService"
import { PasswordRequirements } from "./PasswordRequirements"
import { isPasswordValid } from "./passwordPolicy"
import { useAuthThrottle } from "@/app/(boffmedia)/(auth)/_components/useAuthThrottle"

interface CredentialsFormProps {
  isRegister: boolean
  redirect: string
  /** Receives the address the account was created with, so the screen can
   *  offer a resend without asking for it again. */
  onRegistered: (email: string) => void
}

type Values = {
  username: string
  password: string
  email?: string
  confirmPassword?: string
}

// Mounted with a `key` that flips on mode change, so each mode gets a fresh
// form instance bound to the right (static) resolver — no stale-resolver races.
export function CredentialsForm({ isRegister, redirect, onRegistered }: CredentialsFormProps) {
  const t = useTranslations("auth")
  const router = useRouter()
  const throttle = useAuthThrottle()
  // Keep the native form inert until React can intercept the submission.
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => setReady(true), [])

  const schema = React.useMemo(() => {
    const base = z.object({
      username: z.string().min(1, t("errors.usernameRequired")),
      // Login checks only that something was typed. A length rule here would
      // lock out any account whose password predates the current policy — the
      // form would refuse before the API ever saw it — and it would advertise
      // the minimum length to anyone probing the login screen. The API is the
      // judge of whether a password is correct.
      password: z.string().min(1, t("errors.passwordRequired")),
    })
    if (!isRegister) return base
    // Sign-up requires the full strong-password policy (same rules the reset
    // flow + the API enforce); login just checks a non-empty password.
    return base
      .extend({
        email: z.string().min(1, t("errors.emailRequired")).email(t("errors.emailInvalid")),
        password: z.string().refine(isPasswordValid, { message: t("errors.pwRequirements") }),
        confirmPassword: z.string().min(8, t("errors.passwordMin")),
      })
      .refine((d) => d.password === d.confirmPassword, {
        message: t("errors.passwordMismatch"),
        path: ["confirmPassword"],
      })
  }, [isRegister, t])

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema) as never,
    defaultValues: { username: "", password: "", email: "", confirmPassword: "" },
  })

  async function onSubmit(values: Values) {
    if (isRegister) {
      try {
        const res = await UsersService.createUser({
          email: values.email!,
          username: values.username,
          password: values.password,
        })
        if (res.success) {
          // Fire off the verification email (best-effort — never blocks the flow).
          AuthService.resendVerification(values.email!).catch(() => {})
          onRegistered(values.email!)
        } else toast.error(res.error || t("errors.register"))
      } catch {
        toast.error(t("errors.generic"))
      }
      return
    }

    const res = await signIn("boffmedia", {
      redirect: false,
      username: values.username,
      password: values.password,
    })
    if (res?.error) {
      // NextAuth passes an authorize() throw through as the error string.
      if (res.error.includes("AUTH_THROTTLED")) {
        throttle.handleThrottle({} as any, 30)
        toast.error(throttle.message)
      } else {
        const unreachable = res.error.includes(ApiErrorCode.SERVICE_DATABASE_UNAVAILABLE)
        toast.error(t(unreachable ? "errors.serviceUnavailable" : "errors.signIn"))
      }
    } else router.replace(redirect)
  }

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-[0.9375rem]" noValidate>
      {throttle.isThrottled && !isRegister && (
        <Banner tone="warn">{throttle.message}</Banner>
      )}
      <Field label={t("fields.username")} error={errors.username?.message}>
        <Input
          placeholder={t("fields.usernamePh")}
          autoComplete="username"
          disabled={!ready || (throttle.isThrottled && !isRegister)}
          {...register("username")}
        />
      </Field>

      {isRegister && (
        <Field label={t("fields.email")} error={errors.email?.message}>
          <Input type="email" placeholder={t("fields.emailPh")} autoComplete="email" {...register("email")} />
        </Field>
      )}

      <Field label={t("fields.password")} error={errors.password?.message}>
        <PasswordField
          autoComplete={isRegister ? "new-password" : "current-password"}
          showLabel={t("fields.show")}
          hideLabel={t("fields.hide")}
          disabled={!ready || (throttle.isThrottled && !isRegister)}
          {...register("password")}
        />
      </Field>

      {isRegister && <PasswordRequirements value={watch("password") ?? ""} />}

      {isRegister && (
        <Field label={t("fields.confirm")} error={errors.confirmPassword?.message}>
          <PasswordField
            autoComplete="new-password"
            showLabel={t("fields.show")}
            hideLabel={t("fields.hide")}
            disabled={!ready}
            {...register("confirmPassword")}
          />
        </Field>
      )}

      {!isRegister && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => router.push("/recuperar")}
            className="inline-flex min-h-6 items-center font-body text-13 font-medium text-accent hover:text-accent-bright hover:underline focus-ring"
          >
            {t("forgot")}
          </button>
        </div>
      )}

      <Button
        type="submit"
        variant="pri"
        loading={isSubmitting}
        disabled={!ready || (throttle.isThrottled && !isRegister)}
        className="mt-0.5 w-full"
      >
        {throttle.isThrottled && !isRegister ? throttle.buttonLabel : isRegister ? t("submit.register") : t("submit.login")}
      </Button>
    </form>
  )
}
