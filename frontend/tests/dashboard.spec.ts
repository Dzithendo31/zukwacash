import { test, expect, Page } from '@playwright/test';

// Verifies the three dashboard fixes, against whatever data is currently in the DB:
//   1. Month picker defaults to the current month (YYYY-MM).
//   2. Net worth is all-time, stable across month changes (ARCH-001).
//   3. Switching the picker to a month that has data populates Income/Expenses.

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function parseZar(text: string): number {
  // "R 39 074,38" / "R39,074.38" / "-R123" → number
  const cleaned = text.replace(/[^\d,.\-]/g, '').replace(/\s/g, '');
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalised = cleaned;
  if (lastDot >= 0 && lastComma >= 0) {
    if (lastComma > lastDot) {
      normalised = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalised = cleaned.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    normalised = cleaned.replace(',', '.');
  }
  const n = parseFloat(normalised);
  if (Number.isNaN(n)) throw new Error(`Could not parse currency: "${text}" → "${normalised}"`);
  return n;
}

const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

async function readStatCardValue(page: Page, label: string): Promise<number> {
  const card = page
    .getByText(label, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"p-5")][1]');
  await expect(card.locator('p.text-2xl')).toBeVisible();
  const text = await card.locator('p.text-2xl').first().textContent();
  expect(text, `${label} card text`).toBeTruthy();
  return parseZar(text!);
}

async function readHeroNetWorth(page: Page): Promise<number> {
  const text = await page
    .locator('section')
    .first()
    .locator('span.text-4xl, span.sm\\:text-5xl')
    .first()
    .textContent();
  expect(text, 'hero net worth text').toBeTruthy();
  return parseZar(text!);
}

async function fetchApiSummary(month: string) {
  const res = await fetch(`http://localhost:3001/api/analytics/summary?month=${month}`);
  if (!res.ok) throw new Error(`API ${month} returned ${res.status}`);
  return (await res.json()) as {
    month: string;
    netWorth: number;
    totalIncome: number;
    totalExpenses: number;
  };
}

test('dashboard: default month = current month, net worth stable, income/expense populate per month', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('Total net worth')).toBeVisible();

  // --- 1. Month picker defaults to current month ---
  const monthInput = page.getByLabel('Select month');
  await expect(monthInput).toBeVisible();
  await expect(monthInput).toHaveValue(currentMonth());

  const heroAtDefault = await readHeroNetWorth(page);
  console.log(`[default=${currentMonth()}] hero netWorth=${heroAtDefault}`);

  // --- 2. Ground truth via direct API calls ---
  const months = ['2025-01', '2025-02', '2025-03'] as const;
  const apiData: Record<string, Awaited<ReturnType<typeof fetchApiSummary>>> = {};
  for (const m of months) {
    apiData[m] = await fetchApiSummary(m);
    console.log(
      `[api ${m}] netWorth=${apiData[m].netWorth} income=${apiData[m].totalIncome} expenses=${apiData[m].totalExpenses}`
    );
  }

  // Every month must expose the same all-time net worth.
  const allNetWorths = Object.values(apiData).map((d) => d.netWorth);
  const uniqueNetWorths = new Set(allNetWorths);
  expect(uniqueNetWorths.size, `API net worth should be identical across months, got: ${[...uniqueNetWorths].join(', ')}`).toBe(1);

  // --- 3. For each month with expected income/expense > 0, scrub the picker and read the rendered stat cards ---
  for (const m of months) {
    const api = apiData[m];

    // Switch the picker. fill() dispatches input + change events, which React Query picks up via the onChange handler.
    await monthInput.fill(m);

    // Wait for the subtitle label to confirm React has committed the new month to state.
    await expect(page.getByText(`Income & expenses shown for ${monthLabel(m)}`)).toBeVisible();

    // Poll the rendered DOM until it matches the API (React Query refetch may take a tick).
    await expect
      .poll(async () => readStatCardValue(page, 'Income this month'), {
        message: `income for ${m} never reached API value ${api.totalIncome}`,
        timeout: 10_000,
        intervals: [200, 300, 500, 1000],
      })
      .toBeCloseTo(api.totalIncome, 2);

    await expect
      .poll(async () => readStatCardValue(page, 'Expenses this month'), {
        message: `expenses for ${m} never reached API value ${api.totalExpenses}`,
        timeout: 10_000,
        intervals: [200, 300, 500, 1000],
      })
      .toBeCloseTo(api.totalExpenses, 2);

    // Net worth should still equal the all-time value.
    const heroNow = await readHeroNetWorth(page);
    expect(heroNow).toBeCloseTo(api.netWorth, 2);

    // Independent assertion: these months should have non-zero activity. If they don't, the
    // test has surfaced that the backend filter is silently dropping the txs.
    expect(api.totalIncome, `API totalIncome for ${m}`).toBeGreaterThan(0);
    expect(api.totalExpenses, `API totalExpenses for ${m}`).toBeGreaterThan(0);

    const domIncome = await readStatCardValue(page, 'Income this month');
    const domExpenses = await readStatCardValue(page, 'Expenses this month');
    console.log(`[dom ${m}] netWorth=${heroNow} income=${domIncome} expenses=${domExpenses}`);

    await page.screenshot({
      path: `test-results/dashboard-${m}.png`,
      fullPage: true,
    });
  }

  // --- 4. Scrub back to current month and verify DOM matches the API for
  //       whatever the current month's numbers are (may be 0 if no data in
  //       that month, non-zero if the test fixtures include current-month
  //       rows — the test must not hard-code either case).
  const apiCurrent = await fetchApiSummary(currentMonth());
  await monthInput.fill(currentMonth());
  await expect(
    page.getByText(`Income & expenses shown for ${monthLabel(currentMonth())}`)
  ).toBeVisible();

  await expect
    .poll(async () => readStatCardValue(page, 'Income this month'), { timeout: 10_000 })
    .toBeCloseTo(apiCurrent.totalIncome, 2);

  await expect
    .poll(async () => readStatCardValue(page, 'Expenses this month'), { timeout: 10_000 })
    .toBeCloseTo(apiCurrent.totalExpenses, 2);

  const heroEnd = await readHeroNetWorth(page);
  expect(heroEnd).toBeCloseTo(heroAtDefault, 2);
  console.log(
    `[end=${currentMonth()}] income=${apiCurrent.totalIncome} expenses=${apiCurrent.totalExpenses} netWorth=${heroEnd}`
  );
});
