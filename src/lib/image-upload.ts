// Browser-side preparation of photos before they are uploaded.

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const ACCEPT_ATTR = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

// The server accepts up to 4 MB, but smaller files load much faster on the
// website, so photos are kept web-sized: at most 2400 px and about 1.5 MB.
const TARGET_BYTES = 1.5 * 1024 * 1024;
const MAX_EDGE = 2400;

export interface PreparedImage {
  file: Blob;
  width: number;
  height: number;
  previewUrl: string;
  resized: boolean;
}

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return `${file.name}: only JPG, PNG and WebP images are supported.`;
  if (file.size > 40 * 1024 * 1024) return `${file.name}: the file is too large (over 40 MB).`;
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This file could not be read as an image."));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// Large photos (e.g. straight from a phone) are scaled down and re-encoded so
// they upload quickly and fit the server limit. Small images are sent as-is.
export async function prepareImage(file: File): Promise<PreparedImage> {
  const error = validateImageFile(file);
  if (error) throw new Error(error);

  const originalUrl = URL.createObjectURL(file);
  const img = await loadImage(originalUrl);
  const { naturalWidth: width, naturalHeight: height } = img;

  if (file.size <= TARGET_BYTES && Math.max(width, height) <= MAX_EDGE) {
    return { file, width, height, previewUrl: originalUrl, resized: false };
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);

  // PNG keeps transparency as WebP; photos become JPEG.
  const type = file.type === "image/png" ? "image/webp" : file.type === "image/webp" ? "image/webp" : "image/jpeg";
  let blob: Blob | null = null;
  for (const quality of [0.88, 0.8, 0.7, 0.6, 0.5]) {
    blob = await canvasToBlob(canvas, type, quality);
    if (blob && blob.size <= TARGET_BYTES) break;
  }
  URL.revokeObjectURL(originalUrl);
  if (!blob || blob.size > 4 * 1024 * 1024) throw new Error(`${file.name}: could not be reduced below 4 MB.`);
  return { file: blob, width: canvas.width, height: canvas.height, previewUrl: URL.createObjectURL(blob), resized: true };
}

export function formatBytes(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function nameFromFile(file: File) {
  return file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Untitled image";
}
