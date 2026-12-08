// @ts-check
const { test, expect } = require('@playwright/test')

// Media descriptions come back from /api/items/:id as sanitized HTML, so a
// plain-text "I've" arrives as "I&#39;ve" (seen on 140bites.com). The reader's
// figure caption and alt text must show the decoded text, never the entity
// or any markup.
test('reader: image caption and alt decode entities and drop tags', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate(() => {
    var item = {
      id: 890001, feed_id: 1, title: 'Turkey', status: 'unread', link: 'https://example.com/t',
      content: '<p>Body</p>', date: new Date().toISOString(),
      media_links: [{
        url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', type: 'image',
        description: 'I&#39;ve made this &amp; <a href="https://example.com">liked it</a> <img src="x" onerror="window.__pwned=1">',
      }],
    }
    api.items.list = function () { return Promise.resolve({ list: [item], has_more: false }) }
    api.items.get = function () { return Promise.resolve(item) }
    api.items.update = function () { return Promise.resolve() }
    api.settings.update = function () { return Promise.resolve() }
    vm.feeds = [{ id: 1, title: 'Feed', folder_id: null, link: 'https://example.com', feed_link: 'https://example.com/feed' }]
    vm.feedSelected = ''
    vm.itemSelected = 890001
  })

  const caption = page.locator('.content-wrapper figcaption')
  await expect(caption).toHaveText("I've made this & liked it")
  await expect(page.locator('.content-wrapper figure img')).toHaveAttribute('alt', "I've made this & liked it")
  await expect(caption.locator('a, img')).toHaveCount(0)
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined()
})
