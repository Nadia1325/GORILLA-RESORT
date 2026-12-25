import { ChangeEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Copy,
  ImageIcon,
  ImageOff,
  Images,
  LayoutTemplate,
  Loader2,
  Pencil,
  RefreshCw,
  Replace,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { api, mediaSrc } from "@/api";
import { cn } from "@/lib/utils";
import { ACCEPT_ATTR, formatBytes, nameFromFile, prepareImage, type PreparedImage } from "@/lib/image-upload";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog, Field, StatTile, fieldClass, useToast } from "@/components/manager/feedback";

export interface MediaUsage {
  type: "slot" | "room";
  label: string;
  page: string;
  key?: string;
  roomId?: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  description: string;
  category: string;
  altText: string;
  url: string;
  slotKey: string | null;
  format: string;
  size: number;
  width: number | null;
  height: number | null;
  source: "upload" | "site" | "external";
  createdAt: string;
  updatedAt: string;
  usage: MediaUsage[];
  inUse: boolean;
}

export interface SiteSlot {
  key: string;
  label: string;
  page: string;
  category: string;
  defaultUrl: string;
  defaultAlt: string;
  assetId: string | null;
}

interface Library {
  assets: MediaAsset[];
  slots: SiteSlot[];
  categories: string[];
  stats: { total: number; inUse: number; unused: number };
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const SOURCE_LABEL: Record<MediaAsset["source"], string> = {
  upload: "Uploaded",
  site: "Website file",
  external: "External (Pexels)",
};

function useMediaLibrary() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      setLibrary(await api.mediaLibrary());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the media library.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { library, loading, error, reload };
}

// ---------------------------------------------------------------------------
// Main section
// ---------------------------------------------------------------------------

type SortKey = "newest" | "oldest" | "name" | "largest" | "smallest";

export function MediaSection() {
  const notify = useToast();
  const { library, loading, error, reload } = useMediaLibrary();
  const [view, setView] = useState<"gallery" | "sections">("gallery");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [usageFilter, setUsageFilter] = useState<"all" | "used" | "unused">("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadSlot, setUploadSlot] = useState<string>("");
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [replacing, setReplacing] = useState<MediaAsset | null>(null);
  const [deleting, setDeleting] = useState<MediaAsset | null>(null);
  const [pickForSlot, setPickForSlot] = useState<SiteSlot | null>(null);

  const assets = library?.assets || [];
  const categories = useMemo(
    () => [...new Set([...(library?.categories || []), ...assets.map((a) => a.category)])].sort(),
    [library, assets]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = assets.filter((asset) => {
      if (category !== "all" && asset.category !== category) return false;
      if (usageFilter === "used" && !asset.inUse) return false;
      if (usageFilter === "unused" && asset.inUse) return false;
      if (!q) return true;
      return [asset.name, asset.altText, asset.description, asset.category, asset.format, ...asset.usage.map((u) => u.label)]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return a.createdAt.localeCompare(b.createdAt);
        case "name":
          return a.name.localeCompare(b.name);
        case "largest":
          return b.size - a.size;
        case "smallest":
          return a.size - b.size;
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
    return sorted;
  }, [assets, query, category, usageFilter, sort]);

  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  const assignToSlot = async (asset: MediaAsset, slot: SiteSlot) => {
    try {
      await api.updateMedia(asset.id, { slotKey: slot.key });
      notify(`"${asset.name}" now shows on: ${slot.label}.`);
      await reload();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not assign image.", "error");
    }
  };

  if (loading) {
    return (
      <div className="grid place-items-center rounded-3xl border border-border/10 bg-card p-16 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        <p className="mt-3 text-sm">Loading media library…</p>
      </div>
    );
  }

  if (error && !library) {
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Total images" value={library?.stats.total ?? 0} icon={<Images />} tone="gold" />
        <StatTile label="In use" value={library?.stats.inUse ?? 0} icon={<CheckCircle2 />} tone="green" />
        <StatTile label="Unused" value={library?.stats.unused ?? 0} icon={<Circle />} tone="amber" />
        <StatTile
          label="Website sections"
          value={`${library?.slots.filter((s) => s.assetId).length ?? 0}/${library?.slots.length ?? 0}`}
          icon={<LayoutTemplate />}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-full border border-border/10 bg-card p-1 shadow-sm">
          {(["gallery", "sections"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition",
                view === v ? "bg-primary text-primary-foreground shadow" : "text-foreground/70 hover:text-foreground"
              )}
            >
              {v === "gallery" ? "Image gallery" : "Website sections"}
            </button>
          ))}
        </div>
        <Button
          onClick={() => {
            setUploadSlot("");
            setUploadOpen(true);
          }}
        >
          <Upload /> Upload images
        </Button>
      </div>

      {view === "gallery" ? (
        <>
          <div className="grid gap-3 rounded-3xl border border-border/10 bg-card p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, alt text, page…" className="pl-10" />
            </div>
            <select className={fieldClass} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select className={fieldClass} value={usageFilter} onChange={(e) => setUsageFilter(e.target.value as any)} aria-label="Filter by usage">
              <option value="all">In use & unused</option>
              <option value="used">In use on website</option>
              <option value="unused">Unused</option>
            </select>
            <select className={fieldClass} value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort images">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
              <option value="largest">Largest file</option>
              <option value="smallest">Smallest file</option>
            </select>
          </div>

          <p className="text-sm text-muted-foreground">
            Showing {filtered.length} of {assets.length} images
          </p>

          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/30 p-12 text-center text-muted-foreground">
              <ImageOff className="mx-auto h-8 w-8" />
              <p className="mt-3 text-sm">No images match these filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {filtered.map((asset) => (
                <MediaCard
                  key={asset.id}
                  asset={asset}
                  onEdit={() => setEditing(asset)}
                  onReplace={() => setReplacing(asset)}
                  onDelete={() => setDeleting(asset)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <SlotsView
          slots={library?.slots || []}
          assetById={assetById}
          onReplace={(slot) => {
            const asset = slot.assetId ? assetById.get(slot.assetId) : undefined;
            if (asset) setReplacing(asset);
            else {
              setUploadSlot(slot.key);
              setUploadOpen(true);
            }
          }}
          onChoose={(slot) => setPickForSlot(slot)}
          onEdit={(asset) => setEditing(asset)}
        />
      )}

      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        categories={categories}
        slots={library?.slots || []}
        initialSlot={uploadSlot}
        onUploaded={reload}
      />
      {editing && (
        <EditDialog
          asset={assetById.get(editing.id) || editing}
          slots={library?.slots || []}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={reload}
          onReplace={(asset) => {
            setEditing(null);
            setReplacing(asset);
          }}
          onDelete={(asset) => {
            setEditing(null);
            setDeleting(asset);
          }}
        />
      )}
      {replacing && <ReplaceDialog asset={replacing} onClose={() => setReplacing(null)} onReplaced={reload} />}
      {deleting && <DeleteDialog asset={deleting} onClose={() => setDeleting(null)} onDeleted={reload} />}
      <MediaPickerDialog
        open={Boolean(pickForSlot)}
        onOpenChange={(open) => !open && setPickForSlot(null)}
        title={pickForSlot ? `Choose image for: ${pickForSlot.label}` : ""}
        confirmLabel="Use this image"
        excludeIds={pickForSlot?.assetId ? [pickForSlot.assetId] : []}
        onConfirm={async (picked) => {
          if (pickForSlot && picked[0]) await assignToSlot(picked[0], pickForSlot);
          setPickForSlot(null);
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gallery card
// ---------------------------------------------------------------------------

function MediaCard({ asset, onEdit, onReplace, onDelete }: { asset: MediaAsset; onEdit: () => void; onReplace: () => void; onDelete: () => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-border/10 bg-card shadow-card">
      <button type="button" onClick={onEdit} className="relative block aspect-[4/3] overflow-hidden bg-secondary text-left" aria-label={`Edit ${asset.name}`}>
        {broken ? (
          <div className="grid h-full place-items-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
          </div>
        ) : (
          <img
            src={mediaSrc(asset.url)}
            alt={asset.altText || asset.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <span className="absolute left-3 top-3">
          {asset.inUse ? (
            <Badge variant="success" className="bg-tide-900/85 text-sand-50 dark:bg-tide-900/85 dark:text-sand-50">
              In use
            </Badge>
          ) : (
            <Badge variant="secondary" className="bg-background/90">
              Unused
            </Badge>
          )}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
          {asset.format || "IMG"}
        </span>
      </button>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <p className="line-clamp-1 font-semibold text-foreground" title={asset.name}>
            {asset.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {asset.category} · {formatBytes(asset.size)}
            {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""} · {formatDate(asset.createdAt)}
          </p>
        </div>
        <p className={cn("line-clamp-2 text-xs", asset.altText ? "text-foreground/70" : "italic text-amber-600 dark:text-amber-300")}>
          {asset.altText ? `Alt: ${asset.altText}` : "No alt text yet"}
        </p>
        <UsageList usage={asset.usage} compact />
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
          <Button size="sm" variant="outline" onClick={onReplace}>
            <Replace /> Replace
          </Button>
          <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-300" onClick={onDelete}>
            <Trash2 /> Delete
          </Button>
        </div>
      </div>
    </article>
  );
}

function UsageList({ usage, compact }: { usage: MediaUsage[]; compact?: boolean }) {
  if (usage.length === 0) return <p className="text-xs text-muted-foreground">Not shown anywhere on the website.</p>;
  const shown = compact ? usage.slice(0, 2) : usage;
  return (
    <ul className="space-y-1">
      {shown.map((u, i) => (
        <li key={`${u.label}-${i}`} className="flex items-start gap-1.5 text-xs text-foreground/75">
          <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", u.type === "slot" ? "bg-gold-500" : "bg-tide-500")} />
          <span>
            {u.label}
            {!compact && <span className="text-muted-foreground"> — {u.page}</span>}
          </span>
        </li>
      ))}
      {compact && usage.length > 2 && <li className="text-xs text-muted-foreground">+{usage.length - 2} more</li>}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Website sections view
// ---------------------------------------------------------------------------

function SlotsView({
  slots,
  assetById,
  onReplace,
  onChoose,
  onEdit,
}: {
  slots: SiteSlot[];
  assetById: Map<string, MediaAsset>;
  onReplace: (slot: SiteSlot) => void;
  onChoose: (slot: SiteSlot) => void;
  onEdit: (asset: MediaAsset) => void;
}) {
  const pages = [...new Set(slots.map((s) => s.page))];
  return (
    <div className="space-y-6">
      <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-foreground/75">
        Each card is a fixed place on the public website. <b>Replace image</b> uploads a new photo into that exact spot;{" "}
        <b>Choose from library</b> uses an image you already have. Changes appear on the website immediately.
      </p>
      {pages.map((page) => (
        <section key={page}>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">{page}</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {slots
              .filter((s) => s.page === page)
              .map((slot) => {
                const asset = slot.assetId ? assetById.get(slot.assetId) : undefined;
                return (
                  <article key={slot.key} className="flex flex-col gap-3 rounded-3xl border border-border/10 bg-card p-3 shadow-card">
                    <div className="flex gap-4">
                      <img
                        src={mediaSrc(asset?.url || slot.defaultUrl)}
                        alt={asset?.altText || slot.defaultAlt}
                        loading="lazy"
                        className="h-20 w-28 shrink-0 rounded-2xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug">{slot.label}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {!asset ? "Showing the original built-in image" : asset.name === slot.label ? `${asset.format || "Image"} · ${formatBytes(asset.size)}` : `Showing: ${asset.name}`}
                        </p>
                      </div>
                    </div>
                    <div>
                      <div className="flex flex-wrap gap-1.5 border-t border-border/10 pt-3">
                        <Button size="sm" variant="outline" onClick={() => onReplace(slot)}>
                          <Replace /> Replace image
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onChoose(slot)}>
                          <Images /> Choose from library
                        </Button>
                        {asset && (
                          <Button size="sm" variant="ghost" onClick={() => onEdit(asset)} aria-label="Edit details">
                            <Pencil />
                          </Button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

interface PendingUpload {
  id: number;
  prepared?: PreparedImage;
  original: File;
  name: string;
  altText: string;
  description: string;
  category: string;
  slotKey: string;
  status: "preparing" | "ready" | "uploading" | "done" | "error";
  error?: string;
}

function SlotSelect({ slots, value, onChange, currentAssetId }: { slots: SiteSlot[]; value: string; onChange: (v: string) => void; currentAssetId?: string }) {
  return (
    <select className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not placed on a website section</option>
      {slots.map((slot) => (
        <option key={slot.key} value={slot.key}>
          {slot.label}
          {slot.assetId && slot.assetId !== currentAssetId ? " (replaces current image)" : ""}
        </option>
      ))}
    </select>
  );
}

function UploadDialog({
  open,
  onOpenChange,
  categories,
  slots,
  initialSlot,
  onUploaded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: string[];
  slots: SiteSlot[];
  initialSlot: string;
  onUploaded: () => Promise<void> | void;
}) {
  const notify = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<PendingUpload[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const nextId = useRef(1);

  useEffect(() => {
    if (!open) {
      items.forEach((i) => i.prepared && URL.revokeObjectURL(i.prepared.previewUrl));
      setItems([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const update = (id: number, patch: Partial<PendingUpload>) => setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const addFiles = (files: FileList | File[]) => {
    const slot = slots.find((s) => s.key === initialSlot);
    const additions: PendingUpload[] = Array.from(files).map((file, index) => ({
      id: nextId.current++,
      original: file,
      name: nameFromFile(file),
      altText: "",
      description: "",
      category: slot?.category || "General",
      slotKey: index === 0 && items.length === 0 ? initialSlot : "",
      status: "preparing",
    }));
    setItems((list) => [...list, ...additions]);
    for (const item of additions) {
      prepareImage(item.original)
        .then((prepared) => update(item.id, { prepared, status: "ready" }))
        .catch((err) => update(item.id, { status: "error", error: err.message }));
    }
  };

  const duplicateSlot = useMemo(() => {
    const used = items.filter((i) => i.slotKey && i.status !== "done").map((i) => i.slotKey);
    return used.find((key, index) => used.indexOf(key) !== index);
  }, [items]);

  const ready = items.filter((i) => i.status === "ready");
  const canUpload = ready.length > 0 && !busy && !duplicateSlot && ready.every((i) => i.name.trim());

  const uploadAll = async () => {
    setBusy(true);
    let ok = 0;
    for (const item of items) {
      if (item.status !== "ready" || !item.prepared) continue;
      update(item.id, { status: "uploading", error: undefined });
      try {
        await api.uploadMedia(item.prepared.file, {
          name: item.name.trim(),
          altText: item.altText.trim(),
          description: item.description.trim(),
          category: item.category,
          slotKey: item.slotKey,
          width: item.prepared.width,
          height: item.prepared.height,
        });
        update(item.id, { status: "done" });
        ok += 1;
      } catch (err) {
        update(item.id, { status: "error", error: err instanceof Error ? err.message : "Upload failed." });
      }
    }
    setBusy(false);
    await onUploaded();
    if (ok) notify(`${ok} image${ok === 1 ? "" : "s"} uploaded to the media library.`);
    setItems((list) => {
      const remaining = list.filter((i) => i.status !== "done");
      if (remaining.length === 0) onOpenChange(false);
      return remaining;
    });
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-3xl" hideClose={busy}>
        <DialogHeader>
          <DialogTitle>Upload images</DialogTitle>
          <DialogDescription>JPG, PNG or WebP. Large photos are resized automatically. Add a name and alt text for each image.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-8 text-center transition",
              dragging ? "border-primary bg-primary/5" : "border-border/30 hover:border-primary/60 hover:bg-secondary"
            )}
          >
            <Upload className="h-7 w-7 text-muted-foreground" />
            <p className="mt-2 text-sm font-semibold">Drop images here or click to choose</p>
            <p className="text-xs text-muted-foreground">You can select several images at once</p>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT_ATTR}
              multiple
              hidden
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                if (e.target.files?.length) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {duplicateSlot && (
            <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
              Two images are set to the same website section. Choose a different section for one of them.
            </p>
          )}

          {items.map((item) => (
            <div key={item.id} className="grid gap-4 rounded-3xl border border-border/10 bg-card p-4 sm:grid-cols-[160px_1fr]">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary">
                {item.prepared ? (
                  <img src={item.prepared.previewUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-muted-foreground">
                    {item.status === "error" ? <ImageOff className="h-6 w-6" /> : <Loader2 className="h-6 w-6 animate-spin" />}
                  </div>
                )}
                {item.status === "uploading" && (
                  <div className="absolute inset-0 grid place-items-center bg-background/60">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                )}
                {item.status === "done" && (
                  <div className="absolute inset-0 grid place-items-center bg-tide-900/60 text-sand-50">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                )}
              </div>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    {item.original.name}
                    {item.prepared && ` · ${formatBytes(item.prepared.file.size)} · ${item.prepared.width}×${item.prepared.height}`}
                    {item.prepared?.resized && " · resized"}
                  </p>
                  {!busy && (
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground"
                      aria-label="Remove from upload list"
                      onClick={() => setItems((list) => list.filter((i) => i.id !== item.id))}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {item.error && <p className="text-xs text-red-600 dark:text-red-300">{item.error}</p>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Image name" error={!item.name.trim() ? "A name is required." : undefined}>
                    <Input value={item.name} disabled={busy} onChange={(e) => update(item.id, { name: e.target.value })} />
                  </Field>
                  <Field label="Category">
                    <select className={fieldClass} value={item.category} disabled={busy} onChange={(e) => update(item.id, { category: e.target.value })}>
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Alt text" hint="Describe the photo for screen readers." className="sm:col-span-2">
                    <Input value={item.altText} disabled={busy} onChange={(e) => update(item.id, { altText: e.target.value })} />
                  </Field>
                  <Field label="Description" className="sm:col-span-2">
                    <Input value={item.description} disabled={busy} onChange={(e) => update(item.id, { description: e.target.value })} />
                  </Field>
                  <Field label="Show on website section" className="sm:col-span-2">
                    <SlotSelect slots={slots} value={item.slotKey} onChange={(v) => update(item.id, { slotKey: v })} />
                  </Field>
                </div>
              </div>
            </div>
          ))}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={uploadAll} disabled={!canUpload} loading={busy}>
            <Upload /> Upload {ready.length > 0 ? `${ready.length} image${ready.length === 1 ? "" : "s"}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Edit details
// ---------------------------------------------------------------------------

function EditDialog({
  asset,
  slots,
  categories,
  onClose,
  onSaved,
  onReplace,
  onDelete,
}: {
  asset: MediaAsset;
  slots: SiteSlot[];
  categories: string[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  onReplace: (asset: MediaAsset) => void;
  onDelete: (asset: MediaAsset) => void;
}) {
  const notify = useToast();
  const [form, setForm] = useState({
    name: asset.name,
    altText: asset.altText,
    description: asset.description,
    category: asset.category,
    slotKey: asset.slotKey || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    if (!form.name.trim()) {
      setError("Please give the image a name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.updateMedia(asset.id, { ...form, slotKey: form.slotKey || null });
      await onSaved();
      notify("Image details saved.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const slotChanging = (asset.slotKey || "") !== form.slotKey;

  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Edit image</DialogTitle>
          <DialogDescription>Update how this image is described and where it appears.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
            <div className="space-y-4">
              <div className="overflow-hidden rounded-3xl bg-secondary">
                <img src={mediaSrc(asset.url)} alt={asset.altText || asset.name} className="max-h-[360px] w-full object-contain" />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-2xl bg-secondary p-4 text-xs">
                <Detail label="Format">{asset.format || "—"}</Detail>
                <Detail label="File size">{formatBytes(asset.size)}</Detail>
                <Detail label="Dimensions">{asset.width && asset.height ? `${asset.width} × ${asset.height}` : "—"}</Detail>
                <Detail label="Source">{SOURCE_LABEL[asset.source] || asset.source}</Detail>
                <Detail label="Added">{formatDate(asset.createdAt)}</Detail>
                <Detail label="Last changed">{formatDate(asset.updatedAt)}</Detail>
              </dl>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">Where it appears</p>
                <UsageList usage={asset.usage} />
              </div>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-tide-700 hover:underline dark:text-gold-300"
                onClick={() => {
                  navigator.clipboard?.writeText(new URL(mediaSrc(asset.url), window.location.origin).href);
                  notify("Image address copied.", "info");
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy image address
              </button>
            </div>
            <div className="space-y-4">
              {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
              <Field label="Image name">
                <Input value={form.name} onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="Alt text" hint="Read aloud by screen readers; also used as the image's description on the website.">
                <Input value={form.altText} onChange={(e) => set({ altText: e.target.value })} />
              </Field>
              <Field label="Description">
                <textarea className={cn(fieldClass, "h-24 resize-y py-2.5")} value={form.description} onChange={(e) => set({ description: e.target.value })} />
              </Field>
              <Field label="Category">
                <select className={fieldClass} value={form.category} onChange={(e) => set({ category: e.target.value })}>
                  {[...new Set([...categories, form.category])].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field
                label="Website section"
                hint={
                  slotChanging
                    ? form.slotKey
                      ? "This image will take over the selected section as soon as you save."
                      : "The section will go back to its original built-in image."
                    : "Room photos are managed from Room Management."
                }
              >
                <SlotSelect slots={slots} value={form.slotKey} onChange={(v) => set({ slotKey: v })} currentAssetId={asset.id} />
              </Field>
            </div>
          </div>
        </DialogBody>
        <DialogFooter className="sm:justify-between">
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="ghost" className="text-red-600 hover:bg-red-500/10 dark:text-red-300" onClick={() => onDelete(asset)} disabled={busy}>
              <Trash2 /> Delete
            </Button>
            <Button variant="outline" onClick={() => onReplace(asset)} disabled={busy}>
              <Replace /> Replace image
            </Button>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={save} loading={busy}>
              Save changes
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Replace
// ---------------------------------------------------------------------------

function ReplaceDialog({ asset, onClose, onReplaced }: { asset: MediaAsset; onClose: () => void; onReplaced: () => Promise<void> | void }) {
  const notify = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      if (prepared) URL.revokeObjectURL(prepared.previewUrl);
    },
    [prepared]
  );

  const choose = async (file?: File) => {
    if (!file) return;
    setError("");
    setPreparing(true);
    try {
      setPrepared(await prepareImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this image.");
    } finally {
      setPreparing(false);
    }
  };

  const replace = async () => {
    if (!prepared) return;
    setBusy(true);
    setError("");
    try {
      await api.replaceMedia(asset.id, prepared.file, { width: prepared.width, height: prepared.height });
      await onReplaced();
      notify(asset.inUse ? "Image replaced. The website now shows the new photo." : "Image replaced.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not replace the image.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-w-3xl" hideClose={busy}>
        <DialogHeader>
          <DialogTitle>Replace “{asset.name}”</DialogTitle>
          <DialogDescription>The new photo takes the exact place of the current one everywhere it is used. Name, alt text and placement are kept.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <figure>
              <figcaption className="mb-2 text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">Current</figcaption>
              <img src={mediaSrc(asset.url)} alt="" className="aspect-[4/3] w-full rounded-2xl bg-secondary object-cover" />
            </figure>
            <figure>
              <figcaption className="mb-2 text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">New</figcaption>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-border/30 bg-secondary text-muted-foreground transition hover:border-primary/60"
              >
                {preparing ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : prepared ? (
                  <img src={prepared.previewUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-2 text-sm">
                    <ImageIcon className="h-7 w-7" /> Choose a photo
                  </span>
                )}
              </button>
              <input ref={inputRef} type="file" accept={ACCEPT_ATTR} hidden onChange={(e) => choose(e.target.files?.[0])} />
              {prepared && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatBytes(prepared.file.size)} · {prepared.width}×{prepared.height}
                  {prepared.resized && " · resized for the web"}
                </p>
              )}
            </figure>
          </div>
          {asset.usage.length > 0 && (
            <div className="rounded-2xl bg-secondary p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">Will be updated on</p>
              <UsageList usage={asset.usage} />
            </div>
          )}
          {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {prepared && (
            <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
              Choose another
            </Button>
          )}
          <Button onClick={replace} disabled={!prepared} loading={busy}>
            <Replace /> Replace image
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

function DeleteDialog({ asset, onClose, onDeleted }: { asset: MediaAsset; onClose: () => void; onDeleted: () => Promise<void> | void }) {
  const notify = useToast();
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slotUsage = asset.usage.find((u) => u.type === "slot");
  const roomUsage = asset.usage.filter((u) => u.type === "room");

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await api.deleteMedia(asset.id, asset.inUse);
      await onDeleted();
      notify(`"${asset.name}" was deleted.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete image.");
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={`Delete “${asset.name}”?`}
      description={asset.inUse ? "This image is currently used on the website." : "This image is not used anywhere on the website."}
      destructive
      busy={busy}
      confirmLabel="Delete image"
      confirmDisabled={asset.inUse && !acknowledged}
      onConfirm={confirm}
    >
      <div className="space-y-3 text-sm">
        <div className="flex items-center gap-3 rounded-2xl bg-secondary p-3">
          <img src={mediaSrc(asset.url)} alt="" className="h-14 w-20 rounded-xl object-cover" />
          <p className="text-xs text-muted-foreground">
            {asset.category} · {formatBytes(asset.size)}
          </p>
        </div>
        {asset.inUse && (
          <>
            <ul className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              {slotUsage && (
                <li>
                  <b>{slotUsage.label}</b> will go back to its original built-in image.
                </li>
              )}
              {roomUsage.map((u) => (
                <li key={u.label}>
                  Removed from <b>{u.label}</b>.
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-2 text-xs">
              <input type="checkbox" className="mt-0.5" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
              I understand this changes the public website.
            </label>
          </>
        )}
        <p className="text-xs text-muted-foreground">This cannot be undone.</p>
        {error && <p className="rounded-xl bg-red-500/10 p-3 text-red-700 dark:text-red-300">{error}</p>}
      </div>
    </ConfirmDialog>
  );
}

// ---------------------------------------------------------------------------
// Picker (shared with Room Management)
// ---------------------------------------------------------------------------

export function MediaPickerDialog({
  open,
  onOpenChange,
  title,
  multiple = false,
  confirmLabel = "Select",
  excludeUrls = [],
  excludeIds = [],
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  multiple?: boolean;
  confirmLabel?: string;
  excludeUrls?: string[];
  excludeIds?: string[];
  onConfirm: (assets: MediaAsset[]) => Promise<void> | void;
}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelected([]);
    setQuery("");
    setLoading(true);
    setError("");
    api
      .mediaLibrary()
      .then(setLibrary)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load images."))
      .finally(() => setLoading(false));
  }, [open]);

  const assets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (library?.assets || []).filter(
      (a) =>
        !excludeUrls.includes(a.url) &&
        !excludeIds.includes(a.id) &&
        (category === "all" || a.category === category) &&
        (!q || `${a.name} ${a.altText} ${a.category}`.toLowerCase().includes(q))
    );
  }, [library, query, category, excludeUrls, excludeIds]);

  const toggle = (id: string) =>
    setSelected((list) => (multiple ? (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]) : [id]));

  const confirm = async () => {
    const byId = new Map((library?.assets || []).map((a) => [a.id, a]));
    setBusy(true);
    try {
      await onConfirm(selected.map((id) => byId.get(id)!).filter(Boolean));
    } finally {
      setBusy(false);
    }
  };

  const categories = [...new Set((library?.assets || []).map((a) => a.category))].sort();

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{multiple ? "Select one or more images from the media library." : "Select an image from the media library."}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search images…" className="pl-10" />
            </div>
            <select className={fieldClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {loading ? (
            <div className="grid place-items-center py-12 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : error ? (
            <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>
          ) : assets.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No images found.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {assets.map((asset) => {
                const isSelected = selected.includes(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => toggle(asset.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      "group relative overflow-hidden rounded-2xl border-2 bg-secondary text-left transition",
                      isSelected ? "border-primary ring-2 ring-primary/30" : "border-transparent hover:border-primary/40"
                    )}
                  >
                    <img src={mediaSrc(asset.url)} alt={asset.altText || asset.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    <span className="block truncate px-2 py-1.5 text-xs font-medium">{asset.name}</span>
                    {isSelected && (
                      <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={selected.length === 0} loading={busy}>
            {confirmLabel}
            {multiple && selected.length > 0 ? ` (${selected.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
