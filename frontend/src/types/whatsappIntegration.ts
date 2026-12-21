export type WhatsAppIntegrationStatus =
  | "NOT_CONFIGURED"
  | "INSTANCE_NOT_FOUND"
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "UNAVAILABLE"
  | "ERROR";

export interface WhatsAppAccount {
  maskedNumber?: string;
  name?: string;
}

export interface WhatsAppIntegrationDetails {
  status: WhatsAppIntegrationStatus;
  qrCode?: string | null;
  account?: WhatsAppAccount | null;
  checkedAt?: string | null;
  instanceName?: string | null;
}

export interface WhatsAppOperationalStatus {
  status: "CONNECTED" | "DISCONNECTED" | "UNKNOWN";
  checkedAt?: string | null;
}
