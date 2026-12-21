import { DomainError } from "../../domain/errors/DomainError";
import { INotificationService } from "../../domain/services/INotificationService";
import { requireEvolutionConfig } from "../../config/evolution";
import { EvolutionClient } from "./EvolutionClient";

// =============================================================================
// EVOLUTION API SERVICE
// Docs: https://doc.evolution-api.com
// =============================================================================

export interface WhatsAppMessage {
  number: string; // international format without '+': "5511999999999"
  text: string; // text message content
}

export class WhatsAppService implements INotificationService {
  private readonly client: EvolutionClient;

  constructor() {
    this.client = new EvolutionClient(requireEvolutionConfig());
  }

  /**
   * Normalizes a phone number to international format without '+'.
   * Accepts: +5511999999999, 5511999999999, 011999999999
   */
  static normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, "");
    const nationalNumber =
      digits.startsWith("55") && (digits.length === 12 || digits.length === 13)
        ? digits.slice(2)
        : digits;
    const withoutTrunkPrefix = nationalNumber.startsWith("0")
      ? nationalNumber.slice(1)
      : nationalNumber;
    const normalized = `55${withoutTrunkPrefix}`;

    if (!/^55\d{10,11}$/.test(normalized)) {
      throw new DomainError("Telefone inválido para envio pelo WhatsApp.", 400);
    }

    return normalized;
  }

  async sendTextMessage(message: WhatsAppMessage): Promise<void> {
    const normalizedPhone = WhatsAppService.normalizePhone(message.number);

    try {
      await this.client.sendText(normalizedPhone, message.text);
    } catch {
      console.error("[WhatsApp] Falha sanitizada ao enviar mensagem pela Evolution API.");
      throw new DomainError("Falha ao enviar mensagem WhatsApp.", 502);
    }
  }
}
