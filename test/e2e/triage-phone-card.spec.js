// @ts-check
const { test, expect } = require('@playwright/test')

// #321: on a phone the triage card fills the room above its verbs (no void
// over it), and with Instapaper on the four verbs go in two tiers: Not now
// and Star side by side, the swipe directions under them.
test.use({ serviceWorkers: 'block', hasTouch: true })

async function triage(page, width, instapaper) {
  await page.setViewportSize({ width, height: width >= 375 ? 844 : 568 })
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate((instapaper) => {
    var list = [1, 2].map(function (n) {
      return { id: 910000 + n, feed_id: 1, title: 'Card ' + n, status: 'unread', link: 'https://example.com/' + n, content: '<p>One line.</p>', media_links: [], date: new Date().toISOString() }
    })
    api.items.list = function () { return Promise.resolve({ list: list, has_more: false }) }
    api.items.update = function () { return Promise.resolve() }
    api.settings.update = function () { return Promise.resolve() }
    if (instapaper) vm.instapaperTokenEnv = true
    vm.filterSelected = 'triage'
  }, instapaper)
  await expect.poll(() => page.evaluate(() => vm.cardItems.length)).toBe(2)
}
const box = (page, sel) => page.locator(sel).first().evaluate((el) => { var r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width } })

test('phone: a short card still fills the room above the action line', async ({ page }) => {
  await triage(page, 390, false)
  const area = await box(page, '#card-swipe-area')
  const card = await box(page, '#triage-card')
  const action = await box(page, '.card-action-row')
  expect(card.top - area.top).toBeLessThan(20)          // no void above it
  expect(action.top - card.bottom).toBeLessThan(24)     // and it reaches down to the action line
  const footer = await box(page, '.triage-card-footer')
  expect(card.bottom - footer.bottom).toBeLessThan(30)  // footer on the card's bottom edge
})

test('phone without Instapaper: the three verbs keep one row', async ({ page }) => {
  await triage(page, 390, false)
  const left = await box(page, '.card-view-legend > :first-child')
  const star = await box(page, '.card-star-btn')
  const right = await box(page, '.card-view-legend > :last-child')
  expect(Math.abs(left.top - star.top)).toBeLessThan(12)
  expect(Math.abs(right.top - star.top)).toBeLessThan(12)
})

for (const width of [390, 320]) {
  test(`phone ${width}px with Instapaper: Not now and Star share a row, the swipe directions sit under them`, async ({ page }) => {
    await triage(page, width, true)
    const skip = await box(page, '.card-skip-btn')
    const star = await box(page, '.card-star-btn')
    const left = await box(page, '.card-view-legend > :first-child')
    const right = await box(page, '.card-view-legend > :last-child')
    expect(Math.abs(skip.top - star.top)).toBeLessThan(2)
    expect(Math.abs(skip.width - star.width)).toBeLessThan(2)
    expect(left.top).toBeGreaterThan(star.bottom - 1)
    expect(Math.abs(left.top - right.top)).toBeLessThan(2)
    expect(right.right).toBeGreaterThan(left.right)
    // Star keeps its name on screen at 320px now there's room
    await expect(page.locator('.card-star-label').first()).toBeVisible()
    expect(await page.locator('.card-star-label').first().evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(10)
  })
}
