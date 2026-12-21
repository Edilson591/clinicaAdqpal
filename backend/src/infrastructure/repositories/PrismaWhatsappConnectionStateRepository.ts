import type { PrismaClient } from "@prisma/client";
import type {
  IWhatsappConnectionStateRepository,
  SavedWhatsappConnectionState,
} from "../../domain/repositories/IWhatsappConnectionStateRepository";

export class PrismaWhatsappConnectionStateRepository implements IWhatsappConnectionStateRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(
    state: Omit<SavedWhatsappConnectionState, "lastSignalAt"> & { lastSignalAt?: Date },
  ): Promise<void> {
    await this.prisma.evolutionWhatsappState.upsert({
      where: {
        environment_instanceName: {
          environment: state.environment,
          instanceName: state.instanceName,
        },
      },
      create: {
        environment: state.environment,
        instanceName: state.instanceName,
        status: state.status,
        checkedAt: state.checkedAt,
        ...(state.lastSignalAt ? { lastSignalAt: state.lastSignalAt } : {}),
      },
      update: {
        status: state.status,
        checkedAt: state.checkedAt,
        ...(state.lastSignalAt ? { lastSignalAt: state.lastSignalAt } : {}),
      },
    });
  }
}
