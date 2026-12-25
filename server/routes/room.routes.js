import { Router } from "express";
import { requireManager } from "../middleware/requireManager.js";
import { validateBody } from "../middleware/validateBody.js";
import { createRoomSchema, updateRoomSchema } from "../validation/room.schema.js";
import {
  getPublicRoomsHandler,
  getPublicRoomHandler,
  getAdminRoomsHandler,
  createRoomHandler,
  updateRoomHandler,
  deleteRoomHandler,
} from "../controllers/room.controller.js";

const router = Router();

// Public endpoints used by the website (published rooms only).
router.get("/rooms", getPublicRoomsHandler);
router.get("/rooms/:id", getPublicRoomHandler);

// Admin-only endpoints.
router.get("/admin/rooms", requireManager, getAdminRoomsHandler);
router.post("/admin/rooms", requireManager, validateBody(createRoomSchema), createRoomHandler);
router.put("/admin/rooms/:id", requireManager, validateBody(updateRoomSchema), updateRoomHandler);
router.delete("/admin/rooms/:id", requireManager, deleteRoomHandler);

export default router;
