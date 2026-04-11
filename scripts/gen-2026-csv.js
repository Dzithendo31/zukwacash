// One-shot generator for statements/example-transactions-2026.csv.
// Run from the repo root: `node scripts/gen-2026-csv.js`.
const fs = require('fs');
const path = require('path');

const opening = 40500.0;
const txs = [
  // JAN 2026
  ['2026-01-02', 'Salary - ACME Corp', 28500],
  ['2026-01-02', 'Rent Payment - Flat 12B', -9500],
  ['2026-01-03', 'Woolworths Groceries', -945.8],
  ['2026-01-03', 'Netflix Subscription', -179],
  ['2026-01-04', 'Engen Fuel', -720],
  ['2026-01-05', 'Spotify Premium', -69.99],
  ['2026-01-05', 'Uber Eats', -210.5],
  ['2026-01-06', 'Checkers Groceries', -1350.25],
  ['2026-01-07', 'Virgin Active Gym', -549],
  ['2026-01-08', 'Eskom Prepaid Electricity', -900],
  ['2026-01-08', 'City of Tshwane Water', -480.3],
  ['2026-01-09', 'Clicks Pharmacy', -265.4],
  ['2026-01-10', 'McDonalds', -110],
  ['2026-01-11', 'Takealot Online Shopping', -2150],
  ['2026-01-12', 'Pick n Pay Groceries', -780.45],
  ['2026-01-13', 'ATM Withdrawal - Standard Bank', -1500],
  ['2026-01-13', 'Bank Fee - Cash Withdrawal', -12.5],
  ['2026-01-14', 'Discovery Health Insurance', -2650],
  ['2026-01-15', 'Mugg and Bean Lunch', -165.8],
  ['2026-01-16', 'DStv Subscription', -999],
  ['2026-01-17', 'Showmax', -109],
  ['2026-01-18', 'Dis-Chem Pharmacy', -420.25],
  ['2026-01-19', 'Nandos', -195.5],
  ['2026-01-20', 'Shell Fuel', -790],
  ['2026-01-21', 'Car Insurance - Outsurance', -1950],
  ['2026-01-22', 'Vodacom Contract', -649],
  ['2026-01-23', 'Spur Restaurant', -450.75],
  ['2026-01-25', 'Freelance Project Payment', 9500],
  ['2026-01-26', 'Makro Bulk Shopping', -2350],
  ['2026-01-27', 'Ster-Kinekor Movies', -220],
  ['2026-01-28', 'Woolworths Groceries', -980.6],
  ['2026-01-29', 'Steers Burger', -95],
  ['2026-01-30', 'Interest Earned', 58.4],
  ['2026-01-31', 'Monthly Account Fee', -105],

  // FEB 2026
  ['2026-02-01', 'Rent Payment - Flat 12B', -9500],
  ['2026-02-02', 'Salary - ACME Corp', 28500],
  ['2026-02-02', 'Transfer to Savings', -5000],
  ['2026-02-03', 'Checkers Groceries', -1180.6],
  ['2026-02-03', 'Netflix Subscription', -179],
  ['2026-02-04', 'BP Fuel', -750],
  ['2026-02-05', 'Spotify Premium', -69.99],
  ['2026-02-05', 'Vida e Caffe', -89.5],
  ['2026-02-06', 'Pick n Pay Groceries', -620.8],
  ['2026-02-07', 'Uber Trip', -165],
  ['2026-02-08', 'Sportsmans Warehouse', -1450],
  ['2026-02-09', 'Eskom Prepaid Electricity', -850],
  ['2026-02-10', 'Clicks Pharmacy', -215.8],
  ['2026-02-11', 'Virgin Active Gym', -549],
  ['2026-02-12', 'Kauai Health Food', -145.9],
  ['2026-02-13', 'Valentines Dinner', -1290],
  ['2026-02-14', 'Flowers Gift', -550],
  ['2026-02-15', 'Takealot Online Shopping', -2850],
  ['2026-02-16', 'DStv Subscription', -999],
  ['2026-02-17', 'Showmax', -109],
  ['2026-02-18', 'Dis-Chem Pharmacy', -345.5],
  ['2026-02-19', 'KFC', -125],
  ['2026-02-20', 'Shell Fuel', -780],
  ['2026-02-21', 'Car Insurance - Outsurance', -1950],
  ['2026-02-22', 'Vodacom Contract', -649],
  ['2026-02-23', 'ATM Withdrawal - FNB', -2000],
  ['2026-02-23', 'Bank Fee - Cash Withdrawal', -15],
  ['2026-02-24', 'Woolworths Groceries', -915.25],
  ['2026-02-25', 'Discovery Health Insurance', -2650],
  ['2026-02-26', 'Tax Refund - SARS', 4500],
  ['2026-02-27', 'Game Store Electronics', -3799],
  ['2026-02-28', 'Monthly Account Fee', -105],

  // MAR 2026
  ['2026-03-01', 'Rent Payment - Flat 12B', -9500],
  ['2026-03-02', 'Salary - ACME Corp', 28500],
  ['2026-03-03', 'Checkers Groceries', -1085.4],
  ['2026-03-03', 'Netflix Subscription', -179],
  ['2026-03-04', 'Engen Fuel', -795],
  ['2026-03-05', 'Spotify Premium', -69.99],
  ['2026-03-05', 'Starbucks', -75],
  ['2026-03-06', 'Pick n Pay Groceries', -795.85],
  ['2026-03-07', 'Virgin Active Gym', -549],
  ['2026-03-08', 'Eskom Prepaid Electricity', -880],
  ['2026-03-08', 'City of Tshwane Water', -445.5],
  ['2026-03-09', 'Clicks Pharmacy', -195.3],
  ['2026-03-10', 'Ocean Basket Restaurant', -620],
  ['2026-03-11', 'Cash Deposit', 2000],
  ['2026-03-12', 'Takealot Online Shopping', -1450],
  ['2026-03-13', 'DStv Subscription', -999],
  ['2026-03-14', 'Showmax', -109],
  ['2026-03-15', 'Dis-Chem Pharmacy', -295.4],
  ['2026-03-16', 'Debonairs Pizza', -210],
  ['2026-03-17', 'Shell Fuel', -770],
  ['2026-03-18', 'Car Insurance - Outsurance', -1950],
  ['2026-03-19', 'Vodacom Contract', -649],
  ['2026-03-20', 'Freelance Project Payment', 13500],
  ['2026-03-21', 'Makro Bulk Shopping', -2095],
  ['2026-03-22', 'Woolworths Groceries', -1145.6],
  ['2026-03-23', 'Mugg and Bean Lunch', -185],
  ['2026-03-24', 'Transfer to Savings', -5000],
  ['2026-03-25', 'Discovery Health Insurance', -2650],
  ['2026-03-26', 'Uber Trip', -140],
  ['2026-03-27', 'Ster-Kinekor Movies', -250],
  ['2026-03-28', 'Interest Earned', 62.8],
  ['2026-03-29', 'Bookstore - Exclusive Books', -425.5],
  ['2026-03-30', 'Woolworths Groceries', -755.25],
  ['2026-03-31', 'Monthly Account Fee', -105],

  // APR 1-11, 2026 (up to today 2026-04-11)
  ['2026-04-01', 'Rent Payment - Flat 12B', -9500],
  ['2026-04-02', 'Salary - ACME Corp', 28500],
  ['2026-04-03', 'Checkers Groceries', -1205.3],
  ['2026-04-03', 'Netflix Subscription', -179],
  ['2026-04-04', 'Engen Fuel', -810],
  ['2026-04-05', 'Spotify Premium', -69.99],
  ['2026-04-05', 'Uber Eats', -245.8],
  ['2026-04-06', 'Pick n Pay Groceries', -680.45],
  ['2026-04-07', 'Virgin Active Gym', -549],
  ['2026-04-08', 'Eskom Prepaid Electricity', -920],
  ['2026-04-09', 'Clicks Pharmacy', -285.4],
  ['2026-04-10', 'Wimpy Breakfast', -145],
  ['2026-04-10', 'Nandos Dinner', -265.5],
  ['2026-04-11', 'Woolworths Groceries', -895.2],
];

const round2 = (n) => Math.round(n * 100) / 100;

let bal = opening;
const lines = ['Date,Description,Amount,Balance'];
for (const [date, desc, amt] of txs) {
  bal = round2(bal + amt);
  lines.push([date, desc, amt.toFixed(2), bal.toFixed(2)].join(','));
}

const outPath = path.join(__dirname, '..', 'statements', 'example-transactions-2026.csv');
fs.writeFileSync(outPath, lines.join('\n') + '\n');

// Print stats
const byMonth = {};
for (const [date, , amt] of txs) {
  const m = date.slice(0, 7);
  if (!byMonth[m]) byMonth[m] = { count: 0, income: 0, expenses: 0 };
  byMonth[m].count++;
  if (amt > 0) byMonth[m].income += amt;
  else byMonth[m].expenses += -amt;
}
console.log('Opening balance:', opening.toFixed(2));
console.log('Closing balance:', bal.toFixed(2));
console.log('Total transactions:', txs.length);
console.log('By month:');
for (const [m, s] of Object.entries(byMonth)) {
  const net = s.income - s.expenses;
  console.log(
    `  ${m}: ${s.count} txs  income=${s.income.toFixed(2)}  expenses=${s.expenses.toFixed(2)}  net=${net.toFixed(2)}`
  );
}
console.log('\nWrote:', outPath);
