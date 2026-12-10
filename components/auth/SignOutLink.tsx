"use client";

import { Button } from "../ui/button";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { config } from "@/proxy";

export function SignOutLink({ children, className }: { children?: React.ReactNode, className?: string }) {
  const { data: session } = useSession();
  const router = useRouter();
  const handleSignOut = async () => {
    const currentUrl = window.location.href;
    if (config.matcher.some(pattern => currentUrl.includes(pattern))) {
      await signOut({ redirect: true, callbackUrl: "/login" });
    } else {
      await signOut({ redirect: false });
    }
  };

  return <div className="cursor-pointer p-2" onClick={handleSignOut}>{children? children : "Выйти"}</div>;
}