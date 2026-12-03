import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex h-screen w-full max-w-md flex-col items-center justify-center px-4">
      <h1 className="w-full text-2xl font-bold">Восстановление пароля</h1>
      <p className="mb-4 w-full text-sm text-gray-500">
        Укажите email аккаунта — мы пришлём ссылку для сброса пароля
      </p>
      <div className="w-full max-w-md">
        <Suspense>
          <ForgotPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
