import { DomainError } from "../../domain/errors/DomainError";
import type {
  IWhatsappConnectionStateRepository,
  WhatsappConnectionStatus,
} from "../../domain/repositories/IWhatsappConnectionStateRepository";
import type { EvolutionConfig } from "../../config/evolution";
import { getEvolutionConfig } from "../../config/evolution";
import {
  EvolutionClient,
  EvolutionClientError,
  type EvolutionConnectionState,
  type EvolutionInstance,
} from "../../infrastructure/services/EvolutionClient";

export interface WhatsappConnectionView {
  status: WhatsappConnectionStatus;
  instanceName: string | null;
  account: { maskedNumber: string } | null;
  checkedAt: string;
  qrCode?: string | null;
}

export class WhatsappConnectionService {
  constructor(
    private readonly repository: IWhatsappConnectionStateRepository,
    private readonly readConfig: () => EvolutionConfig | null = getEvolutionConfig,
    private readonly createClient: (config: EvolutionConfig) => EvolutionClient =
      (config) => new EvolutionClient(config),
  ) {}

  async reconcile(signalAt?: Date): Promise<WhatsappConnectionView> {
    const checkedAt = new Date();
    const config = this.readConfig();
    if (!config) return this.view("NOT_CONFIGURED", null, null, checkedAt);

    const client = this.createClient(config);
    try {
      const instance = await client.fetchInstance();
      if (!instance) {
        await this.persist(config, "INSTANCE_NOT_FOUND", checkedAt, signalAt);
        return this.view("INSTANCE_NOT_FOUND", config.instance, null, checkedAt);
      }

      const state = await client.getConnectionState();
      const status = normalizeStatus(state);
      await this.persist(config, status, checkedAt, signalAt);
      return this.view(status, config.instance, maskAccount(instance), checkedAt);
    } catch (error) {
      const status = statusFromError(error);
      await this.persist(config, status, checkedAt, signalAt);
      return this.view(status, config.instance, null, checkedAt);
    }
  }

  async connect(): Promise<WhatsappConnectionView> {
    const before = await this.reconcile();
    if (before.status === "CONNECTED") return { ...before, qrCode: null };
    this.assertActionAllowed(before);

    const config = this.readConfig()!;
    const result = await this.runAction(() => this.createClient(config).connect());
    const after = await this.reconcile();
    return { ...after, qrCode: after.status === "CONNECTED" ? null : result.qrCode };
  }

  async disconnect(): Promise<WhatsappConnectionView> {
    const before = await this.reconcile();
    if (before.status === "DISCONNECTED") return before;
    this.assertActionAllowed(before);

    const config = this.readConfig()!;
    await this.runAction(() => this.createClient(config).logout());
    return this.reconcile();
  }

  private assertActionAllowed(view: WhatsappConnectionView): void {
    if (view.status === "NOT_CONFIGURED") {
      throw new DomainError("Integração WhatsApp não configurada.", 503);
    }
    if (view.status === "INSTANCE_NOT_FOUND") {
      throw new DomainError("Instância WhatsApp configurada não encontrada.", 409);
    }
    if (view.status === "UNAVAILABLE" || view.status === "ERROR") {
      throw new DomainError("Não foi possível confirmar o estado do WhatsApp.", 503);
    }
  }

  private async runAction<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch {
      throw new DomainError("Operação indisponível na integração WhatsApp.", 503);
    }
  }

  private async persist(
    config: EvolutionConfig,
    status: WhatsappConnectionStatus,
    checkedAt: Date,
    lastSignalAt?: Date,
  ): Promise<void> {
    await this.repository.save({
      environment: config.environment,
      instanceName: config.instance,
      status,
      checkedAt,
      ...(lastSignalAt ? { lastSignalAt } : {}),
    });
  }

  private view(
    status: WhatsappConnectionStatus,
    instanceName: string | null,
    account: { maskedNumber: string } | null,
    checkedAt: Date,
  ): WhatsappConnectionView {
    return { status, instanceName, account, checkedAt: checkedAt.toISOString() };
  }
}

function normalizeStatus(state: EvolutionConnectionState): WhatsappConnectionStatus {
  if (state === "open") return "CONNECTED";
  if (state === "connecting") return "CONNECTING";
  if (state === "close") return "DISCONNECTED";
  return "ERROR";
}

function statusFromError(error: unknown): WhatsappConnectionStatus {
  if (!(error instanceof EvolutionClientError)) return "UNAVAILABLE";
  if (error.kind === "NOT_FOUND") return "INSTANCE_NOT_FOUND";
  if (error.kind === "INVALID_RESPONSE") return "ERROR";
  return "UNAVAILABLE";
}

function maskAccount(instance: EvolutionInstance): { maskedNumber: string } | null {
  const raw = instance.number ?? instance.ownerJid;
  const digits = raw?.replace(/\D/g, "");
  if (!digits || digits.length < 4) return null;
  return { maskedNumber: `***${digits.slice(-4)}` };
}
