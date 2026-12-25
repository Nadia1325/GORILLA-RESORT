import { prisma } from "../db.js";
import { httpError } from "../httpError.js";
import { appendAudit } from "./audit.service.js";
import { getKigaliDateString } from "../utils.js";
import { normalizeRoomImages, registerRoomImages, deleteUnusedRoomPhotos, roomLabel } from "./media.service.js";

const ORDER = [{ sortOrder: "asc" }, { createdAt: "asc" }];
const ACTIVE_BOOKING_STATUSES = ["pending", "approved", "confirmed"];

// Admin view: every room, drafts included.
export async function getAllRooms() {
  return prisma.room.findMany({ orderBy: ORDER });
}

// Public website: published rooms only.
export async function getPublicRooms() {
  return prisma.room.findMany({ where: { published: true }, orderBy: ORDER });
}

export async function getPublicRoom(idOrSlug) {
  const value = String(idOrSlug || "");
  const room = await prisma.room.findFirst({
    where: {
      published: true,
      OR: [{ id: value }, { volcano: { equals: value, mode: "insensitive" } }],
    },
  });
  if (!room) throw httpError(404, "Room not found.");
  return room;
}

// The public site links to /rooms/<name>, and bookings are stored with the
// label "Room <number> · <name>", so both must stay unique.
async function assertUnique({ numeral, volcano }, ignoreId) {
  const others = await prisma.room.findMany({
    where: ignoreId ? { NOT: { id: ignoreId } } : undefined,
    select: { numeral: true, volcano: true },
  });
  if (volcano && others.some((r) => r.volcano.toLowerCase() === volcano.toLowerCase())) {
    throw httpError(409, `Another room is already named "${volcano}". Room names must be unique.`);
  }
  if (numeral && others.some((r) => r.numeral.toLowerCase() === numeral.toLowerCase())) {
    throw httpError(409, `Room number "${numeral}" is already used by another room.`);
  }
}

async function nextSortOrder() {
  const last = await prisma.room.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  return (last?.sortOrder ?? 0) + 1;
}

export async function countActiveBookings(room) {
  return prisma.booking.count({
    where: {
      room: roomLabel(room),
      status: { in: ACTIVE_BOOKING_STATUSES },
      checkOut: { gte: getKigaliDateString() },
    },
  });
}

export async function createRoom(input) {
  await assertUnique(input);
  const images = await normalizeRoomImages(input.images);
  const room = await prisma.room.create({
    data: {
      ...input,
      badge: input.badge || null,
      images,
      sortOrder: input.sortOrder || (await nextSortOrder()),
    },
  });
  await registerRoomImages(room);
  await appendAudit("room_created", { roomId: room.id, room: roomLabel(room), price: room.price, published: room.published });
  return room;
}

export async function updateRoom(id, input) {
  const existing = await prisma.room.findUnique({ where: { id } });
  if (!existing) throw httpError(404, "Room not found.");
  // Only check values that actually change, so older duplicate rows never
  // block editing other details.
  const changed = (key) => input[key] !== undefined && input[key].toLowerCase() !== existing[key].toLowerCase();
  await assertUnique({ numeral: changed("numeral") ? input.numeral : undefined, volcano: changed("volcano") ? input.volcano : undefined }, id);

  const data = { ...input };
  if (input.images !== undefined) data.images = await normalizeRoomImages(input.images);
  if (input.badge !== undefined) data.badge = input.badge || null;

  const room = await prisma.room.update({ where: { id }, data });
  await registerRoomImages(room);

  const changes = Object.keys(input).filter((key) => JSON.stringify(input[key]) !== JSON.stringify(existing[key]));
  await appendAudit("room_updated", {
    roomId: room.id,
    room: roomLabel(room),
    changes,
    ...(input.price !== undefined && input.price !== existing.price ? { oldPrice: existing.price, newPrice: room.price } : {}),
  });
  return room;
}

// Bookings keep their own copy of the room label, price and dates, so
// deleting a room never removes booking history.
export async function deleteRoom(id, { deletePhotos = false } = {}) {
  const existing = await prisma.room.findUnique({ where: { id } });
  if (!existing) throw httpError(404, "Room not found.");

  await prisma.room.delete({ where: { id } });
  const removedPhotos = deletePhotos ? await deleteUnusedRoomPhotos(existing.images) : 0;
  await appendAudit("room_deleted", { roomId: existing.id, room: roomLabel(existing), removedPhotos });
  return { room: existing, removedPhotos };
}

// Room details for the booking flow, matched by the booking's room label.
export async function findRoomByLabel(label) {
  const value = String(label || "").trim().toLowerCase();
  if (!value) return null;
  const rooms = await prisma.room.findMany();
  return rooms.find((room) => roomLabel(room).toLowerCase() === value) || null;
}
