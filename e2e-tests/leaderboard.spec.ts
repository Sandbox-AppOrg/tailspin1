import { test, expect } from '@playwright/test';

test.describe('Game leaderboard', () => {
  test('is accessible from the main navigation', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Toggle menu' }).click();
    await page.getByRole('link', { name: 'Leaderboard' }).click();
    await expect(page.getByRole('heading', { name: 'Game Leaderboard' })).toBeVisible();
    await expect(page.getByText('Compare catalog games by their star ratings.', { exact: false })).toBeVisible();
  });

  test.describe('genre filters without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('filters ranked games and keeps a shareable URL', async ({ page }) => {
      await page.goto('/leaderboard');
      const filter = page.getByRole('navigation', { name: 'Filter by genre' });
      const genreLink = filter.getByRole('link').nth(1);
      const genre = await genreLink.textContent();
      await genreLink.click();
      await expect(page).toHaveURL(/\/leaderboard\/\d+\/?$/);
      await expect(filter.getByRole('link', { name: genre ?? '' })).toHaveAttribute('aria-current', 'page');
      const rows = page.getByRole('table').locator('tbody tr');
      const count = await rows.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        await expect(rows.nth(i).locator('td').nth(2)).toHaveText(genre ?? '');
      }
      await expect(rows.first().locator('td').first()).toHaveText('1');
      await page.reload();
      await expect(filter.getByRole('link', { name: genre ?? '' })).toHaveAttribute('aria-current', 'page');
      await filter.getByRole('link', { name: 'All genres' }).click();
      await expect(page).toHaveURL(/\/leaderboard\/?$/);
    });
  });
});
