// Idempotent setup for rooms and the website media library.
// Safe to run repeatedly: it only adds what is missing and never overwrites
// values an administrator has already changed.
//
//   npm run db:seed
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { prisma } from "../server/db.js";
import { SITE_IMAGE_SLOTS } from "../server/config/siteImageSlots.js";
import { normalizeRoomImages, registerRoomImages, formatFromUrl } from "../server/services/media.service.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "..", "public");

const initialRooms = [
  {
    numeral: "I",
    volcano: "KARISIMBI",
    meaning: '"The Guide" — tallest of the five, visible for miles',
    elevation: "4,127 m",
    images: [
      "https://images.pexels.com/photos/9130978/pexels-photo-9130978.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/237371/pexels-photo-237371.jpeg?auto=compress&cs=tinysrgb&w=1200",
    ],
    price: 50,
    currency: "USD",
    tier: "VIP",
    description: "A garden-facing room named for the peak that has guided travelers toward Musanze for generations.",
    badge: "KINGS ROOM",
  },
  {
    numeral: "II",
    volcano: "GAHINGA",
    meaning: '"A Little Pile of Stones" — the smallest, gentlest peak',
    elevation: "3,474 m",
    images: [
      "https://images.pexels.com/photos/262048/pexels-photo-262048.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200",
    ],
    price: 30,
    currency: "USD",
    tier: "Standard",
    description: "Our coziest room, named after the smallest of the Virunga volcanoes — warm, unhurried, easy to love.",
  },
  {
    numeral: "III",
    volcano: "SABYINYO",
    meaning: '"Old Man\'s Teeth" — the oldest, jagged-peaked volcano',
    elevation: "3,669 m",
    images: [
      "https://images.pexels.com/photos/30708768/pexels-photo-30708768.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200",
    ],
    price: 30,
    currency: "USD",
    tier: "Standard",
    description: "Named for the range's oldest volcano and the slopes where our gorilla families are most often found.",
    badge: "Gorilla Zone View",
  },
  {
    numeral: "IV",
    volcano: "BISOKE",
    meaning: '"Rainy" — home to a crater lake at its summit',
    elevation: "3,711 m",
    images: [
      "https://images.pexels.com/photos/258192/pexels-photo-258192.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200",
    ],
    price: 30,
    currency: "USD",
    tier: "Standard",
    description: "A bright, forest-facing room named for the volcano famous for the crater lake waiting at its summit.",
  },
  {
    numeral: "V",
    volcano: "MUHABURA",
    meaning: '"White Shell" — the tallest peak in the Virunga range',
    elevation: "4,507 m",
    images: [
      "https://images.pexels.com/photos/35258541/pexels-photo-35258541.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200",
      "https://images.pexels.com/photos/237371/pexels-photo-237371.jpeg?auto=compress&cs=tinysrgb&w=1200",
    ],
    price: 30,
    currency: "USD",
    tier: "Standard",
    description: "Our flagship suite, named for the highest of the Five Virunga volcanoes — the resort's grandest room.",
    badge: "Flagship Suite",
  },
];

// The amenities the room detail page showed before they became editable.
const defaultAmenities = (volcano) => [
  "Private bathroom",
  volcano === "KARISIMBI" ? "Full board" : "Half board",
  "Wi-Fi",
  "Mountain atmosphere",
  ...(volcano === "KARISIMBI" ? ["Private kitchen"] : []),
];

const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };
function romanToInt(value) {
  const chars = String(value).toUpperCase().split("");
  if (!chars.length || chars.some((c) => !ROMAN[c])) return 0;
  return chars.reduce((sum, c, i) => sum + (ROMAN[c] < (ROMAN[chars[i + 1]] || 0) ? -ROMAN[c] : ROMAN[c]), 0);
}

// Images in /public that are not tied to a website section yet.
const PUBLIC_FILE_CATEGORIES = {
  "amenity-bar.jpg": "Facilities",
  "amenity-massage.jpg": "Facilities",
  "bar-terrace.jpg": "Restaurant & Dining",
  "bar.jpg": "Restaurant & Dining",
  "barr.jpg": "Restaurant & Dining",
  "vip-room.jpeg": "Rooms",
  "room1.jpeg": "Rooms",
  "gorilla.jpg": "Activities",
  "landing page.jpeg": "Hero & Banners",
};

function listPublicImages(dir = PUBLIC_DIR, prefix = "") {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return listPublicImages(path.join(dir, entry.name), `${prefix}${entry.name}/`);
    if (!/\.(jpe?g|png|webp)$/i.test(entry.name)) return [];
    const full = path.join(dir, entry.name);
    return [{ rel: `${prefix}${entry.name}`, url: `/${prefix}${entry.name}`, size: fs.statSync(full).size }];
  });
}

const publicFileSize = (url) => {
  try {
    return url.startsWith("/") ? fs.statSync(path.join(PUBLIC_DIR, decodeURI(url.slice(1)))).size : 0;
  } catch {
    return 0;
  }
};

async function remoteFileSize(url) {
  try {
    const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) });
    return Number(response.headers.get("content-length")) || 0;
  } catch {
    return 0;
  }
}

const prettyName = (file) =>
  file
    .replace(/\.[^.]+$/, "")
    .replace(/\.JPG$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

async function seedRooms() {
  const existing = await prisma.room.findMany();
  console.log(`Found ${existing.length} existing rooms`);
  for (const room of initialRooms) {
    if (existing.some((r) => r.volcano.toLowerCase() === room.volcano.toLowerCase())) continue;
    await prisma.room.create({ data: { ...room, amenities: defaultAmenities(room.volcano), sortOrder: romanToInt(room.numeral) } });
    console.log(`Created room ${room.numeral} · ${room.volcano}`);
  }

  // Fill the new detail fields once, for rooms created before they existed.
  for (const room of await prisma.room.findMany()) {
    const data = {};
    if (room.amenities.length === 0) data.amenities = defaultAmenities(room.volcano.toUpperCase());
    if (room.sortOrder === 0) data.sortOrder = romanToInt(room.numeral) || 100;
    if (room.images.some((url) => url.startsWith("data:"))) {
      data.images = await normalizeRoomImages(room.images);
      console.log(`Moved inline photos of ${room.numeral} · ${room.volcano} into image storage`);
    }
    if (Object.keys(data).length) await prisma.room.update({ where: { id: room.id }, data });
  }
}

async function seedMedia() {
  let created = 0;

  for (const slot of SITE_IMAGE_SLOTS) {
    if (await prisma.mediaAsset.findUnique({ where: { slotKey: slot.key } })) continue;
    const isRemote = /^https?:/.test(slot.defaultUrl);
    await prisma.mediaAsset.create({
      data: {
        name: slot.label,
        category: slot.category,
        altText: slot.defaultAlt,
        description: `Original image for: ${slot.label} (${slot.page}).`,
        url: slot.defaultUrl,
        slotKey: slot.key,
        format: formatFromUrl(slot.defaultUrl),
        size: isRemote ? await remoteFileSize(slot.defaultUrl) : publicFileSize(slot.defaultUrl),
        source: isRemote ? "external" : "site",
      },
    });
    created += 1;
  }

  for (const room of await prisma.room.findMany()) await registerRoomImages(room);

  for (const file of listPublicImages()) {
    if (await prisma.mediaAsset.findFirst({ where: { url: file.url } })) continue;
    await prisma.mediaAsset.create({
      data: {
        name: prettyName(path.basename(file.rel)),
        category: PUBLIC_FILE_CATEGORIES[file.rel] || "General",
        url: file.url,
        format: formatFromUrl(file.url),
        size: file.size,
        source: "site",
        description: "Photo from the website's image folder, not yet placed on a page.",
      },
    });
    created += 1;
  }

  // Sizes for room photos hosted on Pexels, where they are still unknown.
  for (const asset of await prisma.mediaAsset.findMany({ where: { size: 0, source: "external" } })) {
    const size = await remoteFileSize(asset.url);
    if (size) await prisma.mediaAsset.update({ where: { id: asset.id }, data: { size } });
  }

  console.log(`Media library: ${created} slot/folder images added, ${await prisma.mediaAsset.count()} images in total`);
}

async function main() {
  console.log("Starting database seed...");
  await seedRooms();
  await seedMedia();
  console.log("Database seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
