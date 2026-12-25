// Every fixed place on the public website that shows a photo.
//
// The frontend asks for each slot by `key` (see src/hooks/useSiteImage.ts) and
// falls back to `defaultUrl`/`defaultAlt` — the image that was hard-coded
// before the media library existed — so the website looks exactly the same
// until an administrator assigns a different image to a slot.
//
// Keep keys in sync with the components that use them.
export const SITE_IMAGE_SLOTS = [
  {
    key: "brand.logo",
    label: "Logo (navigation bar & footer)",
    page: "All pages",
    category: "Branding",
    defaultUrl: "/logo.jpg",
    defaultAlt: "Gorilla Recreational Resort crest",
  },
  {
    key: "home.hero",
    label: "Homepage hero background",
    page: "Homepage",
    category: "Hero & Banners",
    defaultUrl: "/pages.png",
    defaultAlt: "Mount Sabyinyo and the Volcanoes National Park landscape in Rwanda",
  },
  {
    key: "bar.hero",
    label: "Forest Terrace Bar banner",
    page: "Homepage · Outdoor bar",
    category: "Restaurant & Dining",
    defaultUrl: "/outdoor.jpeg",
    defaultAlt: "Gorilla Recreational Resort's open-air forest terrace bar in the evening",
  },
  {
    key: "bar.menu.coffee",
    label: "Bar menu · Coffee & Tea Corner",
    page: "Homepage · Outdoor bar",
    category: "Restaurant & Dining",
    defaultUrl: "https://images.pexels.com/photos/17205573/pexels-photo-17205573.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Coffee & Tea Corner",
  },
  {
    key: "bar.menu.juices",
    label: "Bar menu · Fresh Juices",
    page: "Homepage · Outdoor bar",
    category: "Restaurant & Dining",
    defaultUrl: "https://images.pexels.com/photos/12954679/pexels-photo-12954679.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Fresh Juices",
  },
  {
    key: "bar.menu.mocktails",
    label: "Bar menu · Mocktails & Refreshments",
    page: "Homepage · Outdoor bar",
    category: "Restaurant & Dining",
    defaultUrl: "https://images.pexels.com/photos/5668200/pexels-photo-5668200.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Mocktails & Refreshments",
  },
  {
    key: "bar.menu.snacks",
    label: "Bar menu · Bar Snacks & Platters",
    page: "Homepage · Outdoor bar",
    category: "Restaurant & Dining",
    defaultUrl: "https://images.pexels.com/photos/4873730/pexels-photo-4873730.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Bar Snacks & Platters",
  },
  {
    key: "experiences.gorilla",
    label: "Activities gallery · Mountain gorilla",
    page: "Homepage · Experiences",
    category: "Activities",
    defaultUrl: "https://images.pexels.com/photos/38294689/pexels-photo-38294689.jpeg?auto=compress&cs=tinysrgb&w=1400",
    defaultAlt: "Face to face with a mountain gorilla",
  },
  {
    key: "experiences.monkeys",
    label: "Activities gallery · Golden monkeys",
    page: "Homepage · Experiences",
    category: "Activities",
    defaultUrl: "https://images.pexels.com/photos/37585247/pexels-photo-37585247.jpeg?auto=compress&cs=tinysrgb&w=1400",
    defaultAlt: "Golden monkeys in the bamboo",
  },
  {
    key: "experiences.drumming",
    label: "Activities gallery · Iby'Iwacu drumming",
    page: "Homepage · Experiences",
    category: "Activities",
    defaultUrl: "https://images.pexels.com/photos/31523716/pexels-photo-31523716.jpeg?auto=compress&cs=tinysrgb&w=1400",
    defaultAlt: "Drumming at Iby'Iwacu village",
  },
  {
    key: "experiences.lakes",
    label: "Activities gallery · Lake Burera",
    page: "Homepage · Experiences",
    category: "Activities",
    defaultUrl: "https://images.pexels.com/photos/19755751/pexels-photo-19755751.jpeg?auto=compress&cs=tinysrgb&w=1400",
    defaultAlt: "Morning mist over Lake Burera",
  },
  {
    key: "newsletter.background",
    label: "Subscribe section background",
    page: "Homepage · Newsletter",
    category: "Backgrounds",
    defaultUrl: "/contact-resort.jpg",
    defaultAlt: "Gorilla Recreational Resort building",
  },
  {
    key: "rooms.gallery.1",
    label: "Default room gallery photo 1",
    page: "Room detail page (rooms without their own photos)",
    category: "Rooms",
    defaultUrl: "https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Room interior",
  },
  {
    key: "rooms.gallery.2",
    label: "Default room gallery photo 2",
    page: "Room detail page (rooms without their own photos)",
    category: "Rooms",
    defaultUrl: "https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Room interior",
  },
  {
    key: "rooms.gallery.3",
    label: "Default room gallery photo 3",
    page: "Room detail page (rooms without their own photos)",
    category: "Rooms",
    defaultUrl: "https://images.pexels.com/photos/237371/pexels-photo-237371.jpeg?auto=compress&cs=tinysrgb&w=1200",
    defaultAlt: "Room interior",
  },
];

export const SITE_IMAGE_SLOT_KEYS = new Set(SITE_IMAGE_SLOTS.map((slot) => slot.key));

export const MEDIA_CATEGORIES = [
  "Hero & Banners",
  "Rooms",
  "Restaurant & Dining",
  "Activities",
  "Facilities",
  "About & Contact",
  "Backgrounds",
  "Branding",
  "General",
];
