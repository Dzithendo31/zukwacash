import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Category } from './models/Category';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/zukwacash';

const defaultCategories = [
  { name: 'Housing/Rent', color: '#8b5cf6' },
  { name: 'Utilities', color: '#06b6d4' },
  { name: 'Groceries', color: '#22c55e' },
  { name: 'Transport/Fuel', color: '#3b82f6' },
  { name: 'Insurance', color: '#64748b' },
  { name: 'Medical/Healthcare', color: '#14b8a6' },
  { name: 'Debt Repayments', color: '#ef4444' },
  { name: 'Eating Out/Takeaways', color: '#f59e0b' },
  { name: 'Entertainment', color: '#f43f5e' },
  { name: 'Clothing', color: '#f97316' },
  { name: 'Personal Care', color: '#ec4899' },
  { name: 'Gym/Fitness', color: '#84cc16' },
  { name: 'Savings', color: '#10b981' },
  { name: 'Investments', color: '#6366f1' },
  { name: 'Emergency Fund', color: '#0ea5e9' },
  { name: 'Car Maintenance', color: '#78716c' },
  { name: 'Home Repairs', color: '#a855f7' },
  { name: 'Gifts', color: '#d946ef' },
  { name: 'Subscriptions', color: '#db2777' },
  { name: 'Education/Courses', color: '#4f46e5' },
  { name: 'Donations/Tithing', color: '#eab308' },
  { name: 'Pet Expenses', color: '#b45309' },
  { name: 'Travel', color: '#2563eb' },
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
