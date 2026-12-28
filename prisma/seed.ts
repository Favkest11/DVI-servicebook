/* eslint-disable no-console */
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma';

/**
 * Creates the first real shop and its admin account.
 * The public demo needs no seed: it creates its own data on each visit.
 *
 * Credentials come from the environment, so no password is stored in the repository.
 */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 10) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) in .env');
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    console.log(`User ${email} already exists, nothing to do.`);
    return;
  }
  await prisma.station.create({
    data: {
      name: process.env.SHOP_NAME ?? 'My Repair Shop',
      phone: '+14155550100',
      address: 'Shop address',
      users: { create: { email, passwordHash: await bcrypt.hash(password, 10), name: 'Admin', role: 'ADMIN' } },
    },
  });
  console.log(`Created shop and admin account ${email}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
