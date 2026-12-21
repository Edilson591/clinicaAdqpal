import { Outlet } from "react-router-dom";
import { usePermissions } from "../../context/PermissionsContext";
import { AcessoNegado } from "./AcessoNegado";

export function IntegrationsGuard() {
  const { canManageIntegrations } = usePermissions();

  return canManageIntegrations ? (
    <Outlet />
  ) : (
    <AcessoNegado allowedRoles="Administrador" />
  );
}
