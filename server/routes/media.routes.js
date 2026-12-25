import express, { Router } from "express";
import { requireManager } from "../middleware/requireManager.js";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from "../services/media.service.js";
import {
  serveFileHandler,
  siteImagesHandler,
  listMediaHandler,
  uploadMediaHandler,
  replaceMediaHandler,
  updateMediaHandler,
  deleteMediaHandler,
} from "../controllers/media.controller.js";

const router = Router();

// Image bodies are sent raw (not base64) to stay under hosting size limits.
// The service re-checks the real file type from its bytes.
const rawImage = express.raw({ type: ALLOWED_IMAGE_TYPES, limit: MAX_UPLOAD_BYTES });

function requireImageBody(req, res, next) {
  if (!ALLOWED_IMAGE_TYPES.includes(String(req.headers["content-type"] || "").split(";")[0].trim())) {
    return res.status(415).json({ message: "Only JPG, PNG and WebP images can be uploaded." });
  }
  next();
}

function handleBodyErrors(err, _req, res, next) {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: `Images must be ${MAX_UPLOAD_BYTES / 1024 / 1024} MB or smaller.` });
  }
  next(err);
}

// Public: stored image files, and the current image for each website section.
router.get("/media/file/:id", serveFileHandler);
router.get("/site-images", siteImagesHandler);

// Admin-only media library management.
router.get("/admin/media", requireManager, listMediaHandler);
router.post("/admin/media/upload", requireManager, requireImageBody, rawImage, handleBodyErrors, uploadMediaHandler);
router.post("/admin/media/:id/replace", requireManager, requireImageBody, rawImage, handleBodyErrors, replaceMediaHandler);
router.patch("/admin/media/:id", requireManager, updateMediaHandler);
router.delete("/admin/media/:id", requireManager, deleteMediaHandler);

export default router;
