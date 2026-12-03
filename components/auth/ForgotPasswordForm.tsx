"use client";

import { Input } from "@/components/ui/input";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { forgotPasswordSchema } from "@/app/lib/auth/form";
import { requestPasswordResetAction } from "@/app/lib/auth/actions";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { Loader2 } from "lucide-react";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: z.infer<typeof forgotPasswordSchema>) {
    setIsLoading(true);
    setError(null);
    try {
      const result = await requestPasswordResetAction(values);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSent(true);
    } catch {
      setError("Не удалось отправить письмо. Попробуйте позже.");
    } finally {
      setIsLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="flex w-full max-w-md flex-col gap-4">
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-900 dark:text-emerald-100">
          Если аккаунт с таким email существует, мы отправили ссылку для сброса
          пароля. Проверьте почту — ссылка действует 1 час.
        </p>
        <Link href="/login" className="text-sm text-gray-500">
          Вернуться к{" "}
          <span className="text-md text-gray-800 dark:text-gray-200">
            входу
          </span>
        </Link>
      </div>
    );
  }

  return (
    <>
      {error ? (
        <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <form
        className="flex w-full max-w-md flex-col gap-4"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.email.message}
              </p>
            ) : null}
          </Field>
        </FieldGroup>
        <div className="flex flex-col flex-wrap gap-3">
          <Button disabled={isLoading} type="submit" className="min-h-10">
            Отправить ссылку{" "}
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          </Button>
          <Link href="/login" className="text-sm text-gray-500">
            Вспомнили пароль?{" "}
            <span className="text-md text-gray-800 dark:text-gray-200">
              Войти
            </span>
          </Link>
        </div>
      </form>
    </>
  );
}
