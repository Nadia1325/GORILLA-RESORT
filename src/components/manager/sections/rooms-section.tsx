import { ChangeEvent, KeyboardEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  FileEdit,
  Hotel,
  ImageOff,
  Images,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from "lucide-react";

import { api, mediaSrc } from "@/api";
import { cn } from "@/lib/utils";
import { ACCEPT_ATTR, prepareImage } from "@/lib/image-upload";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog, Field, StatTile, fieldClass, useToast } from "@/components/manager/feedback";
import { MediaPickerDialog } from "@/components/manager/sections/media-section";

export interface Room {
  id: string;
  numeral: string;
  volcano: string;
  meaning: string;
  elevation: string;
  images: string[];
  price: number;
  currency: string;
  tier: string;
  description: string;
  badge: string | null;
  capacityAdults: number;
  capacityChildren: number;
  beds: number;
  bedTypes: string;
  size: string;
  amenities: string[];
  features: string[];
  location: string;
  availability: "available" | "unavailable" | "maintenance";
  published: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  activeBookings?: number;
}

const AVAILABILITY_LABEL: Record<Room["availability"], string> = {
  available: "Available",
  unavailable: "Unavailable",
  maintenance: "Under maintenance",
};

const CATEGORY_SUGGESTIONS = ["VIP", "Standard", "Deluxe", "Suite", "Family", "Twin", "Single"];
const CURRENCIES = ["USD", "RWF", "EUR", "GBP", "KES", "UGX"];
const AMENITY_SUGGESTIONS = [
  "Private bathroom",
  "Hot shower",
  "Wi-Fi",
  "Half board",
  "Full board",
  "Breakfast included",
  "Private kitchen",
  "Mountain atmosphere",
  "Fireplace",
  "Workspace",
  "Wardrobe",
  "Toiletries",
  "Towels & linen",
  "Room service",
];
const FEATURE_SUGGESTIONS = ["Volcano view", "Garden view", "Forest view", "Balcony", "Private terrace", "Quiet wing", "Ground floor", "Family friendly"];

const roomLabel = (room: Pick<Room, "numeral" | "volcano">) => `Room ${room.numeral} · ${room.volcano}`;
const formatPrice = (room: Pick<Room, "price" | "currency">) =>
  room.currency === "USD" ? `$${room.price.toLocaleString()}` : `${room.price.toLocaleString()} ${room.currency}`;

type SortKey = "order" | "name" | "price-asc" | "price-desc" | "updated";

export function RoomsSection({ onChanged }: { onChanged?: () => void }) {
  const notify = useToast();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | Room["availability"]>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("order");
  const [formRoom, setFormRoom] = useState<Room | "new" | null>(null);
  const [deleting, setDeleting] = useState<Room | null>(null);
  const [togglingId, setTogglingId] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      setRooms(await api.adminRooms());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load rooms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const afterChange = async () => {
    await reload();
    onChanged?.();
  };

  const stats = useMemo(
    () => ({
      total: rooms.length,
      published: rooms.filter((r) => r.published).length,
      draft: rooms.filter((r) => !r.published).length,
      available: rooms.filter((r) => r.availability === "available").length,
      unavailable: rooms.filter((r) => r.availability !== "available").length,
    }),
    [rooms]
  );

  const categories = useMemo(() => [...new Set(rooms.map((r) => r.tier))].sort(), [rooms]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rooms.filter((room) => {
      if (statusFilter === "published" && !room.published) return false;
      if (statusFilter === "draft" && room.published) return false;
      if (availabilityFilter !== "all" && room.availability !== availabilityFilter) return false;
      if (categoryFilter !== "all" && room.tier !== categoryFilter) return false;
      if (!q) return true;
      return [room.numeral, room.volcano, room.meaning, room.tier, room.description, room.location, room.badge || "", ...room.amenities]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      switch (sort) {
        case "name":
          return a.volcano.localeCompare(b.volcano);
        case "price-asc":
          return a.price - b.price;
        case "price-desc":
          return b.price - a.price;
        case "updated":
          return b.updatedAt.localeCompare(a.updatedAt);
        default:
          return a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt);
      }
    });
  }, [rooms, query, statusFilter, availabilityFilter, categoryFilter, sort]);

  const togglePublished = async (room: Room) => {
    setTogglingId(room.id);
    try {
      await api.updateRoom(room.id, { published: !room.published });
      notify(room.published ? `${roomLabel(room)} is now a draft and hidden from the website.` : `${roomLabel(room)} is now live on the website.`);
      await afterChange();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update the room.", "error");
    } finally {
      setTogglingId("");
    }
  };

  if (loading) {
    return (
      <div className="grid place-items-center rounded-3xl border border-border/10 bg-card p-16 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        <p className="mt-3 text-sm">Loading rooms…</p>
      </div>
    );
  }

  if (error && rooms.length === 0) {
    return (
      <div className="rounded-3xl border border-red-500/20 bg-red-500/5 p-8 text-center">
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        <Button variant="outline" className="mt-4" onClick={reload}>
          <RefreshCw /> Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Total rooms" value={stats.total} icon={<Hotel />} tone="gold" />
        <StatTile label="Published" value={stats.published} icon={<Eye />} tone="green" />
        <StatTile label="Drafts" value={stats.draft} icon={<FileEdit />} />
        <StatTile label="Available" value={stats.available} icon={<CheckCircle2 />} tone="green" />
        <StatTile label="Unavailable" value={stats.unavailable} icon={<XCircle />} tone="red" />
      </div>

      <div className="flex flex-col gap-3 rounded-3xl border border-border/10 bg-card p-4 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, number, category, amenity…" className="pl-10" />
          </div>
          <Button onClick={() => setFormRoom("new")} className="shrink-0">
            <Plus /> Add new room
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select className={fieldClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} aria-label="Filter by publication status">
            <option value="all">Published & drafts</option>
            <option value="published">Published only</option>
            <option value="draft">Drafts only</option>
          </select>
          <select className={fieldClass} value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value as any)} aria-label="Filter by availability">
            <option value="all">Any availability</option>
            {Object.entries(AVAILABILITY_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select className={fieldClass} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select className={fieldClass} value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort rooms">
            <option value="order">Website order</option>
            <option value="name">Name A–Z</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="updated">Recently updated</option>
          </select>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Showing {filtered.length} of {rooms.length} rooms
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/30 p-12 text-center text-muted-foreground">
          <Hotel className="mx-auto h-8 w-8" />
          <p className="mt-3 text-sm">{rooms.length === 0 ? "No rooms yet. Add your first room." : "No rooms match these filters."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              toggling={togglingId === room.id}
              onEdit={() => setFormRoom(room)}
              onDelete={() => setDeleting(room)}
              onTogglePublished={() => togglePublished(room)}
            />
          ))}
        </div>
      )}

      {formRoom && (
        <RoomFormDialog
          room={formRoom === "new" ? null : formRoom}
          existingRooms={rooms}
          onClose={() => setFormRoom(null)}
          onSaved={async (saved, isNew) => {
            notify(isNew ? `${roomLabel(saved)} was added${saved.published ? " and is live on the website" : " as a draft"}.` : `${roomLabel(saved)} was saved.`);
            setFormRoom(null);
            await afterChange();
          }}
        />
      )}
      {deleting && (
        <DeleteRoomDialog
          room={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={async () => {
            notify(`${roomLabel(deleting)} was deleted. Its booking history was kept.`);
            setDeleting(null);
            await afterChange();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

function RoomCard({
  room,
  toggling,
  onEdit,
  onDelete,
  onTogglePublished,
}: {
  room: Room;
  toggling: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePublished: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const main = room.images[0];
  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-border/10 bg-card shadow-card">
      <div className="relative h-48 bg-secondary">
        {main && !broken ? (
          <img src={mediaSrc(main)} alt={room.volcano} loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge className={room.published ? "bg-tide-900/90 text-sand-50" : "bg-background/95 text-foreground"}>{room.published ? "Published" : "Draft"}</Badge>
          <Badge
            className={cn(
              room.availability === "available" && "bg-tide-500/90 text-white",
              room.availability === "unavailable" && "bg-red-600/90 text-white",
              room.availability === "maintenance" && "bg-amber-500/90 text-white"
            )}
          >
            {AVAILABILITY_LABEL[room.availability]}
          </Badge>
        </div>
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold">
          <Images className="h-3.5 w-3.5" /> {room.images.length}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest2 text-muted-foreground">
              Room {room.numeral} · {room.tier}
            </p>
            <h3 className="truncate font-display text-2xl font-semibold text-tide-900 dark:text-sand-50">{room.volcano}</h3>
            <p className="line-clamp-1 text-xs text-tide-600 dark:text-gold-300">{room.meaning}</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="font-display text-xl font-semibold">{formatPrice(room)}</span>
            <span className="block text-[11px] text-muted-foreground">per night</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground/70">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> {room.capacityAdults} adults{room.capacityChildren ? ` · ${room.capacityChildren} children` : ""}
          </span>
          <span className="inline-flex items-center gap-1">
            <BedDouble className="h-3.5 w-3.5" /> {room.beds} bed{room.beds === 1 ? "" : "s"}
            {room.bedTypes ? ` (${room.bedTypes})` : ""}
          </span>
          {room.size && <span>{room.size}</span>}
        </div>
        {room.amenities.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {room.amenities.slice(0, 4).map((a) => (
              <span key={a} className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px]">
                {a}
              </span>
            ))}
            {room.amenities.length > 4 && <span className="px-1 text-[11px] text-muted-foreground">+{room.amenities.length - 4}</span>}
          </div>
        )}
        {Boolean(room.activeBookings) && (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            {room.activeBookings} upcoming booking{room.activeBookings === 1 ? "" : "s"}
          </p>
        )}
        <div className="mt-auto flex flex-wrap gap-2 border-t border-border/10 pt-3">
          <Button size="sm" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
          <Button size="sm" variant="outline" onClick={onTogglePublished} loading={toggling}>
            {!toggling && (room.published ? <EyeOff /> : <Eye />)}
            {room.published ? "Unpublish" : "Publish"}
          </Button>
          {room.published && (
            <Button size="sm" variant="ghost" asChild>
              <a href={`/rooms/${room.volcano.toLowerCase()}`} target="_blank" rel="noreferrer">
                <ExternalLink /> View
              </a>
            </Button>
          )}
          <Button size="sm" variant="ghost" className="ml-auto text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-300" onClick={onDelete}>
            <Trash2 /> Delete
          </Button>
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Add / edit form
// ---------------------------------------------------------------------------

interface FormState {
  volcano: string;
  numeral: string;
  meaning: string;
  tier: string;
  badge: string;
  elevation: string;
  location: string;
  description: string;
  capacityAdults: string;
  capacityChildren: string;
  beds: string;
  bedTypes: string;
  size: string;
  price: string;
  currency: string;
  amenities: string[];
  features: string[];
  images: string[];
  availability: Room["availability"];
  published: boolean;
  sortOrder: string;
}

function toForm(room: Room | null): FormState {
  return {
    volcano: room?.volcano ?? "",
    numeral: room?.numeral ?? "",
    meaning: room?.meaning ?? "",
    tier: room?.tier ?? "Standard",
    badge: room?.badge ?? "",
    elevation: room?.elevation ?? "",
    location: room?.location ?? "",
    description: room?.description ?? "",
    capacityAdults: String(room?.capacityAdults ?? 2),
    capacityChildren: String(room?.capacityChildren ?? 0),
    beds: String(room?.beds ?? 1),
    bedTypes: room?.bedTypes ?? "",
    size: room?.size ?? "",
    price: room ? String(room.price) : "",
    currency: room?.currency ?? "USD",
    amenities: room?.amenities ?? ["Private bathroom", "Wi-Fi"],
    features: room?.features ?? [],
    images: room?.images ?? [],
    availability: room?.availability ?? "available",
    published: room?.published ?? false,
    sortOrder: room ? String(room.sortOrder) : "",
  };
}

function validate(form: FormState, existingRooms: Room[], roomId?: string) {
  const errors: Partial<Record<keyof FormState, string>> = {};
  const others = existingRooms.filter((r) => r.id !== roomId);
  const original = existingRooms.find((r) => r.id === roomId);
  const isInt = (v: string) => /^\d+$/.test(v.trim());
  if (!form.volcano.trim()) errors.volcano = "Room name is required.";
  else if (
    form.volcano.trim().toLowerCase() !== original?.volcano.toLowerCase() &&
    others.some((r) => r.volcano.toLowerCase() === form.volcano.trim().toLowerCase())
  )
    errors.volcano = "Another room already uses this name.";
  if (!form.numeral.trim()) errors.numeral = "Room number is required.";
  else if (
    form.numeral.trim().toLowerCase() !== original?.numeral.toLowerCase() &&
    others.some((r) => r.numeral.toLowerCase() === form.numeral.trim().toLowerCase())
  )
    errors.numeral = "Another room already uses this number.";
  if (!form.meaning.trim()) errors.meaning = "A short title or tagline is required.";
  if (!form.tier.trim()) errors.tier = "Category is required.";
  if (!form.description.trim()) errors.description = "Description is required.";
  if (!isInt(form.price)) errors.price = "Enter the nightly price as a whole number.";
  if (!isInt(form.capacityAdults)) errors.capacityAdults = "Whole number.";
  if (!isInt(form.capacityChildren)) errors.capacityChildren = "Whole number.";
  if (!isInt(form.beds)) errors.beds = "Whole number.";
  if (form.sortOrder.trim() && !isInt(form.sortOrder)) errors.sortOrder = "Whole number.";
  return errors;
}

function RoomFormDialog({
  room,
  existingRooms,
  onClose,
  onSaved,
}: {
  room: Room | null;
  existingRooms: Room[];
  onClose: () => void;
  onSaved: (room: Room, isNew: boolean) => Promise<void> | void;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(room));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const initial = useRef(JSON.stringify(toForm(room)));

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const dirty = JSON.stringify(form) !== initial.current;
  const renaming = room && (form.volcano.trim() !== room.volcano || form.numeral.trim() !== room.numeral);

  const requestClose = () => {
    if (saving || uploading) return;
    if (dirty) setConfirmClose(true);
    else onClose();
  };

  const uploadFiles = async (files: FileList) => {
    const list = Array.from(files);
    setUploadErrors([]);
    setUploading((n) => n + list.length);
    const name = form.volcano.trim() || "Room";
    await Promise.all(
      list.map(async (file) => {
        try {
          const prepared = await prepareImage(file);
          const asset = await api.uploadMedia(prepared.file, {
            name: `${name} room photo`,
            category: "Rooms",
            altText: `${name} room`,
            width: prepared.width,
            height: prepared.height,
          });
          URL.revokeObjectURL(prepared.previewUrl);
          setForm((f) => ({ ...f, images: [...f.images, asset.url] }));
        } catch (err) {
          setUploadErrors((e) => [...e, err instanceof Error ? err.message : `${file.name}: upload failed.`]);
        } finally {
          setUploading((n) => n - 1);
        }
      })
    );
  };

  const addUrl = () => {
    const value = urlInput.trim();
    if (!value) return;
    if (!/^https?:\/\/\S+$/i.test(value) && !(value.startsWith("/") && !value.startsWith("//"))) {
      setUploadErrors(["Enter a full image address starting with https://"]);
      return;
    }
    if (!form.images.includes(value)) set("images", [...form.images, value]);
    setUrlInput("");
    setUploadErrors([]);
  };

  const movePhoto = (index: number, delta: number) => {
    const images = [...form.images];
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    [images[index], images[target]] = [images[target], images[index]];
    set("images", images);
  };

  const save = async () => {
    const found = validate(form, existingRooms, room?.id);
    setErrors(found);
    if (Object.keys(found).length) {
      setServerError("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    setServerError("");
    const payload = {
      volcano: form.volcano.trim(),
      numeral: form.numeral.trim(),
      meaning: form.meaning.trim(),
      tier: form.tier.trim(),
      badge: form.badge.trim() || null,
      elevation: form.elevation.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
      capacityAdults: Number(form.capacityAdults),
      capacityChildren: Number(form.capacityChildren),
      beds: Number(form.beds),
      bedTypes: form.bedTypes.trim(),
      size: form.size.trim(),
      price: Number(form.price),
      currency: form.currency,
      amenities: form.amenities,
      features: form.features,
      images: form.images,
      availability: form.availability,
      published: form.published,
      ...(form.sortOrder.trim() ? { sortOrder: Number(form.sortOrder) } : {}),
    };
    try {
      const saved = room ? await api.updateRoom(room.id, payload) : await api.createRoom(payload);
      await onSaved(saved, !room);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not save the room.");
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={(v) => !v && requestClose()}>
        <DialogContent
          className="max-w-4xl"
          hideClose={saving}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            requestClose();
          }}
          onPointerDownOutside={(e) => {
            e.preventDefault();
            requestClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>{room ? `Edit ${roomLabel(room)}` : "Add new room"}</DialogTitle>
            <DialogDescription>
              {room ? "Changes appear on the public website as soon as you save." : "Save as a draft first, or publish straight to the website."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-8">
            {serverError && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{serverError}</p>}

            <FormSection title="Basic information">
              <Field label="Room name *" hint="Shown as the room's heading and used in its web address." error={errors.volcano}>
                <Input value={form.volcano} onChange={(e) => set("volcano", e.target.value)} placeholder="e.g. KARISIMBI" />
              </Field>
              <Field label="Room number *" hint="Unique, e.g. I, II, 6 or A1." error={errors.numeral}>
                <Input value={form.numeral} onChange={(e) => set("numeral", e.target.value)} placeholder="e.g. VI" />
              </Field>
              <Field label="Title / tagline *" error={errors.meaning} className="sm:col-span-2">
                <Input value={form.meaning} onChange={(e) => set("meaning", e.target.value)} placeholder={'e.g. "The Guide" — tallest of the five'} />
              </Field>
              <Field label="Category *" error={errors.tier}>
                <Input list="room-categories" value={form.tier} onChange={(e) => set("tier", e.target.value)} />
                <datalist id="room-categories">
                  {CATEGORY_SUGGESTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label="Highlight badge" hint="Optional label on the photo, e.g. Flagship Suite.">
                <Input value={form.badge} onChange={(e) => set("badge", e.target.value)} />
              </Field>
              <Field label="Elevation / detail line" hint="Shown next to the room number, e.g. 4,127 m.">
                <Input value={form.elevation} onChange={(e) => set("elevation", e.target.value)} />
              </Field>
              <Field label="Location in resort">
                <Input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="e.g. Garden wing, ground floor" />
              </Field>
              {renaming && Boolean(room?.activeBookings) && (
                <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 sm:col-span-2">
                  This room has {room!.activeBookings} upcoming booking{room!.activeBookings === 1 ? "" : "s"} recorded as “{roomLabel(room!)}”. Changing its
                  name or number won't change those bookings, and their dates won't block the renamed room.
                </p>
              )}
            </FormSection>

            <FormSection title="Description" single>
              <Field label="Room description *" error={errors.description}>
                <textarea
                  className={cn(fieldClass, "h-32 resize-y py-2.5")}
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="What makes this room special?"
                />
              </Field>
            </FormSection>

            <FormSection title="Capacity & layout">
              <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                <Field label="Adults" error={errors.capacityAdults}>
                  <Input type="number" min={0} value={form.capacityAdults} onChange={(e) => set("capacityAdults", e.target.value)} />
                </Field>
                <Field label="Children" error={errors.capacityChildren}>
                  <Input type="number" min={0} value={form.capacityChildren} onChange={(e) => set("capacityChildren", e.target.value)} />
                </Field>
                <Field label="Beds" error={errors.beds}>
                  <Input type="number" min={0} value={form.beds} onChange={(e) => set("beds", e.target.value)} />
                </Field>
              </div>
              <Field label="Bed types">
                <Input value={form.bedTypes} onChange={(e) => set("bedTypes", e.target.value)} placeholder="e.g. 1 king, 1 single" />
              </Field>
              <Field label="Room size">
                <Input value={form.size} onChange={(e) => set("size", e.target.value)} placeholder="e.g. 32 m²" />
              </Field>
            </FormSection>

            <FormSection title="Pricing">
              <Field label="Price per night *" error={errors.price}>
                <Input type="number" min={0} step={1} value={form.price} onChange={(e) => set("price", e.target.value)} />
              </Field>
              <Field label="Currency">
                <select className={fieldClass} value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                  {[...new Set([...CURRENCIES, form.currency])].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </FormSection>

            <FormSection title="Facilities & features">
              <Field label="Amenities" hint="Shown on the room page. Press Enter to add." className="sm:col-span-2">
                <TagInput values={form.amenities} onChange={(v) => set("amenities", v)} suggestions={AMENITY_SUGGESTIONS} placeholder="Add an amenity…" />
              </Field>
              <Field label="Room features" hint="Views, layout and other highlights." className="sm:col-span-2">
                <TagInput values={form.features} onChange={(v) => set("features", v)} suggestions={FEATURE_SUGGESTIONS} placeholder="Add a feature…" />
              </Field>
            </FormSection>

            <FormSection title="Photos" single>
              <p className="text-xs text-muted-foreground">The first photo is the main photo used on room cards. Use the arrows to reorder.</p>
              {form.images.length === 0 && uploading === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/30 p-6 text-center text-sm text-muted-foreground">No photos yet.</div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {form.images.map((url, index) => (
                    <div key={url} className="group relative overflow-hidden rounded-2xl border border-border/10 bg-secondary">
                      <img src={mediaSrc(url)} alt="" className="aspect-[4/3] w-full object-cover" />
                      {index === 0 && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold uppercase text-tide-950">
                          <Star className="h-3 w-3" /> Main
                        </span>
                      )}
                      <div className="flex items-center justify-between gap-1 bg-background/95 p-1.5">
                        <div className="flex gap-1">
                          <IconButton label="Move left" disabled={index === 0} onClick={() => movePhoto(index, -1)}>
                            <ArrowLeft />
                          </IconButton>
                          <IconButton label="Move right" disabled={index === form.images.length - 1} onClick={() => movePhoto(index, 1)}>
                            <ArrowRight />
                          </IconButton>
                          {index !== 0 && (
                            <IconButton label="Set as main photo" onClick={() => set("images", [url, ...form.images.filter((u) => u !== url)])}>
                              <Star />
                            </IconButton>
                          )}
                        </div>
                        <IconButton label="Remove photo" danger onClick={() => set("images", form.images.filter((u) => u !== url))}>
                          <X />
                        </IconButton>
                      </div>
                    </div>
                  ))}
                  {Array.from({ length: uploading }).map((_, i) => (
                    <div key={`uploading-${i}`} className="grid aspect-[4/3] place-items-center rounded-2xl bg-secondary text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  ))}
                </div>
              )}
              {uploadErrors.map((e) => (
                <p key={e} className="text-xs text-red-600 dark:text-red-300">
                  {e}
                </p>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  <Upload /> Upload photos
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                  <Images /> Choose from media library
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept={ACCEPT_ATTR}
                  multiple
                  hidden
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    if (e.target.files?.length) uploadFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
              <div className="flex gap-2">
                <Input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addUrl();
                    }
                  }}
                  placeholder="…or paste an image address (https://…)"
                />
                <Button type="button" variant="outline" onClick={addUrl} disabled={!urlInput.trim()}>
                  <Link2 /> Add
                </Button>
              </div>
            </FormSection>

            <FormSection title="Status">
              <Field label="Availability" hint="Unavailable rooms stay visible but cannot be booked.">
                <select className={fieldClass} value={form.availability} onChange={(e) => set("availability", e.target.value as Room["availability"])}>
                  {Object.entries(AVAILABILITY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Display order" hint="Lower numbers appear first on the website." error={errors.sortOrder}>
                <Input type="number" min={0} value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} placeholder="Automatic" />
              </Field>
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">Publication</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { value: true, title: "Published", text: "Visible on the public website." },
                    { value: false, title: "Draft", text: "Hidden from the website until published." },
                  ].map((option) => (
                    <button
                      key={option.title}
                      type="button"
                      onClick={() => set("published", option.value)}
                      aria-pressed={form.published === option.value}
                      className={cn(
                        "rounded-2xl border-2 p-3 text-left transition",
                        form.published === option.value ? "border-primary bg-primary/5" : "border-border/20 hover:border-primary/40"
                      )}
                    >
                      <span className="block text-sm font-semibold">{option.title}</span>
                      <span className="block text-xs text-muted-foreground">{option.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            </FormSection>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving} disabled={uploading > 0}>
              {uploading > 0 ? "Waiting for uploads…" : room ? "Save changes" : form.published ? "Add & publish room" : "Save as draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Add photos from the media library"
        multiple
        confirmLabel="Add photos"
        excludeUrls={form.images}
        onConfirm={(assets) => {
          set("images", [...form.images, ...assets.map((a) => a.url).filter((u) => !form.images.includes(u))]);
          setPickerOpen(false);
        }}
      />

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Discard unsaved changes?"
        description="Your changes to this room have not been saved."
        confirmLabel="Discard changes"
        destructive
        onConfirm={() => {
          setConfirmClose(false);
          onClose();
        }}
      />
    </>
  );
}

function FormSection({ title, children, single }: { title: string; children: ReactNode; single?: boolean }) {
  return (
    <section>
      <h3 className="mb-3 border-b border-border/10 pb-2 font-display text-lg text-tide-900 dark:text-sand-50">{title}</h3>
      <div className={cn("grid gap-4", single ? "grid-cols-1" : "sm:grid-cols-2")}>{children}</div>
    </section>
  );
}

function IconButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid h-7 w-7 place-items-center rounded-full transition disabled:opacity-30 [&_svg]:h-3.5 [&_svg]:w-3.5",
        danger ? "text-red-600 hover:bg-red-500/10 dark:text-red-300" : "hover:bg-accent"
      )}
    >
      {children}
    </button>
  );
}

function TagInput({ values, onChange, suggestions, placeholder }: { values: string[]; onChange: (v: string[]) => void; suggestions: string[]; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = (value: string) => {
    const v = value.trim();
    if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  };
  const remaining = suggestions.filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <div className="space-y-2">
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="opacity-60 hover:opacity-100">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={values.length ? "" : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      {remaining.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {remaining.slice(0, 10).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full border border-dashed border-border/40 px-2.5 py-0.5 text-[11px] text-muted-foreground transition hover:border-primary hover:text-foreground"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

function DeleteRoomDialog({ room, onClose, onDeleted }: { room: Room; onClose: () => void; onDeleted: () => Promise<void> | void }) {
  const notify = useToast();
  const [typed, setTyped] = useState("");
  const [deletePhotos, setDeletePhotos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = typed.trim().toLowerCase() === room.volcano.toLowerCase();

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.deleteRoom(room.id, deletePhotos);
      if (result.removedPhotos) notify(`${result.removedPhotos} unused photo${result.removedPhotos === 1 ? "" : "s"} removed from the media library.`, "info");
      await onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the room.");
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={`Delete ${roomLabel(room)}?`}
      description="The room will be removed from the public website immediately."
      destructive
      busy={busy}
      confirmLabel="Delete room"
      confirmDisabled={!matches}
      onConfirm={confirm}
    >
      <div className="space-y-3 text-sm">
        {room.activeBookings ? (
          <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            This room has <b>{room.activeBookings}</b> upcoming booking{room.activeBookings === 1 ? "" : "s"}. They will stay in the Bookings list with
            their details, but guests won't be able to book this room again. Consider marking it <b>Unavailable</b> or unpublishing it instead.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Past bookings for this room are kept in your booking history.</p>
        )}
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" className="mt-0.5" checked={deletePhotos} onChange={(e) => setDeletePhotos(e.target.checked)} />
          Also delete this room's photos from the media library (only photos no other room or website section uses).
        </label>
        <Field label={`Type ${room.volcano} to confirm`}>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </Field>
        {error && <p className="rounded-xl bg-red-500/10 p-3 text-red-700 dark:text-red-300">{error}</p>}
      </div>
    </ConfirmDialog>
  );
}
