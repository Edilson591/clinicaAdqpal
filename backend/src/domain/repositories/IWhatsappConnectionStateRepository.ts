export type WhatsappConnectionStatus =
  | "NOT_CONFIGURED"
  | "INSTANCE_NOT_FOUND"
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "UNAVAILABLE"
  | "ERROR";

export interface SavedWhatsappConnectionState {
  environment: string;
  instanceName: string;
  status: WhatsappConnectionStatus;
  checkedAt: Date;
  lastSignalAt: Date | null;
}

export interface IWhatsappConnectionStateRepository {
  save(state: Omit<SavedWhatsappConnectionState, "lastSignalAt"> & { lastSignalAt?: Date }): Promise<void>;
}
