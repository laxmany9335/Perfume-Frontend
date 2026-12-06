import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";

function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-canvas px-4">
      <div className="flex flex-col items-center gap-4">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink/20 border-t-olive" />
        <p className="mono-label text-ink/55">{label}</p>
      </div>
    </div>
  );
}

function redirectToLogin(): void {
  if (typeof window === "undefined") return;
  const redirect = `${window.location.pathname}${window.location.search}`;
  window.location.replace(`/login?redirect=${encodeURIComponent(redirect)}`);
}

function redirectHome(): void {
  if (typeof window === "undefined") return;
  window.location.replace("/");
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!loading && !isAuthenticated) redirectToLogin();
  }, [loading, isAuthenticated]);

  if (loading || !isAuthenticated) {
    return <FullPageLoader label="Checking your session" />;
  }
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated, isAdmin } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      redirectToLogin();
      return;
    }
    if (!isAdmin) redirectHome();
  }, [loading, isAuthenticated, isAdmin]);

  if (loading || !isAuthenticated || !isAdmin) {
    return <FullPageLoader label="Verifying access" />;
  }
  return <>{children}</>;
}
