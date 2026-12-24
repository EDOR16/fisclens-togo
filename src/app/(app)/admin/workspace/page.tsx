"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { WorkspaceAdmin } from "@/components/admin/workspace-admin";

// La vraie protection est côté serveur (requireSuperAdmin sur /api/v1/admin/workspace).
export default function WorkspaceAdminPage() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user && !user.isSuperAdmin) router.replace("/dashboard");
  }, [user, router]);

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!user.isSuperAdmin) return null;
  return <WorkspaceAdmin />;
}
