import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const initialRooms = [
  {
    numeral: "I",
    volcano: "KARISIMBI",
    meaning: '"The Guide" — tallest of the five, visible for miles',
    elevation: "4,127 m",
    image: "https://images.pexels.com/photos/9130978/pexels-photo-9130978.jpeg?auto=compress&cs=tinysrgb&w=1200",
    price: 50,
    currency: "USD",
    tier: "VIP",
    description:
      "A garden-facing room named for the peak that has guided travelers toward Musanze for generations.",
    badge: "KINGS ROOM",
  },
  {
    numeral: "II",
    volcano: "GAHINGA",
    meaning: '"A Little Pile of Stones" — the smallest, gentlest peak',
    elevation: "3,474 m",
    image: "/vip-room.jpeg",
    price: 30,
    currency: "USD",
    tier: "Standard",
    description:
      "Our coziest room, named after the smallest of the Virunga volcanoes — warm, unhurried, easy to love.",
  },
  {
    numeral: "III",
    volcano: "SABYINYO",
    meaning: '"Old Man\'s Teeth" — the oldest, jagged-peaked volcano',
    elevation: "3,669 m",
    image:
      "https://images.pexels.com/photos/30708768/pexels-photo-30708768.jpeg?auto=compress&cs=tinysrgb&w=1200",
    price: 30,
    currency: "USD",
    tier: "Standard",
    description:
      "Named for the range's oldest volcano and the slopes where our gorilla families are most often found.",
    badge: "Gorilla Zone View",
  },
  {
    numeral: "IV",
    volcano: "BISOKE",
    meaning: '"Rainy" — home to a crater lake at its summit',
    elevation: "3,711 m",
    image: "/vip-room.jpeg",
    price: 30,
    currency: "USD",
    tier: "Standard",
    description:
      "A bright, forest-facing room named for the volcano famous for the crater lake waiting at its summit.",
  },
  {
    numeral: "V",
    volcano: "MUHABURA",
    meaning: '"White Shell" — the tallest peak in the Virunga range',
    elevation: "4,507 m",
    image:
      "https://images.pexels.com/photos/35258541/pexels-photo-35258541.jpeg?auto=compress&cs=tinysrgb&w=1200",
    price: 30,
    currency: "USD",
    tier: "Standard",
    description:
      "Our flagship suite, named for the highest of the Five Virunga volcanoes — the resort's grandest room.",
    badge: "Flagship Suite",
  },
];

async function main() {
  console.log("Starting database seed...");

  // Clear existing rooms
  await prisma.room.deleteMany();
  console.log("Cleared existing rooms");

  // Create initial rooms
  for (const room of initialRooms) {
    await prisma.room.create({
      data: room,
    });
    console.log(`Created room: ${room.numeral} · ${room.volcano}`);
  }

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
