import '../src/config/load-env';
import { hash } from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';

const candidates = [
  ['Артем', 'Артеменко'],
  ['Олена', 'Коваль'],
  ['Марія', 'Бондар'],
  ['Данило', 'Шевченко'],
  ['Софія', 'Мельник'],
  ['Назар', 'Левченко'],
  ['Анна', 'Савчук'],
  ['Іван', 'Кравчук'],
];

async function seed() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Configure DIRECT_URL or DATABASE_URL');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }, { schema: 'christmas_vote' }) });

  try {
    const admin = await prisma.user.findUnique({ where: { nickname: 'admin' } });
    if (!admin) {
      const password = await hash(process.env.SEED_ADMIN_PASSWORD || '123456');
      await prisma.user.upsert({
        where: { nickname: 'admin' },
        create: { nickname: 'admin', password },
        update: {},
      });
    }

    await prisma.$transaction([
      ...candidates.map(([firstName, lastName], index) => {
        const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
        return prisma.candidate.upsert({
          where: { id },
          create: { id, firstName, lastName },
          update: {},
        });
      }),
      prisma.displaySettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} }),
    ]);

    console.log(`Seeded admin and ${candidates.length} example participants.`);
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
