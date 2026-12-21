import { createContext, useContext } from "react";


interface PermissionsContextValue {
  /** Usuário pode visualizar e operar a área financeira */
  canAccessFinanceiro: boolean;
  /** Usuário pode gerenciar usuários do sistema (Admin e Suporte de TI) */
  canAccessUsers: boolean;

  canAccessNotas: boolean;
  canAccessRh: boolean;
  canAccessDocumentos: boolean;
  /** Usuário pode consultar e operar integrações administrativas */
  canManageIntegrations: boolean;
}

export const PermissionsContext = createContext<PermissionsContextValue>({
  canAccessFinanceiro: false,
  canAccessUsers: false,
  canAccessNotas: false,
  canAccessRh: false,
  canAccessDocumentos: false,
  canManageIntegrations: false,
});



/** Hook para consumir permissões em qualquer componente dentro do AppLayout */
export function usePermissions() {
  return useContext(PermissionsContext);
}
