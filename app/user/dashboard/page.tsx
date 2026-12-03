import DashboardView from "@/components/dashboard/Dashboard";

export default function DashboardPage() {
  return (
    <div className="container mx-auto p-4 min-h-screen">
      <h1 className="text-2xl font-bold my-8">Аналитика пользователя</h1>
      <DashboardView />
    </div>
  );
}