import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { seedIfEmpty } from './seedData.js';

async function main() {
  await connectDB();
  const res = await seedIfEmpty();
  console.log(res.seeded ? 'Seed data inserted.' : 'Database already has users; skipped seeding.');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
