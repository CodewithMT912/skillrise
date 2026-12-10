
"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import FinalExamManager from "@/components/admin/FinalExamManager";

function FinalExamPageContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <AdminSidebar />

      <main style={{ flex: 1, minWidth: 0 }}>
        <AdminHeader />
        <FinalExamManager slug={slug} />
      </main>
    </div>
  );
}

export default function FinalExamPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 40 }}>
          <Loader2 size={30} />
          Loading examination...
        </div>
      }
    >
      <FinalExamPageContent />
    </Suspense>
  );
}
