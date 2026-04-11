# ZukwaCash - Personal Finance Web App

A single-user personal finance tracking application built with Node.js, Express, MongoDB, React, TypeScript, and Tailwind CSS. Track your finances across multiple bank accounts using manual CSV uploads with automatic duplicate detection, transfer matching, category management, and budgets.

## Features

- **Multiple Account Support**: Bank, Credit Card, Savings, Investment, and Loan accounts
- **CSV Import**: Manual CSV uploads with idempotency and error handling
- **Transfer Detection**: Automatic detection of cross-account transfers
- **Categories & Budgets**: Organize expenses and set monthly budgets with alerts
- **Analytics Dashboard**: Visual charts showing spending by category and budget progress
- **Encryption**: AES-256-GCM encryption for sensitive data (descriptions, account numbers)
- **Net Worth Tracking**: Real-time calculation including credit cards and loans
- 🇿🇦 **ZAR Currency**: Designed for South African Rands

## Tech Stack

### Backend
- Node.js + TypeScript
- Express.js
- MongoDB + Mongoose
- Encryption: AES-256-GCM
- Testing: Jest

### Frontend
- React + TypeScript
- Vite
- React Query (TanStack Query)
- React Router
- Tailwind CSS
- Recharts

## Prerequisites

- Node.js v20.14+ (v20.19+ or v22.12+ recommended)
- MongoDB running locally (default: `mongodb://localhost:27017/zukwacash`)
- npm or pnpm

## Project Structure

```
zukwacash/
├── backend/
│   ├── src/
│   │   ├── models/         # Mongoose models with encryption
│   │   ├── routes/         # API endpoints
│   │   ├── services/       # Business logic (CSV parser, transaction utils)
│   │   ├── middleware/     # Auth middleware (auth-ready)
│   │   ├── utils/          # Encryption utilities
│   │   ├── __tests__/      # Unit tests
│   │   └── server.ts       # Express server entry point
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── api/            # API client
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── lib/            # Utilities
│   │   ├── types/          # TypeScript types
│   │   ├── App.tsx         # Main app with routing
│   │   └── main.tsx        # Entry point
│   ├── package.json
│   └── vite.config.ts
├── statements/             # Sample CSVs for local testing
│   ├── example-transactions.csv
│   ├── example-transactions-long.csv
│   └── example-transactions-2026.csv
└── README.md
```

## Setup

### 1. Install MongoDB

Make sure MongoDB is installed and running on `localhost:27017`.

**Windows:**
```bash
# Using MongoDB Community Edition
# Download from: https://www.mongodb.com/try/download/community
# Or use Chocolatey:
choco install mongodb
```

Start MongoDB:
```bash
mongod --dbpath C:\data\db
```

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env
```

Edit `.env` and set:
```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/zukwacash
ENCRYPTION_KEY=your-32-character-secret-key-change-this-value
NODE_ENV=development
```

**Important:** Generate a secure encryption key. Example:
```bash
# On Linux/Mac
openssl rand -hex 32

# On Windows (PowerShell)
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

### 3. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Create .env file (optional, defaults to localhost:3001)
cp .env.example .env
```

Edit `.env` if needed:
```env
VITE_API_URL=http://localhost:3001/api
```

## Running the Application

### Development Mode

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

Backend will run on http://localhost:3001

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

Frontend will run on http://localhost:5173

### Production Build

**Backend:**
```bash
cd backend
npm run build
npm start
```

**Frontend:**
```bash
cd frontend
npm run build
npm run preview
```

## CSV Format

CSV files must follow this exact format with a header row:

```csv
Date,Description,Amount,Balance
2024-01-15,Grocery Store,-150.50,5000.00
2024-01-16,Salary,5000.00,10000.00
```

### Format Rules:
- **Date**: `YYYY-MM-DD` format
- **Description**: Any text (can contain commas if quoted)
- **Amount**: Negative for expenses, positive for income. Comma thousands separator (e.g., `-1,234.56`)
- **Balance**: Account balance after transaction (same format as Amount)

See `statements/example-transactions.csv` for a sample file.

## Usage

### 1. Create an Account

1. Navigate to **Accounts** page
2. Click **+ Add Account**
3. Fill in details:
   - Name (e.g., "FNB Cheque")
   - Institution (optional, e.g., "FNB")
   - Type (Bank, Credit Card, Savings, Investment, Loan)
   - Account Number (masked, e.g., "****1234")
4. Click **Create**

### 2. Import Transactions

1. On the **Accounts** page, find your account
2. Click **Choose File** under "Upload CSV Transactions"
3. Select your CSV file
4. Review the import summary showing:
   - Total rows imported
   - Duplicates skipped
   - Errors encountered

### 3. Categorize Transactions

1. Go to **Categories & Budgets** page
2. Create categories (e.g., "Groceries", "Transport", "Entertainment")
3. Navigate to **Transactions** page
4. Use the dropdown in each row to assign categories

### 4. Set Budgets

1. Go to **Categories & Budgets** page
2. Under "Set Monthly Budgets", enter limit amounts for each category
3. Click **Set** to save
4. Budget progress will appear on the **Dashboard**

### 5. View Analytics

- **Dashboard**: Overview with net worth, monthly income/expenses, budget alerts, and recent transactions
- **Analytics**: Month-by-month breakdown with pie charts and category details

## Features in Detail

### Idempotency & Duplicate Detection

Transactions are hashed using:
```
SHA-256(accountId + "|" + date + "|" + normalized_description + "|" + amount)
```

- Prevents re-importing the same transaction
- Normalized descriptions (lowercase, trimmed, collapsed whitespace)

### Transfer Detection

Automatically detects transfers between your accounts:
- Opposite amounts (e.g., -R1000 and +R1000)
- Different accounts
- Within 3 days of each other

Transfers are marked and excluded from spending/income analytics.

### Encryption

Sensitive data encrypted at rest using AES-256-GCM:
- Transaction descriptions
- Account numbers (even if masked)
- Uses encryption key from environment variable

### Net Worth Calculation

```
Net Worth = Sum of all account balances
```

For **Credit Cards** and **Loans**, positive balances are treated as debt and subtracted from net worth.

### Budget Alerts

- 0-80%: Normal (green)
- 80-100%: Warning (yellow)
- 100%+: Over budget (red) with alert on Dashboard

## API Endpoints

### Accounts
- `GET /api/accounts` - List all accounts
- `POST /api/accounts` - Create account
- `POST /api/accounts/:id/import-csv` - Import CSV transactions

### Transactions
- `GET /api/transactions` - List with filters (page, accountId, categoryId, search, dates)
- `POST /api/transactions/mark-duplicates` - Mark transactions as duplicates
- `PATCH /api/transactions/:id/category` - Update transaction category

### Categories
- `GET /api/categories` - List all categories
- `POST /api/categories` - Create category

### Budgets
- `GET /api/budgets?month=YYYY-MM` - Get budgets for month
- `POST /api/budgets` - Create or update budget

### Analytics
- `GET /api/analytics/summary?month=YYYY-MM` - Get summary (net worth, income, expenses, budget usage)

## Testing

**Backend tests:**
```bash
cd backend
npm test
```

Tests cover:
- CSV parsing with edge cases
- Transaction hashing and normalization
- Transfer pair detection
- Encryption/decryption

## Future Enhancements

- Multi-user support with authentication
- PDF statement parsing
- ML-based auto-categorization
- Recurring transaction detection
- Bank API integrations
- Mobile app
- Data export (CSV, JSON)
- Advanced analytics (trends, forecasting)

## Security Notes

- This is a **single-user v1** designed for local use
- Encryption key must be kept secure
- Database stores encrypted data
- Auth middleware is stubbed and auth-ready for future multi-user support

## Troubleshooting

### Backend won't start
- Ensure MongoDB is running
- Check `MONGODB_URI` in `.env`
- Verify `ENCRYPTION_KEY` is set

### Frontend can't connect to backend
- Check backend is running on port 3001
- Verify `VITE_API_URL` in frontend `.env`
- Check browser console for CORS errors

### CSV import fails
- Verify CSV format matches example
- Check for proper date format (YYYY-MM-DD)
- Ensure numbers use comma thousands separator
- Review error messages in import result modal

### Transactions not showing
- Check if filters are applied (includeDuplicates, includeTransfers)
- Verify transactions were imported successfully
- Check MongoDB has data: `db.transactions.find()`

## License

MIT

## Contributing

This is a personal project, but contributions are welcome! Please open an issue or PR on GitHub.
