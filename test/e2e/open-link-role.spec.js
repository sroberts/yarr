// @ts-check
const { test, expect } = require('@playwright/test')

// An article with no link: Open Link is an <a> without href, which has no
// role, so its aria-label and aria-disabled were ignored (axe
// aria-prohibited-attr). It takes role=link only while it has no href.
async function open(page, link) {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate((link) => {
    var item = { id: 890001, feed_id: 1, title: 'No link', status: 'read', link: link, content: '<p>x</p>', media_links: [], date: new Date().toISOString() }
    api.items.list = function () { return Promise.resolve({ list: [item], has_more: false }) }
    api.items.get = function () { return Promise.resolve(item) }
    api.items.update = function () { return Promise.resolve() }
    vm.feedSelected = ''
    return vm.$nextTick().then(function () { return vm.refreshItems(false) }).then(function () { vm.itemSelected = 890001 })
  }, link)
}
const openLink = (page) => page.locator('#col-item .toolbar a.toolbar-item[title="Open Link (o)"]')

test('Open Link with no link is a disabled link to assistive tech', async ({ page }) => {
  await open(page, '')
  await expect(openLink(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(openLink(page)).toHaveAttribute('role', 'link')
  await expect(page.getByRole('link', { name: 'Open original link in a new tab' })).toBeDisabled()
})

test('phone: the overflow menu\'s Open link with no link is a disabled link too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '')
  await page.getByTestId('reader-more').locator('button').first().click()
  const item = page.locator('.reader-more a.dropdown-item', { hasText: 'Open link' })
  await expect(item).toHaveAttribute('aria-disabled', 'true')
  await expect(item).toHaveAttribute('role', 'link')
})

test('Open Link with a link keeps its native role', async ({ page }) => {
  await open(page, 'https://example.com/a')
  await expect(openLink(page)).toHaveAttribute('href', 'https://example.com/a')
  expect(await openLink(page).getAttribute('role')).toBeNull()
})
