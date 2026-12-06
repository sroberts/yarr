// @ts-check
const { test, expect } = require('@playwright/test')

// #211: at tablet and phone widths h/l never leave the column marker on a
// hidden column; moving onto one shows it, like the back buttons do.
async function setup(page, width) {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate(() => {
    var list = [1, 2, 3].map(function (n) {
      return { id: 870000 + n, feed_id: 1, title: 'Col ' + n, status: 'read', link: 'https://example.com/' + n, content: '<p>body</p>', media_links: [], date: new Date().toISOString() }
    })
    api.items.list = function () { return Promise.resolve({ list: list, has_more: false }) }
    api.items.get = function (id) { return Promise.resolve(list.find(function (i) { return i.id == id })) }
    api.items.update = function () { return Promise.resolve() }
    api.settings.update = function () { return Promise.resolve() }
    vm.feedSelected = ''
    return vm.$nextTick().then(function () { return vm.refreshItems(false) })
  })
  await expect.poll(() => page.evaluate(() => vm.items.length)).toBe(3)
  await page.mouse.move(0, 0)
  await page.evaluate(() => { document.activeElement && document.activeElement.blur() })
}

const IDS = { feeds: '#col-feed-list', items: '#col-item-list', article: '#col-item' }
// the current key column, and whether the layout shows it
const state = (page) => page.evaluate((ids) => {
  var el = document.querySelector(ids[vm.keyColumn])
  return { column: vm.keyColumn, visible: !!el && el.getClientRects().length > 0 }
}, IDS)

test('tablet: h from an open article shows the list and marks it', async ({ page }) => {
  await setup(page, 860)
  await page.evaluate(() => { vm.itemSelected = 870002; vm.keyColumn = 'article'; vm.keyColumnShown = true })
  await expect(page.locator(IDS.items)).toBeHidden()

  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'items', visible: true })
  expect(await page.evaluate(() => vm.itemSelected)).toBeNull()

  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'feeds', visible: true })
})

test('phone: h walks back article → list → feeds, l walks forward again', async ({ page }) => {
  await setup(page, 390)
  await page.evaluate(() => { vm.itemSelected = 870002; vm.keyColumn = 'article'; vm.keyColumnShown = true })

  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'items', visible: true })
  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'feeds', visible: true })
  expect(await page.evaluate(() => vm.feedSelected)).toBeNull()

  await page.keyboard.press('l')
  await expect.poll(() => state(page)).toEqual({ column: 'items', visible: true })
  expect(await page.evaluate(() => vm.feedSelected)).toBe('')
  await page.keyboard.press('l')
  await expect.poll(() => state(page)).toEqual({ column: 'article', visible: true })
})

test('desk: h/l only move the marker; nothing opens or closes', async ({ page }) => {
  await setup(page, 1400)
  await page.evaluate(() => { vm.itemSelected = 870002; vm.keyColumn = 'article'; vm.keyColumnShown = true })
  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'items', visible: true })
  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'feeds', visible: true })
  expect(await page.evaluate(() => [vm.itemSelected, vm.feedSelected])).toEqual([870002, ''])
})

test('tablet: j opens an article from the list, h comes back with the feed kept', async ({ page }) => {
  await setup(page, 860)
  await page.evaluate(() => { vm.feedSelected = 'feed:1'; vm.keyColumn = 'items'; vm.keyColumnShown = true })
  await expect.poll(() => page.evaluate(() => vm.items.length)).toBe(3)
  await page.keyboard.press('j')
  await expect.poll(() => page.evaluate(() => vm.itemSelected)).toBe(870001)
  await expect(page.locator(IDS.items)).toBeHidden()

  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'items', visible: true })
  expect(await page.evaluate(() => [vm.itemSelected, vm.feedSelected])).toEqual([null, 'feed:1'])
})

test('phone: h to the feed list then l returns to the feed left', async ({ page }) => {
  await setup(page, 390)
  await page.evaluate(() => { vm.feedSelected = 'feed:1'; vm.keyColumn = 'items'; vm.keyColumnShown = true })
  await page.keyboard.press('h')
  await expect.poll(() => state(page)).toEqual({ column: 'feeds', visible: true })
  await page.keyboard.press('l')
  await expect.poll(() => state(page)).toEqual({ column: 'items', visible: true })
  expect(await page.evaluate(() => vm.feedSelected)).toBe('feed:1')
})

test('phone: j on the feed list opens a feed; the next j opens an article, not another feed', async ({ page }) => {
  await setup(page, 390)
  await page.evaluate(() => { vm.feedSelected = null; vm.keyColumn = 'feeds'; vm.keyColumnShown = true })
  await page.keyboard.press('j')
  await expect.poll(() => page.evaluate(() => vm.feedSelected)).not.toBeNull()
  await expect.poll(() => page.evaluate(() => vm.items.length)).toBe(3)
  var feed = await page.evaluate(() => vm.feedSelected)
  await page.keyboard.press('j')
  await expect.poll(() => page.evaluate(() => vm.itemSelected)).toBe(870001)
  expect(await page.evaluate(() => vm.feedSelected)).toBe(feed)
})
