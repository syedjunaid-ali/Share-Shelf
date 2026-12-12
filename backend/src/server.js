import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { seedIfEmpty } from './seed/seedData.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5000);

const app = createApp();

// Bind HTTP port immediately for local development server health checks
app.listen(PORT, '0.0.0.0', () => {
  console.log(`ShareShelf backend listening on port ${PORT}`);
});

async function initDatabase() {
  try {
    await connectDB();
    if (process.env.AUTO_SEED !== 'false' && mongoose.connection.readyState === 1) {
      const res = await seedIfEmpty();
      if (res.seeded) {
        console.log('Seeded initial ShareShelf community data.');
      }
    }
  } catch (err) {
    console.error('MongoDB initialization error:', err.message);
  }
}

initDatabase();
