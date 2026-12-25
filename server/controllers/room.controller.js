import * as roomService from "../services/room.service.js";

function sendServiceError(res, error, fallbackMessage) {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }
  console.error(fallbackMessage, error);
  res.status(500).json({ message: fallbackMessage });
}

// Public: published rooms only.
export async function getPublicRoomsHandler(_req, res) {
  try {
    res.set("Cache-Control", "no-store");
    res.json(await roomService.getPublicRooms());
  } catch (error) {
    sendServiceError(res, error, "Could not fetch rooms.");
  }
}

export async function getPublicRoomHandler(req, res) {
  try {
    res.set("Cache-Control", "no-store");
    res.json(await roomService.getPublicRoom(req.params.id));
  } catch (error) {
    sendServiceError(res, error, "Could not fetch room.");
  }
}

// Admin: all rooms, with how many upcoming bookings each one has.
export async function getAdminRoomsHandler(_req, res) {
  try {
    const rooms = await roomService.getAllRooms();
    const withBookings = await Promise.all(
      rooms.map(async (room) => ({ ...room, activeBookings: await roomService.countActiveBookings(room) }))
    );
    res.json(withBookings);
  } catch (error) {
    sendServiceError(res, error, "Could not fetch rooms.");
  }
}

export async function createRoomHandler(req, res) {
  try {
    const room = await roomService.createRoom(req.body);
    res.status(201).json(room);
  } catch (error) {
    sendServiceError(res, error, "Could not create room.");
  }
}

export async function updateRoomHandler(req, res) {
  try {
    const room = await roomService.updateRoom(req.params.id, req.body);
    res.json(room);
  } catch (error) {
    sendServiceError(res, error, "Could not update room.");
  }
}

export async function deleteRoomHandler(req, res) {
  try {
    const result = await roomService.deleteRoom(req.params.id, { deletePhotos: req.query.deletePhotos === "1" });
    res.json({ message: "Room deleted. Its booking history has been kept.", ...result });
  } catch (error) {
    sendServiceError(res, error, "Could not delete room.");
  }
}
