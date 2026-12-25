import { useEffect, useState } from "react";
import { api, mediaSrc } from "../api";
import { rooms as fallbackRooms } from "../data";

// Published rooms, as managed in the dashboard. If the server cannot be
// reached the website falls back to the built-in room list instead of going
// blank.
export function usePublicRooms() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .getRooms()
      .then((data) => {
        if (!cancelled) setRooms(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Failed to load rooms:", err);
        if (!cancelled) setRooms(fallbackRooms.map((room) => ({ ...room, availability: "available" })));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { rooms, loading };
}

export const roomMainImage = (room: any): string =>
  mediaSrc(Array.isArray(room.images) && room.images.length > 0 ? room.images[0] : room.image);
