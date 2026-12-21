CREATE TYPE "WhatsappConnectionStatus" AS ENUM ('NOT_CONFIGURED', 'INSTANCE_NOT_FOUND', 'DISCONNECTED', 'CONNECTING', 'CONNECTED', 'UNAVAILABLE', 'ERROR');

CREATE TABLE "evolution_whatsapp_states" (
  "id" TEXT NOT NULL,
  "environment" TEXT NOT NULL,
  "instance_name" TEXT NOT NULL,
  "status" "WhatsappConnectionStatus" NOT NULL,
  "checked_at" TIMESTAMP(3) NOT NULL,
  "last_signal_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "evolution_whatsapp_states_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "evolution_whatsapp_states_environment_instance_name_key"
  ON "evolution_whatsapp_states"("environment", "instance_name");
