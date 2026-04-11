import { test, expect } from '@playwright/test';

// Exercises the "Categorize uncategorized" button on the Transactions page:
//   1. Button is rendered and accessible by aria-label.
//   2. Clicking it hits POST /api/categorization/categorize-all with rulesOnly=true
//      and limit=500.
//   3. The status text that summarizes the result becomes visible after the mutation resolves.
//   4. The transactions query is refetched after the button click (fresh GET /api/transactions).

test('transactions page: Categorize button sends rulesOnly=true and refetches the list', async ({
  page,
}) => {
  // Navigate directly to the Transactions route.
  await page.goto('/transactions');

  // Wait for the H2 page title to render — disambiguates from the H1 in the
  // layout chrome which also says "Transactions".
  await expect(page.getByRole('heading', { level: 2, name: 'Transactions' })).toBeVisible();

  // Intercept the POST so we can read the body the mutation sends.
  let categorizePostBody: Record<string, unknown> | null = null;
  const categorizeResponse = page.waitForResponse(async (res) => {
    if (!res.url().includes('/api/categorization/categorize-all')) return false;
    if (res.request().method() !== 'POST') return false;
    try {
      categorizePostBody = res.request().postDataJSON() as Record<string, unknown>;
    } catch {
      categorizePostBody = null;
    }
    return true;
  });

  // After the POST resolves, React Query should invalidate and refire GET /transactions.
  const refetchResponse = page.waitForResponse(
    (res) => /\/api\/transactions(\?|$)/.test(res.url()) && res.request().method() === 'GET'
  );

  // Click the button.
  const button = page.getByRole('button', { name: 'Categorize uncategorized transactions' });
  await expect(button).toBeVisible();
  await button.click();

  // Wait for the POST and the subsequent refetch.
  const postRes = await categorizeResponse;
  expect(postRes.ok(), 'categorize-all POST should be 2xx').toBeTruthy();

  expect(categorizePostBody, 'request body was parseable JSON').toBeTruthy();
  expect(categorizePostBody).toMatchObject({ rulesOnly: true, limit: 500 });

  // The status text (data-testid="categorize-result") becomes visible once the mutation settles.
  await expect(page.getByTestId('categorize-result')).toBeVisible();

  const statusText = (await page.getByTestId('categorize-result').textContent()) ?? '';
  expect(statusText.length, 'status text should be non-empty').toBeGreaterThan(0);
  console.log(`[categorize status] ${statusText.trim()}`);

  await refetchResponse;

  // Screenshot for human review.
  await page.screenshot({ path: 'test-results/transactions-categorize.png', fullPage: true });
});
