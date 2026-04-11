# Quick Start Guide

## Prerequisites Check

1. **Node.js**: v20.14 or higher
   ```bash
   node --version
   ```

2. **MongoDB**: Running on localhost:27017
   ```bash
   # Check if MongoDB is running
   mongo --eval "db.version()"
   # Or on newer versions:
   mongosh --eval "db.version()"
   ```

## First Time Setup (5 minutes)

### 1. Backend Setup

```bash
cd backend

# Dependencies are already installed, but if needed:
# npm install

# Create .env file (already done, but verify it exists)
# Should contain: PORT, MONGODB_URI, ENCRYPTION_KEY

# Generate a secure encryption key if needed:
# PowerShell:
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))

# Update ENCRYPTION_KEY in backend/.env with generated key

# Seed default categories (optional but recommended)
npm run seed
```

### 2. Frontend Setup

```bash
cd ../frontend

# Dependencies are already installed, but if needed:
# npm install

# .env file is already created with default values
```

## Running the App

### Terminal 1 - Backend

```bash
cd backend
npm run dev
```

✅ Backend should start on http://localhost:3001

### Terminal 2 - Frontend

```bash
cd frontend
npm run dev
```

✅ Frontend should start on http://localhost:5173

## First Steps in the App

1. **Open browser**: http://localhost:5173
2. **Create an account**:
   - Go to Accounts page
   - Click "+ Add Account"
   - Example: Name="FNB Cheque", Type="bank"
3. **Import transactions**:
   - Use one of the provided sample files in `statements/`
     (`example-transactions.csv`, `example-transactions-long.csv`,
     or `example-transactions-2026.csv`)
   - Click "Choose File" on your account card
   - Review import results
4. **Create categories** (if not seeded):
   - Go to Categories & Budgets
   - Add categories like "Groceries", "Transport", etc.
5. **Categorize transactions**:
   - Go to Transactions page
   - Use dropdowns to assign categories
6. **Set budgets**:
   - Go to Categories & Budgets
   - Enter monthly limits for categories
7. **View dashboard**:
   - Go to Dashboard to see your financial overview

## Common Issues

### Backend won't start

**Issue**: `Error: ENCRYPTION_KEY environment variable is not set`
**Fix**: Make sure `backend/.env` has `ENCRYPTION_KEY` set

**Issue**: `MongoServerError: connect ECONNREFUSED`
**Fix**: Start MongoDB first
```bash
# Windows
mongod --dbpath C:\data\db

# Or if MongoDB is installed as service:
net start MongoDB
```

### Frontend can't reach backend

**Issue**: Network errors in browser console
**Fix**: 
1. Make sure backend is running on port 3001
2. Check `frontend/.env` has correct `VITE_API_URL`
3. Try restarting both servers

### Import CSV fails

**Issue**: All rows show as errors
**Fix**: Verify CSV format:
- Header row must be: `Date,Description,Amount,Balance`
- Dates: `YYYY-MM-DD` format
- Numbers: Use comma for thousands (e.g., `1,234.56`)

## Testing

Run backend tests:
```bash
cd backend
npm test
```

## Next Steps

- Check the full README.md for detailed documentation
- Explore all pages: Dashboard, Analytics, Accounts, Transactions, Categories
- Try the example CSV file
- Set up budgets and watch for alerts

## Useful Commands

```bash
# Backend
npm run dev      # Development with hot reload
npm run build    # Build for production
npm start        # Run production build
npm test         # Run tests
npm run seed     # Seed default categories

# Frontend
npm run dev      # Development with hot reload
npm run build    # Build for production
npm run preview  # Preview production build
```

## Project Structure at a Glance

```
zukwacash/
├── backend/
│   ├── src/
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # API endpoints
│   │   ├── services/       # Business logic
│   │   └── server.ts       # Entry point
│   └── .env                # Environment variables
├── frontend/
│   ├── src/
│   │   ├── pages/          # React pages
│   │   ├── components/     # Reusable components
│   │   ├── api/            # API client
│   │   └── App.tsx         # Router setup
│   └── .env                # Frontend config
└── statements/             # Sample CSVs for local testing
    ├── example-transactions.csv
    ├── example-transactions-long.csv
    └── example-transactions-2026.csv
```

Happy tracking! 💰
