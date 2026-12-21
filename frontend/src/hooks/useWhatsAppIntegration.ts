import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { whatsappIntegrationService } from "../services/WhatsAppIntegration";

export const WHATSAPP_INTEGRATION_KEY = ["integrations", "whatsapp"] as const;
export const WHATSAPP_OPERATIONAL_KEY = [
  "integrations",
  "whatsapp",
  "operational-status",
] as const;

export function useWhatsAppIntegrationStatus() {
  return useQuery({
    queryKey: WHATSAPP_INTEGRATION_KEY,
    queryFn: whatsappIntegrationService.getStatus,
    retry: false,
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.status === "DISCONNECTED" ||
      query.state.data?.status === "CONNECTING"
        ? 5_000
        : false,
  });
}

export function useConnectWhatsApp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: whatsappIntegrationService.connect,
    gcTime: 0,
    onSuccess: (details) => {
      const { qrCode: _transientQrCode, ...statusDetails } = details;
      queryClient.setQueryData(WHATSAPP_INTEGRATION_KEY, statusDetails);
      queryClient.invalidateQueries({ queryKey: WHATSAPP_OPERATIONAL_KEY });
    },
  });
}

export function useDisconnectWhatsApp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: whatsappIntegrationService.disconnect,
    onSuccess: (details) => {
      queryClient.setQueryData(WHATSAPP_INTEGRATION_KEY, details);
      queryClient.invalidateQueries({ queryKey: WHATSAPP_OPERATIONAL_KEY });
    },
  });
}

export function useWhatsAppOperationalStatus() {
  return useQuery({
    queryKey: WHATSAPP_OPERATIONAL_KEY,
    queryFn: whatsappIntegrationService.getOperationalStatus,
    retry: false,
    staleTime: 30_000,
  });
}
