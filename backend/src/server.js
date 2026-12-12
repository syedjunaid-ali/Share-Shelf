import 'dotenv/config';
import { connectDB } from './config/db.js';
import { seedIfEmpty } from './seed/seedData.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  await connectDB();

  if (process.env.AUTO_SEED !== 'false') {
    const res = await seedIfEmpty();
    if (res.seeded) {
      console.log('Seeded initial ShareShelf community data.');
    }
  }

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`ShareShelf backend listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start ShareShelf backend:', err.message);
  process.exit(1);
});
