import { z } from "zod";

const text = (max) => z.string().trim().max(max);
const tagList = z
  .array(z.string().trim().min(1).max(80))
  .max(40, "Use at most 40 entries per list.")
  .transform((items) => [...new Set(items)]);
const count = (label, max) =>
  z.coerce
    .number({ message: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(0, `${label} cannot be negative.`)
    .max(max, `${label} is too high.`);

const fields = {
  numeral: text(20).min(1, "Room number is required."),
  volcano: text(60).min(1, "Room name is required."),
  meaning: text(200).min(1, "Room title / tagline is required."),
  elevation: text(60),
  description: text(4000).min(1, "Room description is required."),
  price: z.coerce
    .number({ message: "Price must be a number." })
    .int("Price must be a whole number.")
    .min(0, "Price cannot be negative.")
    .max(1000000, "Price is too high."),
  currency: text(3).toUpperCase().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter code such as USD."),
  tier: text(40).min(1, "Room category is required."),
  badge: z.union([text(60), z.null()]),
  images: z.array(z.string()).max(30, "A room can have at most 30 photos."),
  capacityAdults: count("Adults", 50),
  capacityChildren: count("Children", 50),
  beds: count("Beds", 50),
  bedTypes: text(120),
  size: text(40),
  amenities: tagList,
  features: tagList,
  location: text(120),
  availability: z.enum(["available", "unavailable", "maintenance"], { message: "Choose a valid availability status." }),
  published: z.boolean(),
  sortOrder: count("Display order", 10000),
};

const createDefaults = {
  elevation: "",
  currency: "USD",
  badge: null,
  images: [],
  capacityAdults: 2,
  capacityChildren: 0,
  beds: 1,
  bedTypes: "",
  size: "",
  amenities: [],
  features: [],
  location: "",
  availability: "available",
  published: true,
  sortOrder: 0,
};

export const createRoomSchema = z.object(
  Object.fromEntries(
    Object.entries(fields).map(([key, schema]) => [key, key in createDefaults ? schema.default(createDefaults[key]) : schema])
  )
);

// Updates accept any subset of fields and apply no defaults.
export const updateRoomSchema = z.object(
  Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.optional()]))
);
