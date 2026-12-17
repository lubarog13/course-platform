"use client";

import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";

function isProtectedPath(pathname: string) {
  return (
    pathname.startsWith("/editor") ||
    pathname.startsWith("/user") ||
    pathname.includes("/learn")
  );
}

export function SignOutLink({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();

  const handleSignOut = async () => {
    if (isProtectedPath(pathname)) {
      await signOut({ redirect: true, callbackUrl: "/login" });
      return;
    }
    await signOut({ redirect: false });
  };

  return (
    <div
      className={className ?? "cursor-pointer p-2"}
      onClick={() => void handleSignOut()}
    >
      {children ?? "Выйти"}
    </div>
  );
}
