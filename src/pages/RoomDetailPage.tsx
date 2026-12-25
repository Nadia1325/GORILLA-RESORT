import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, mediaSrc } from "../api";
import { DatePicker } from "../components/ui/date-picker";
import { Loader2 } from "lucide-react";
import { usePublicRooms } from "../hooks/usePublicRooms";
import { useSiteImages } from "../hooks/useSiteImage";

const gallery = [
  { slot: "rooms.gallery.1", src: "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200" },
  { slot: "rooms.gallery.2", src: "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200" },
  { slot: "rooms.gallery.3", src: "https://images.pexels.com/photos/237371/pexels-photo-237371.jpeg?auto=compress&cs=tinysrgb&w=1200" },
];

export default function RoomDetailPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { rooms, loading } = usePublicRooms();
  const room = rooms.find((r: any) => r.volcano.toLowerCase() === slug) || null;
  const siteImage = useSiteImages();

  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const today = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  })();

  const initial = useMemo(
    () => ({
      checkIn: params.get("checkIn") || "",
      checkOut: params.get("checkOut") || "",
      guests: params.get("guests") || "2 adults",
      packageName:
        params.get("package") === "trekking"
          ? "Trekking season package"
          : "",
    }),
    [params]
  );

  const [checkIn, setCheckIn] = useState(initial.checkIn);
  const [checkOut, setCheckOut] = useState(initial.checkOut);

  if (loading) {
    return (
      <main className="min-h-screen bg-sand-50 p-10 pt-32 dark:bg-tide-950">
        <p className="text-center text-muted-foreground">Loading room...</p>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="min-h-screen bg-sand-50 p-10 pt-32 dark:bg-tide-950">
        <p className="text-tide-700 dark:text-sand-50">Room not found.</p>
        <Link to="/rooms" className="text-tide-700 dark:text-gold-300">View all rooms</Link>
      </main>
    );
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!checkIn || !checkOut) {
      setStatus("Please choose check-in and check-out dates.");
      return;
    }

    // Save the form element before the async operation.
    // e.currentTarget can become null after await.
    const formElement = e.currentTarget;

    setSending(true);
    setStatus("");

    const form = new FormData(formElement);

    try {
      const result = await api.book(
        Object.fromEntries(form.entries()) as Record<string, string>
      );

      setStatus(
        `${result.message} Request number: ${result.bookingId}.`
      );

      const guestEmail = String(form.get("email") || "");
      const guestName = String(form.get("name") || "");
      const roomName = `Room ${room.numeral} · ${room.volcano}`;

      // Reset using the saved form reference.
      formElement.reset();

      navigate(
        `/booking-success?id=${encodeURIComponent(
          result.bookingId
        )}&email=${encodeURIComponent(
          guestEmail
        )}&name=${encodeURIComponent(
          guestName
        )}&room=${encodeURIComponent(roomName)}`
      );
    } catch (err) {
      setStatus(
        err instanceof Error
          ? err.message
          : "Booking could not be sent."
      );
    } finally {
      setSending(false);
    }
  };

  const fallbackGallery = gallery.map((item) => siteImage(item.slot, item.src).src);
  const photos: string[] = (Array.isArray(room.images) && room.images.length > 0
    ? room.images
    : [room.image, ...fallbackGallery].filter(Boolean)).map(mediaSrc);
  const bookable = (room.availability ?? "available") === "available";
  const amenities: string[] = Array.isArray(room.amenities) && room.amenities.length > 0
    ? room.amenities
    : [
        "Private bathroom",
        room.volcano === "KARISIMBI" ? "Full board" : "Half board",
        "Wi-Fi",
        "Mountain atmosphere",
        ...(room.volcano === "KARISIMBI" ? ["Private kitchen"] : []),
      ];

  return (
    <main className="min-h-screen bg-sand-50 pb-20 pt-24 dark:bg-tide-950">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <Link
          to="/rooms"
          className="text-sm font-semibold text-tide-700 dark:text-gold-300"
        >
          ← All rooms
        </Link>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <img
            src={photos[0]}
            alt={`${room.volcano} main room view`}
            className="h-[430px] w-full rounded-3xl object-cover"
          />

          <div className="grid grid-cols-2 gap-4">
            {photos.slice(1).map((photo: string, i: number) => (
              <img
                key={photo}
                src={photo}
                alt={`${room.volcano} interior ${i + 1}`}
                className="h-[207px] w-full rounded-2xl object-cover"
              />
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_.9fr]">
          <section>
            <span className="eyebrow">
              Room {room.numeral} · {room.elevation}
            </span>

            <h1 className="mt-3 font-display text-4xl text-tide-900 dark:text-sand-50 sm:text-5xl">
              {room.volcano}
            </h1>

            <p className="mt-3 font-medium text-tide-600 dark:text-gold-300">
              {room.meaning}
            </p>

            <p className="mt-5 max-w-2xl leading-7 text-ink/70 dark:text-sand-100/70">
              {room.description} Designed for quiet evenings after a day in
              Volcanoes National Park, with a private sleeping area, warm
              shower, comfortable seating and space to prepare for an
              early-morning trek.
            </p>

            <div className="mt-7 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
  {amenities.map((x) => (
    <span
      key={x}
      className="rounded-xl bg-sand-100 p-3 text-center dark:bg-tide-900"
    >
      {x}
    </span>
  ))}
</div>

            <p className="mt-8 font-display text-3xl font-semibold text-tide-900 dark:text-sand-50">
              ${room.price.toLocaleString()}
              <span className="text-sm font-normal opacity-60">
                {" "}
                per night
              </span>
            </p>
          </section>

          <form
            onSubmit={submit}
            className="card-surface rounded-3xl p-6 shadow-card sm:p-8"
          >
            <h2 className="font-display text-2xl text-tide-900 dark:text-sand-50">
              Request this room
            </h2>

            <p className="mt-2 text-sm text-ink/60 dark:text-sand-100/60">
              Send your details. The manager reviews the request and your
              approved booking ticket is sent to your email.
            </p>

            <input
              type="hidden"
              name="room"
              value={`Room ${room.numeral} · ${room.volcano}`}
            />

            <input
              type="hidden"
              name="packageName"
              value={initial.packageName}
            />

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                [
                  "Full name",
                  "name",
                  "text",
                  "Your full name",
                  "",
                ],
                [
                  "Email",
                  "email",
                  "email",
                  "you@example.com",
                  "",
                ],
                [
                  "Phone",
                  "phone",
                  "tel",
                  "+250 ...",
                  "",
                ],
                [
                  "Location",
                  "location",
                  "text",
                  "City, country",
                  "",
                ],
              ].map(
                ([
                  label,
                  name,
                  type,
                  placeholder,
                  defaultValue,
                ]) => (
                  <label
                    key={name}
                    className="text-xs font-semibold uppercase tracking-wide text-ink/55 dark:text-sand-100/55"
                  >
                    {label}

                    <input
                      required
                      name={name}
                      type={type}
                      placeholder={placeholder}
                      defaultValue={defaultValue}
                      className="mt-2 w-full rounded-xl border border-tide-700/15 bg-white px-4 py-3 text-sm font-normal normal-case tracking-normal outline-none focus:border-tide-600 dark:bg-tide-950"
                    />
                  </label>
                )
              )}

              <label className="text-xs font-semibold uppercase tracking-wide text-ink/55 dark:text-sand-100/55">
                Check in
                <DatePicker
                  value={checkIn}
                  onChange={setCheckIn}
                  minDate={today}
                  placeholder="Choose date"
                  className="mt-2 border-tide-700/15 bg-white text-sm font-normal normal-case tracking-normal text-ink dark:bg-tide-950 dark:text-sand-50"
                />
                <input type="hidden" name="checkIn" value={checkIn} required />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wide text-ink/55 dark:text-sand-100/55">
                Check out
                <DatePicker
                  value={checkOut}
                  onChange={setCheckOut}
                  minDate={checkIn || today}
                  placeholder="Choose date"
                  className="mt-2 border-tide-700/15 bg-white text-sm font-normal normal-case tracking-normal text-ink dark:bg-tide-950 dark:text-sand-50"
                />
                <input type="hidden" name="checkOut" value={checkOut} required />
              </label>
            </div>

            <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-ink/55 dark:text-sand-100/55">
              Guests

              <select
                name="guests"
                defaultValue={initial.guests}
                className="mt-2 w-full rounded-xl border border-tide-700/15 bg-white px-4 py-3 text-sm font-normal normal-case tracking-normal dark:bg-tide-950"
              >
                <option>1 adult</option>
                <option>2 adults</option>
                <option>2 adults, 1 child</option>
                <option>3–4 adults</option>
              </select>
            </label>

            <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-ink/55 dark:text-sand-100/55">
              Special requests

              <textarea
                name="specialRequests"
                rows={4}
                placeholder="Airport transfer, trekking assistance, arrival time..."
                className="mt-2 w-full rounded-xl border border-tide-700/15 bg-white px-4 py-3 text-sm font-normal normal-case tracking-normal dark:bg-tide-950"
              />
            </label>

            {!bookable && (
              <p className="mt-5 rounded-xl bg-sand-100 p-3 text-sm text-ink/70 dark:bg-tide-900 dark:text-sand-100/70">
                This room is not accepting bookings at the moment. Please choose another room.
              </p>
            )}
            <button
              disabled={sending || !bookable}
              className="btn-primary mt-5 w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" />}
              {sending ? "Sending request..." : "Send booking request"}
            </button>

            {status && (
              <p className="mt-4 text-sm font-medium text-tide-700 dark:text-gold-300">
                {status}
              </p>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}