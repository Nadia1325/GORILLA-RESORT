import { prisma } from "../db.js";
import { httpError } from "../httpError.js";
import { appendAudit } from "./audit.service.js";
import { SITE_IMAGE_SLOTS, SITE_IMAGE_SLOT_KEYS, MEDIA_CATEGORIES } from "../config/siteImageSlots.js";

// Vercel rejects request bodies over 4.5 MB, so uploads are capped just under
// that. The dashboard shrinks larger photos in the browser before sending.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const FILE_URL_PREFIX = "/api/media/file/";

export const fileUrl = (fileId) => `${FILE_URL_PREFIX}${fileId}`;

export function fileIdFromUrl(url = "") {
  return String(url).startsWith(FILE_URL_PREFIX) ? String(url).slice(FILE_URL_PREFIX.length) : null;
}

export const roomLabel = (room) => `Room ${room.numeral} · ${room.volcano}`;

// Trust the bytes, not the declared Content-Type.
export function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { mime: "image/jpeg", format: "JPEG" };
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", format: "PNG" };
  }
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return { mime: "image/webp", format: "WEBP" };
  }
  return null;
}

export function formatFromUrl(url = "") {
  const clean = String(url).split("?")[0].toLowerCase();
  const ext = clean.slice(clean.lastIndexOf(".") + 1);
  if (ext === "jpg" || ext === "jpeg") return "JPEG";
  if (ext === "png") return "PNG";
  if (ext === "webp") return "WEBP";
  if (ext === "gif") return "GIF";
  return "";
}

// Only site-relative paths and http(s) URLs may be stored as image sources.
export function isSafeImageUrl(url) {
  const value = String(url || "").trim();
  if (!value) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  return /^https?:\/\/[^\s"'<>]+$/i.test(value);
}

function cleanText(value, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function cleanDimension(value) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 && n < 100000 ? n : null;
}

async function storeImageBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw httpError(400, "No image file was received.");
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw httpError(413, `Images must be ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB or smaller.`);
  }
  const type = detectImageType(buffer);
  if (!type) throw httpError(415, "Only JPG, PNG and WebP images can be uploaded.");
  const file = await prisma.mediaFile.create({
    data: { data: buffer, mimeType: type.mime, size: buffer.length },
    select: { id: true, mimeType: true, size: true },
  });
  return { file, type };
}

// File rows never change, so recently served images are kept in memory to
// avoid re-reading them from the database on every request.
const FILE_CACHE_LIMIT = 64 * 1024 * 1024;
const fileCache = new Map();
let fileCacheBytes = 0;

export async function getMediaFile(id) {
  const key = String(id);
  if (fileCache.has(key)) {
    const cached = fileCache.get(key);
    fileCache.delete(key);
    fileCache.set(key, cached);
    return cached;
  }
  const file = await prisma.mediaFile.findUnique({ where: { id: key } });
  if (!file) throw httpError(404, "Image not found.");
  const entry = { mimeType: file.mimeType, size: file.size, data: Buffer.from(file.data) };
  fileCache.set(key, entry);
  fileCacheBytes += entry.data.length;
  for (const [oldKey, old] of fileCache) {
    if (fileCacheBytes <= FILE_CACHE_LIMIT) break;
    fileCache.delete(oldKey);
    fileCacheBytes -= old.data.length;
  }
  return entry;
}

function forgetCachedFile(id) {
  const cached = fileCache.get(id);
  if (cached) {
    fileCache.delete(id);
    fileCacheBytes -= cached.data.length;
  }
}

// Deletes stored bytes once nothing (no asset, no room) points at them anymore.
async function deleteFileIfOrphaned(fileId) {
  if (!fileId) return;
  const url = fileUrl(fileId);
  const [assetRefs, roomRefs] = await Promise.all([
    prisma.mediaAsset.count({ where: { OR: [{ fileId }, { url }] } }),
    prisma.room.count({ where: { images: { has: url } } }),
  ]);
  if (assetRefs === 0 && roomRefs === 0) {
    await prisma.mediaFile.delete({ where: { id: fileId } }).catch(() => {});
    forgetCachedFile(fileId);
  }
}

function describeUsage(asset, rooms, slotsByKey) {
  const usage = [];
  if (asset.slotKey && slotsByKey.has(asset.slotKey)) {
    const slot = slotsByKey.get(asset.slotKey);
    usage.push({ type: "slot", key: slot.key, label: slot.label, page: slot.page });
  }
  for (const room of rooms) {
    const index = room.images.indexOf(asset.url);
    if (index === -1) continue;
    usage.push({
      type: "room",
      roomId: room.id,
      label: `${roomLabel(room)} · ${index === 0 ? "main photo" : `gallery photo ${index + 1}`}`,
      page: room.published ? "Rooms pages" : "Rooms pages (room is a draft)",
    });
  }
  return usage;
}

export async function listMedia() {
  const [assets, rooms] = await Promise.all([
    prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.room.findMany({ select: { id: true, numeral: true, volcano: true, images: true, published: true } }),
  ]);
  const slotsByKey = new Map(SITE_IMAGE_SLOTS.map((slot) => [slot.key, slot]));
  const items = assets.map((asset) => {
    const usage = describeUsage(asset, rooms, slotsByKey);
    return { ...asset, usage, inUse: usage.length > 0 };
  });
  const assignedSlots = new Map(assets.filter((a) => a.slotKey).map((a) => [a.slotKey, a.id]));
  return {
    assets: items,
    slots: SITE_IMAGE_SLOTS.map((slot) => ({ ...slot, assetId: assignedSlots.get(slot.key) || null })),
    categories: MEDIA_CATEGORIES,
    stats: {
      total: items.length,
      inUse: items.filter((a) => a.inUse).length,
      unused: items.filter((a) => !a.inUse).length,
    },
  };
}

// Public: slot key -> current image, for the website.
export async function getSiteImages() {
  const assets = await prisma.mediaAsset.findMany({
    where: { slotKey: { not: null } },
    select: { slotKey: true, url: true, altText: true },
  });
  const map = {};
  for (const asset of assets) {
    if (SITE_IMAGE_SLOT_KEYS.has(asset.slotKey)) map[asset.slotKey] = { url: asset.url, alt: asset.altText };
  }
  return map;
}

function validateSlotKey(slotKey) {
  if (slotKey === undefined) return undefined;
  if (slotKey === null || slotKey === "") return null;
  if (!SITE_IMAGE_SLOT_KEYS.has(String(slotKey))) throw httpError(400, "Unknown website section.");
  return String(slotKey);
}

function validateCategory(category) {
  const value = cleanText(category, 60);
  return value || "General";
}

export async function createAssetFromUpload(buffer, meta = {}) {
  const slotKey = validateSlotKey(meta.slotKey);
  const { file, type } = await storeImageBuffer(buffer);
  const url = fileUrl(file.id);
  const name = cleanText(meta.name, 160) || "Untitled image";

  const asset = await prisma.$transaction(async (tx) => {
    if (slotKey) await tx.mediaAsset.updateMany({ where: { slotKey }, data: { slotKey: null } });
    return tx.mediaAsset.create({
      data: {
        name,
        description: cleanText(meta.description, 1000),
        category: validateCategory(meta.category),
        altText: cleanText(meta.altText, 300),
        url,
        fileId: file.id,
        slotKey: slotKey || null,
        format: type.format,
        size: file.size,
        width: cleanDimension(meta.width),
        height: cleanDimension(meta.height),
        source: "upload",
      },
    });
  });

  await appendAudit("media_uploaded", { assetId: asset.id, name: asset.name, slotKey: asset.slotKey, size: asset.size });
  return asset;
}

export async function updateAsset(id, meta = {}) {
  const existing = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!existing) throw httpError(404, "Image not found.");
  const slotKey = validateSlotKey(meta.slotKey);

  const data = {};
  if (meta.name !== undefined) data.name = cleanText(meta.name, 160) || existing.name;
  if (meta.description !== undefined) data.description = cleanText(meta.description, 1000);
  if (meta.category !== undefined) data.category = validateCategory(meta.category);
  if (meta.altText !== undefined) data.altText = cleanText(meta.altText, 300);
  if (slotKey !== undefined) data.slotKey = slotKey;

  const asset = await prisma.$transaction(async (tx) => {
    if (slotKey) await tx.mediaAsset.updateMany({ where: { slotKey, NOT: { id } }, data: { slotKey: null } });
    return tx.mediaAsset.update({ where: { id }, data });
  });

  await appendAudit("media_updated", { assetId: id, name: asset.name, slotKey: asset.slotKey });
  return asset;
}

// Swaps the picture behind an asset. Everything that shows the asset — its
// website slot and any room galleries using its URL — switches to the new file.
export async function replaceAsset(id, buffer, meta = {}) {
  const existing = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!existing) throw httpError(404, "Image not found.");
  const { file, type } = await storeImageBuffer(buffer);
  const newUrl = fileUrl(file.id);
  const oldUrl = existing.url;

  const asset = await prisma.$transaction(async (tx) => {
    const rooms = await tx.room.findMany({ where: { images: { has: oldUrl } }, select: { id: true, images: true } });
    for (const room of rooms) {
      await tx.room.update({
        where: { id: room.id },
        data: { images: room.images.map((url) => (url === oldUrl ? newUrl : url)) },
      });
    }
    return tx.mediaAsset.update({
      where: { id },
      data: {
        url: newUrl,
        fileId: file.id,
        format: type.format,
        size: file.size,
        width: cleanDimension(meta.width),
        height: cleanDimension(meta.height),
        source: "upload",
      },
    });
  });

  await deleteFileIfOrphaned(existing.fileId);
  await appendAudit("media_replaced", { assetId: id, name: asset.name, slotKey: asset.slotKey });
  return asset;
}

export async function deleteAsset(id, { force = false } = {}) {
  const existing = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!existing) throw httpError(404, "Image not found.");

  const rooms = await prisma.room.findMany({
    where: { images: { has: existing.url } },
    select: { id: true, numeral: true, volcano: true, images: true },
  });
  const inUse = Boolean(existing.slotKey) || rooms.length > 0;
  if (inUse && !force) {
    throw httpError(409, "This image is used on the website. Confirm the deletion to remove it from those places.");
  }

  await prisma.$transaction(async (tx) => {
    for (const room of rooms) {
      await tx.room.update({
        where: { id: room.id },
        data: { images: room.images.filter((url) => url !== existing.url) },
      });
    }
    await tx.mediaAsset.delete({ where: { id } });
  });

  await deleteFileIfOrphaned(existing.fileId || fileIdFromUrl(existing.url));
  await appendAudit("media_deleted", {
    assetId: id,
    name: existing.name,
    slotKey: existing.slotKey,
    removedFromRooms: rooms.map(roomLabel),
  });
  return { asset: existing, removedFromRooms: rooms.map(roomLabel), clearedSlot: existing.slotKey };
}

// ---- Room photo helpers (used by the room service) ----

const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;

// Validates a room's image list. Inline base64 photos (from older versions of
// the room form) are moved into stored files so room records stay small.
export async function normalizeRoomImages(images) {
  if (images === undefined) return undefined;
  if (!Array.isArray(images)) throw httpError(400, "Room photos must be a list.");
  if (images.length > 30) throw httpError(400, "A room can have at most 30 photos.");
  const result = [];
  for (const raw of images) {
    const value = String(raw ?? "").trim();
    if (!value) continue;
    const match = value.match(DATA_URL_RE);
    if (match) {
      const { file } = await storeImageBuffer(Buffer.from(match[2], "base64"));
      result.push(fileUrl(file.id));
      continue;
    }
    if (!isSafeImageUrl(value)) throw httpError(400, "One of the room photo addresses is not a valid image URL.");
    if (!result.includes(value)) result.push(value);
  }
  return result;
}

// Makes sure every room photo also appears in the media library.
export async function registerRoomImages(room) {
  const urls = room.images || [];
  if (urls.length === 0) return;
  const known = await prisma.mediaAsset.findMany({ where: { url: { in: urls } }, select: { url: true } });
  const knownUrls = new Set(known.map((a) => a.url));
  let n = 0;
  for (const url of urls) {
    n += 1;
    if (knownUrls.has(url)) continue;
    const fileId = fileIdFromUrl(url);
    const file = fileId
      ? await prisma.mediaFile.findUnique({ where: { id: fileId }, select: { size: true, mimeType: true } })
      : null;
    await prisma.mediaAsset.create({
      data: {
        name: `${room.volcano} room photo ${n}`,
        category: "Rooms",
        altText: `${room.volcano} room`,
        url,
        fileId: file ? fileId : null,
        format: file ? file.mimeType.split("/")[1].toUpperCase() : formatFromUrl(url),
        size: file ? file.size : 0,
        source: file ? "upload" : url.startsWith("/") ? "site" : "external",
      },
    });
    knownUrls.add(url);
  }
}

// After a room is deleted, optionally removes its photos from the library
// when no other room or website section still uses them.
export async function deleteUnusedRoomPhotos(urls) {
  let removed = 0;
  for (const url of urls) {
    const stillUsed = await prisma.room.count({ where: { images: { has: url } } });
    if (stillUsed) continue;
    const assets = await prisma.mediaAsset.findMany({ where: { url, slotKey: null } });
    for (const asset of assets) {
      await prisma.mediaAsset.delete({ where: { id: asset.id } });
      removed += 1;
    }
    await deleteFileIfOrphaned(fileIdFromUrl(url));
  }
  return removed;
}
