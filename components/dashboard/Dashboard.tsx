"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import StudentDashboard from "./StudentDashboard";
import TeacherDashboard from "./TeacherDashboard";
import AdminDashboard from "./AdminDashboard";
import Loading from "@/components/layout/loading";

export default function DashboardView() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return <Loading text="Загрузка…" />;
  }

  if (status === "unauthenticated" || !session?.user) {
    return null;
  }

  if (session.user.role === "student") {
    return <StudentDashboard />;
  }
  if (session.user.role === "teacher") {
    return <TeacherDashboard />;
  }
  return <AdminDashboard />;
}
