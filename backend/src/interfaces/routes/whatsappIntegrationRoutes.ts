import { Router, type RequestHandler } from "express";
import { WhatsappIntegrationController } from "../controllers/WhatsappIntegrationController";
import { authMiddleware } from "../middlewares/authMiddleware";
import { requireRole, ROLES } from "../middlewares/requireRole";

export function createWhatsappIntegrationRouter(
  controller: WhatsappIntegrationController = new WhatsappIntegrationController(),
  authenticate: RequestHandler = authMiddleware,
): Router {
  const router = Router();
  const appointmentRoles = requireRole(
    ROLES.ADMIN,
    ROLES.STAFF,
    ROLES.DOCTOR,
    ROLES.RECEPTIONIST,
  );

  router.get("/operational-status", authenticate, appointmentRoles, controller.operationalStatus.bind(controller));
  router.get("/status", authenticate, requireRole(ROLES.ADMIN), controller.status.bind(controller));
  router.post("/connect", authenticate, requireRole(ROLES.ADMIN), controller.connect.bind(controller));
  router.post("/disconnect", authenticate, requireRole(ROLES.ADMIN), controller.disconnect.bind(controller));
  return router;
}

export default createWhatsappIntegrationRouter();
