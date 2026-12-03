"use client";

import { Input } from "@/components/ui/input";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resetPasswordSchema } from "@/app/lib/auth/form";
import { resetPasswordAction } from "@/app/lib/auth/actions";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: z.infer<typeof resetPasswordSchema>) {
    setIsLoading(true);
    setError(null);
    try {
      const result = await resetPasswordAction({
        token,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/login?reset=1");
      router.refresh();
    } catch {
      setError("Не удалось сохранить пароль. Попробуйте позже.");
    } finally {
      setIsLoading(false);
    }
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
            <FieldLabel htmlFor="password">Новый пароль</FieldLabel>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.password.message}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Не менее 8 символов, буквы и цифры
              </p>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="confirmPassword">
              Подтверждение пароля
            </FieldLabel>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...form.register("confirmPassword")}
            />
            {form.formState.errors.confirmPassword ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.confirmPassword.message}
              </p>
            ) : null}
          </Field>
        </FieldGroup>
        <div className="flex flex-col flex-wrap gap-3">
          <Button disabled={isLoading} type="submit" className="min-h-10">
            Сохранить пароль{" "}
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          </Button>
          <Link href="/login" className="text-sm text-gray-500">
            Вернуться к{" "}
            <span className="text-md text-gray-800 dark:text-gray-200">
              входу
            </span>
          </Link>
        </div>
      </form>
    </>
  );
}
