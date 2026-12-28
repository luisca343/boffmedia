import { expect, test } from '@playwright/test';
import { waitForHydration } from '../../helpers/hydration';

test.use({ locale: 'es-ES' });

test('retries the requested world after generation fails', async ({ page }) => {
  await page.addInitScript(() => {
    const postMessage = Worker.prototype.postMessage;
    let failNext = true;
    Worker.prototype.postMessage = function (message, transfer) {
      if (failNext && message?.path?.[0] === 'world' && message.argumentList?.[0]?.value?.seed === '42') {
        failNext = false;
        throw new Error('Test world generation failure');
      }
      Reflect.apply(postMessage, this, [message, transfer ?? []]);
    };
  });

  await page.goto('/hytale/seeds');
  await expect(page).toHaveURL(/[#&]seed=12345(?:&|$)/, { timeout: 30_000 });
  await page.getByRole('textbox', { name: 'Semilla' }).fill('42');
  await page.getByRole('button', { name: 'Ver mundo' }).click();

  const alert = page.getByRole('alert').filter({ hasText: 'No se ha podido preparar el mundo' });
  await expect(alert).toBeVisible();
  await expect(page).toHaveURL(/[#&]seed=12345(?:&|$)/);
  await alert.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page).toHaveURL(/[#&]seed=42(?:&|$)/, { timeout: 30_000 });
  await expect(alert).toHaveCount(0);
});

test('recreates the map when initialization fails before the raster is attached', async ({ page }) => {
  await page.addInitScript(() => {
    const appendChild = Node.prototype.appendChild;
    let failNext = true;
    Node.prototype.appendChild = function (child) {
      if (failNext && child instanceof HTMLCanvasElement && child.classList.contains('leaflet-hytale-raster')) {
        failNext = false;
        throw new Error('Test map initialization failure');
      }
      return Reflect.apply(appendChild, this, [child]);
    };
  });

  await page.goto('/hytale/seeds');
  const alert = page.getByRole('alert').filter({ hasText: 'No se ha podido inicializar el mapa' });
  await expect(alert).toBeVisible({ timeout: 30_000 });
  await alert.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('canvas.leaflet-hytale-raster')).toBeVisible();
  await expect(alert).toHaveCount(0);
});

for (const width of [1280, 390]) {
  test(`opens Hytale from the tools hub at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/herramientas');
    const hubLink = page.locator('main a[href="/hytale"]').first();
    await waitForHydration(hubLink);
    await hubLink.click();
    await expect(page).toHaveURL(/\/hytale$/);

    const toolShell = page.locator('[data-footer-flush]');
    await toolShell.locator('a[href="/hytale/seeds"]').filter({ visible: true }).last().click();
    await expect(page).toHaveURL(/\/hytale\/seeds(?:#|$)/);
    if (width < 1024) {
      const menu = page.getByRole('button', { name: 'Abrir menú de herramientas' });
      await waitForHydration(menu);
      await menu.click();
    }
    // By title, not by role and name: when the drawer opens under the pointer the
    // rail counts as hovered, its label shows and the name becomes just «Hytale».
    const switcher = toolShell.getByTitle('Cambiar de juego — Hytale');
    await expect(switcher).toBeVisible();
    await waitForHydration(switcher);
    await switcher.click();
    await expect(toolShell.getByRole('link', { name: 'Minecraft', exact: true })).toBeVisible();
    await page.goBack();
    // The viewer writes its state to the address while it is mounted, so only
    // the URL left after it is gone counts.
    await expect(page.locator('canvas.leaflet-hytale-raster')).toHaveCount(0);
    await expect(page).toHaveURL(/\/hytale$/);
  });
}
