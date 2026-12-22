import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../features/auth/types";
import { useAuthStore } from "../stores/authStore";
import { PermissionGuardRoute } from "./ProtectedRoute";

vi.mock("../stores/authStore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../stores/authStore")>();
  const useAuthStoreMock = Object.assign(
    (
      selector?: (
        state: ReturnType<typeof actual.useAuthStore.getState>,
      ) => unknown,
    ) => {
      const state = actual.useAuthStore.getState();
      return selector ? selector(state) : state;
    },
    actual.useAuthStore,
  );
  return {
    ...actual,
    useAuthStore: useAuthStoreMock,
  };
});

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    Navigate: ({ to, replace }: { to: string; replace?: boolean }) => (
      <div data-redirect-to={to} data-replace={String(Boolean(replace))} />
    ),
  };
});

const renderTeacherTrustRoute = (user: AuthUser | null) => {
  if (user) {
    useAuthStore.getState().login("mock-token", "mock-refresh", user);
  }

  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/teacher-trust"]}>
      <Routes>
        <Route
          path="/teacher-trust"
          element={
            <PermissionGuardRoute permission="teacher_trust">
              <div>Teacher Trust Page</div>
            </PermissionGuardRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
};

describe("PermissionGuardRoute", () => {
  const baseUser: AuthUser = {
    accountId: 10,
    username: "staff_user",
    email: "staff@catspeak.com",
    roleId: 3,
    roleName: "Staff",
    permissions: [],
  };

  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it("blocks Staff without teacher_trust permission from /teacher-trust and redirects to /", () => {
    const html = renderTeacherTrustRoute({
      ...baseUser,
      roleId: 3,
      roleName: "Staff",
      permissions: [],
    });

    expect(html).not.toContain("Teacher Trust Page");
    expect(html).toContain('data-redirect-to="/"');
    expect(html).toContain('data-replace="true"');
  });

  it("allows Staff with teacher_trust permission to access /teacher-trust", () => {
    const html = renderTeacherTrustRoute({
      ...baseUser,
      roleId: 3,
      roleName: "Staff",
      permissions: ["teacher_trust"],
    });

    expect(html).toContain("Teacher Trust Page");
    expect(html).not.toContain("data-redirect-to");
  });

  it("allows Admin without explicit permissions to access /teacher-trust", () => {
    const html = renderTeacherTrustRoute({
      ...baseUser,
      roleId: 1,
      roleName: "Admin",
      permissions: [],
    });

    expect(html).toContain("Teacher Trust Page");
    expect(html).not.toContain("data-redirect-to");
  });
});
