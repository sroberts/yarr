// @ts-check
const { test, expect } = require('@playwright/test')

// #237: Triage starts from what's being read. From a feed it covers that
// feed, which the picker shows and can widen; from a folder, that folder;
// from All, everything.
async function setup(page, feedSelected) {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate((feedSelected) => {
    window.__queries = []
    var item = { id: 880101, feed_id: 7, title: 'Card', status: 'unread', link: 'https://example.com/c', content: '<p>body</p>', date: new Date().toISOString() }
    api.items.list = function (q) { window.__queries.push(Object.assign({}, q)); return Promise.resolve({ list: [item], has_more: false }) }
    api.items.update = function () { return Promise.resolve() }
    api.settings.update = function () { return Promise.resolve() }
    vm.folders = [{ id: 3, title: 'Blogs', is_expanded: true }]
    vm.feeds = [
      { id: 7, title: 'Daring Fireball', folder_id: 3, link: 'https://example.com', feed_link: 'https://example.com/feed' },
      { id: 8, title: 'Loose Feed', folder_id: null, link: 'https://example.org', feed_link: 'https://example.org/feed' },
    ]
    vm.feedSelected = feedSelected
  }, feedSelected)
  await page.evaluate(() => { window.__queries = []; vm.filterSelected = 'triage' })
  await expect.poll(() => page.evaluate(() => vm.cardItems.length)).toBe(1)
  return () => page.evaluate(() => window.__queries[window.__queries.length - 1])
}

const picker = (page) => page.getByRole('combobox', { name: 'Folder to triage' })

test('triage from a feed covers that feed, and the picker shows it', async ({ page }) => {
  const lastQuery = await setup(page, 'feed:7')
  const q = await lastQuery()
  expect(q.feed_id).toBe('7')
  expect(q.folder_id).toBeUndefined()
  await expect(picker(page)).toHaveValue('feed:7')
  await expect(picker(page).locator('option:checked')).toHaveText('Daring Fireball')

  // widening to the feed's folder, then to everything
  await picker(page).selectOption('3')
  await expect.poll(async () => (await lastQuery()).folder_id).toBe('3')
  expect((await lastQuery()).feed_id).toBeUndefined()
  await picker(page).selectOption('')
  await expect.poll(async () => JSON.stringify(await lastQuery())).toBe(JSON.stringify({ status: 'unread' }))
  // and back to the feed
  await picker(page).selectOption('feed:7')
  await expect.poll(async () => (await lastQuery()).feed_id).toBe('7')
})

test('triage from a feed outside any folder still covers just that feed', async ({ page }) => {
  const lastQuery = await setup(page, 'feed:8')
  expect((await lastQuery()).feed_id).toBe('8')
  await expect(picker(page)).toHaveValue('feed:8')
})

test('triage from a feed with no folders at all still shows the feed picker', async ({ page }) => {
  await setup(page, 'feed:8')
  await page.evaluate(() => { vm.folders = [] })
  await expect(picker(page)).toBeVisible()
  await expect(picker(page)).toHaveValue('feed:8')
})

test('triage from a folder covers the folder; from All, everything; no feed option', async ({ page }) => {
  let lastQuery = await setup(page, 'folder:3')
  expect((await lastQuery()).folder_id).toBe('3')
  await expect(picker(page)).toHaveValue('3')
  await expect(picker(page).locator('option')).toHaveText(['All folders', 'Blogs'])

  lastQuery = await setup(page, '')
  expect(await lastQuery()).toEqual({ status: 'unread' })
  await expect(picker(page)).toHaveValue('')
})

test('the empty state names the feed being triaged', async ({ page }) => {
  await setup(page, 'feed:7')
  await page.evaluate(() => { vm.cardItems = []; vm.cardIndex = 0; vm.cardLoading = false })
  await expect(page.locator('.card-done-title')).toHaveText('Nothing unread in Daring Fireball')
})
