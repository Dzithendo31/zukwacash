import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Category } from './models/Category';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/zukwacash';

const defaultCategories = [
  { name: 'Groceries', color: '#22c55e' },
  { name: 'Eating Out', color: '#f59e0b' },
  { name: 'Transport', color: '#3b82f6' },
  { name: 'Housing', color: '#8b5cf6' },
  { name: 'Utilities', color: '#06b6d4' },
  { name: 'Subscriptions', color: '#ec4899' },
  { name: 'Entertainment', color: '#f43f5e' },
  { name: 'Income', color: '#10b981' },
  { name: 'Shopping', color: '#f97316' },
  { name: 'Healthcare', color: '#14b8a6' },
  { name: 'Education', color: '#6366f1' },
  { name: 'Miscellaneous', color: '#64748b' },
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing categories
    await Category.deleteMany({});
    console.log('Cleared existing categories');

    // Insert default categories
    await Category.insertMany(
      defaultCategories.map(cat => ({
        ...cat,
        userId: 'default-user',
      }))
    );

    console.log(`Seeded ${defaultCategories.length} categories`);
    await mongoose.connection.close();
    console.log('Done!');
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
}

seed();
