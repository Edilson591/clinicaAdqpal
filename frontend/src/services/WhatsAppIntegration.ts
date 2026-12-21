import type { ApiResponse } from "../types/api";
import type {
  WhatsAppIntegrationDetails,
  WhatsAppOperationalStatus,
} from "../types/whatsappIntegration";
import api from "./api";

function responseData<T>(response: { data: ApiResponse<T> }): T {
  if (!response.data.data) throw new Error("Resposta da integração indisponível.");
  return response.data.data;
}

export const whatsappIntegrationService = {
  getStatus: async (): Promise<WhatsAppIntegrationDetails> =>
    responseData(
      await api.get<ApiResponse<WhatsAppIntegrationDetails>>(
        "/integrations/whatsapp/status",
      ),
    ),

  connect: async (): Promise<WhatsAppIntegrationDetails> =>
    responseData(
      await api.post<ApiResponse<WhatsAppIntegrationDetails>>(
        "/integrations/whatsapp/connect",
      ),
    ),

  disconnect: async (): Promise<WhatsAppIntegrationDetails> =>
    responseData(
      await api.post<ApiResponse<WhatsAppIntegrationDetails>>(
        "/integrations/whatsapp/disconnect",
      ),
    ),

  getOperationalStatus: async (): Promise<WhatsAppOperationalStatus> =>
    responseData(
      await api.get<ApiResponse<WhatsAppOperationalStatus>>(
        "/integrations/whatsapp/operational-status",
      ),
    ),
};
