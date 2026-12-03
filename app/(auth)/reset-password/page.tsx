import Link from "next/link";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: PageProps) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className="mx-auto flex h-screen w-full max-w-md flex-col items-center justify-center px-4">
        <h1 className="w-full text-2xl font-bold">Нет токена</h1>
        <p className="mb-6 w-full text-sm text-muted-foreground">
          В ссылке отсутствует параметр сброса. Запросите письмо ещё раз.
        </p>
        <div className="flex w-full gap-3">
          <Link href="/forgot-password" className={cn(buttonVariants())}>
            Запросить снова
          </Link>
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Войти
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-screen w-full max-w-md flex-col items-center justify-center px-4">
      <h1 className="w-full text-2xl font-bold">Новый пароль</h1>
      <p className="mb-4 w-full text-sm text-gray-500">
        Придумайте новый пароль для входа в аккаунт
      </p>
      <div className="w-full max-w-md">
        <Suspense>
          <ResetPasswordForm token={token} />
        </Suspense>
      </div>
    </div>
  );
}
