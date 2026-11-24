import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { hasAdminAccess, isTokenValid, useAuthStore } from "../stores/authStore";
import { ensureValidAccessToken } from "../lib/axios";
import ScrollToTop from "../components/common/ScrollToTop";
import PageLoader from "./PageLoader";

export const ProtectedRoute = () => {
  const { isAuthenticated, token, refreshToken, user, logout } = useAuthStore();
  const location = useLocation();
  const canAccessAdmin = isAuthenticated && hasAdminAccess(user);

  useEffect(() => {
    if (isAuthenticated && !canAccessAdmin) {
      logout();
      return;
    }

    if (canAccessAdmin && !isTokenValid(token)) {
      if (!refreshToken) {
        logout();
        return;
      }

      void ensureValidAccessToken();
    }
  }, [canAccessAdmin, isAuthenticated, logout, refreshToken, token]);

  if (isAuthenticated && !canAccessAdmin) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isTokenValid(token)) {
    return <PageLoader />;
  }

  return (
    <>
      <ScrollToTop />
      <Outlet />
    </>
  );
};

export const PermissionGuardRoute = ({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactElement;
}) => {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" replace />;
  if (user.roleId === 1 || user.roleId === 3 || user.roleName === "Admin")
    return children;
  if (user.permissions?.includes(permission)) return children;
  return <Navigate to="/" replace />;
};
