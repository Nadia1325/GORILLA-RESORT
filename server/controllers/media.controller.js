import * as mediaService from "../services/media.service.js";

function sendServiceError(res, error, fallbackMessage) {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Images must be 4 MB or smaller." });
  }
  console.error(fallbackMessage, error);
  res.status(500).json({ message: fallbackMessage });
}

// Upload metadata travels in the query string; the body is the raw image.
function uploadMeta(query) {
  const pick = (key) => (typeof query[key] === "string" ? query[key] : undefined);
  return {
    name: pick("name"),
    description: pick("description"),
    category: pick("category"),
    altText: pick("altText"),
    slotKey: pick("slotKey"),
    width: pick("width"),
    height: pick("height"),
  };
}

export async function serveFileHandler(req, res) {
  try {
    const file = await mediaService.getMediaFile(req.params.id);
    res.set({
      "Content-Type": file.mimeType,
      // File ids never change content: replacing an image creates a new file.
      "Cache-Control": "public, max-age=31536000, immutable",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(file.data);
  } catch (error) {
    sendServiceError(res, error, "Could not load image.");
  }
}

export async function siteImagesHandler(_req, res) {
  try {
    res.set("Cache-Control", "no-store");
    res.json(await mediaService.getSiteImages());
  } catch (error) {
    sendServiceError(res, error, "Could not load website images.");
  }
}

export async function listMediaHandler(_req, res) {
  try {
    res.json(await mediaService.listMedia());
  } catch (error) {
    sendServiceError(res, error, "Could not load the media library.");
  }
}

export async function uploadMediaHandler(req, res) {
  try {
    const asset = await mediaService.createAssetFromUpload(req.body, uploadMeta(req.query));
    res.status(201).json(asset);
  } catch (error) {
    sendServiceError(res, error, "Could not upload image.");
  }
}

export async function replaceMediaHandler(req, res) {
  try {
    const asset = await mediaService.replaceAsset(req.params.id, req.body, uploadMeta(req.query));
    res.json(asset);
  } catch (error) {
    sendServiceError(res, error, "Could not replace image.");
  }
}

export async function updateMediaHandler(req, res) {
  try {
    const asset = await mediaService.updateAsset(req.params.id, req.body || {});
    res.json(asset);
  } catch (error) {
    sendServiceError(res, error, "Could not update image.");
  }
}

export async function deleteMediaHandler(req, res) {
  try {
    const result = await mediaService.deleteAsset(req.params.id, { force: req.query.force === "1" });
    res.json({ message: "Image deleted.", ...result });
  } catch (error) {
    sendServiceError(res, error, "Could not delete image.");
  }
}
