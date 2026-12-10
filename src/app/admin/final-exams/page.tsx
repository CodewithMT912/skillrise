
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import FinalExamCourses from "@/components/admin/FinalExamCourses";

export default function FinalExamManagementPage() {
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <AdminSidebar />

      <main style={{ flex: 1, minWidth: 0 }}>
        <AdminHeader />
        <FinalExamCourses />
      </main>
    </div>
  );
}
