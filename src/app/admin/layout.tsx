
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabaseClient();

  // Verify the logged-in user with Supabase.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  // Redirect users who are not logged in.
  if (authError || !user) {
    redirect("/login");
  }

  // Check the user's role in the profiles table.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  // Only admins can access admin pages.
  if (profileError || profile?.role !== "admin") {
    redirect("/");
  }

  return <>{children}</>;
}
