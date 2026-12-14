import "dotenv/config";

import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed demo activities.");
}

const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString }),
});

const demoActivities = [
  { name: "Demo: Deep Work & Writing", totalSeconds: 2_538, targetSeconds: 216_000 },
  { name: "Demo: Reading", totalSeconds: 4_500, targetSeconds: 108_000 },
  { name: "Demo: Strength Training", totalSeconds: 0, targetSeconds: 57_600 },
];

async function main() {
  for (const activity of demoActivities) {
    await prisma.activity.upsert({
      where: { name: activity.name },
      update: {},
      create: activity,
    });
  }

  console.log(`Seeded ${demoActivities.length} demo activities (existing rows preserved).`);
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed demo activities.");
    throw error;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
