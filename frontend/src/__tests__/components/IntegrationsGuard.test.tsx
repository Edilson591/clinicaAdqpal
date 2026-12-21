import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { IntegrationsGuard } from "../../components/ui/IntegrationsGuard";
import { usePermissions } from "../../context/PermissionsContext";

vi.mock("../../context/PermissionsContext", () => ({ usePermissions: vi.fn() }));
vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ user: { roleId: 3 }, logout: vi.fn() }),
}));

function renderGuard(allowed: boolean) {
  vi.mocked(usePermissions).mockReturnValue({
    canAccessFinanceiro: false,
    canAccessUsers: false,
    canAccessNotas: false,
    canAccessRh: false,
    canAccessDocumentos: false,
    canManageIntegrations: allowed,
  });
  render(
    <MemoryRouter initialEntries={["/configuracoes/implementacoes"]}>
      <Routes>
        <Route element={<IntegrationsGuard />}>
          <Route path="/configuracoes/implementacoes" element={<div>Integração autorizada</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("IntegrationsGuard", () => {
  it("renders the route for administrators", () => {
    renderGuard(true);
    expect(screen.getByText("Integração autorizada")).toBeInTheDocument();
  });

  it("blocks direct access without integration permission", () => {
    renderGuard(false);
    expect(screen.getByText("Acesso Restrito")).toBeInTheDocument();
  });
});
