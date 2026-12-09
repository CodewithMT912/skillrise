
import { Suspense } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import CourseManager from "@/components/admin/CourseManager";

function CoursePageContent({
  slug,
}: {
  slug: string;
}) {
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <AdminSidebar />

      <main style={{ flex: 1, minWidth: 0 }}>
        <AdminHeader />
        <CourseManager slug={slug} />
      </main>
    </div>
  );
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <Suspense fallback={<div>Loading course manager...</div>}>
      <CoursePageContent slug={slug} />
    </Suspense>
  );
}
