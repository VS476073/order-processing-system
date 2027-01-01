// Opens the live shop like a person with an iPhone: loads it, signs in and looks at the back office door.
// Run it from GitHub: Actions > Live check > Run workflow.
import { devices, webkit } from 'playwright';

const SHOP = 'https://deskmate-store.vercel.app';
const OLD_ADDRESS = 'https://order-processing-system-gilt.vercel.app';

const browser = await webkit.launch();
const context = await browser.newContext(devices['iPhone 13']);
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
// A sleeping server needs a while for its first answer.
page.setDefaultTimeout(60_000);

let failed = false;
async function check(name, run) {
  const start = Date.now();
  try {
    await run();
    console.log(`::notice::OK: ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failed = true;
    console.log(`::error::FAIL: ${name}: ${error.message.split('\n')[0]}`);
  }
}
const expect = (ok, problem) => {
  if (!ok) throw new Error(problem);
};

await check('the old address leads to the shop', async () => {
  await page.goto(`${OLD_ADDRESS}/#/shop`);
  await page.locator('.product').first().waitFor();
  expect(page.url().startsWith(SHOP), page.url());
});
await check('a page still open on the old address gets its data', async () => {
  for (const path of ['/api/auth/me', '/api/products']) {
    const answer = await context.request.get(OLD_ADDRESS + path, { headers: { 'X-Area': 'staff' }, maxRedirects: 0 });
    expect(answer.ok(), `${path} answered ${answer.status()}`);
  }
});
await check('live prices and stock arrive', async () => {
  const answer = page.waitForResponse((response) => response.url().endsWith('/api/products'));
  await page.reload();
  expect((await answer).ok(), 'no products');
});
await check('a guest can sign in and stays signed in', async () => {
  await page.goto(`${SHOP}/#/account`);
  await page.getByText('Continue as guest').click();
  await page.getByText('Hello, Guest').waitFor();
  await page.reload();
  await page.getByText('Hello, Guest').waitFor();
});
await check('a wrong password is refused with a clear message', async () => {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.locator('[name=email]').fill('nobody@example.com');
  await page.locator('[name=password]').fill('not-a-password');
  await page.locator('form button.large').click();
  await page.getByText('The email or password is not correct.').waitFor();
});
await check('the back office shows only its sign-in form', async () => {
  await page.goto(`${SHOP}/#/admin/orders`);
  await page.locator('.office-gate').waitFor();
  expect(await page.locator('.office-bar nav').count() === 0, 'the menu is visible');
  for (const path of ['/api/admin/orders', '/api/admin/sales']) {
    const answer = await context.request.get(SHOP + path, { headers: { 'X-Area': 'staff' } });
    expect(answer.status() === 401, `${path} answered ${answer.status()}`);
  }
});
await check('a back office sign-in gets an answer', async () => {
  await page.locator('[name=email]').fill('nobody@example.com');
  await page.locator('[name=password]').fill('not-a-password');
  await page.locator('.office-gate button').click();
  await page.locator('.form-error').waitFor();
  console.log(`::notice::It says: ${await page.locator('.form-error').innerText()}`);
});
await check('no errors in the page', async () => expect(pageErrors.length === 0, pageErrors.join(' | ')));

await browser.close();
process.exit(failed ? 1 : 0);
