"use client";

import StudentDashboard from "./StudentDashboard";
import TeacherDashboard from "./TeacherDashboard";
import AdminDashboard from "./AdminDashboard";
import { useSession } from "next-auth/react";

export default function DashboardView() {
    const { data: session } = useSession();

  return <>
  {session?.user.role === "student"?
    <StudentDashboard />
    :
    session?.user.role === "teacher"?
    <TeacherDashboard />
    :
    <AdminDashboard />
}
  </>
}