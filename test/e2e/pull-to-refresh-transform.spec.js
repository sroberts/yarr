// @ts-check
const { test, expect } = require('@playwright/test')

// #127: pulling the feed list slides the spinner on transform; nothing
// changes size, so the list never moves or reflows under the finger.
test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

function touch(page, type, y) {
  return page.evaluate(([type, y]) => {
    var el = document.getElementById('feed-list-scroll')
    var t = new Touch({ identifier: 1, target: el, clientX: 100, clientY: y })
    el.dispatchEvent(new TouchEvent(type, {
      touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true,
    }))
  }, [type, y])
}

const geometry = (page) => page.evaluate(() => {
  var ind = document.querySelector('.pull-to-refresh')
  return {
    height: ind.getBoundingClientRect().height,
    listTop: document.getElementById('feed-list-scroll').getBoundingClientRect().top,
    transform: ind.style.transform,
  }
})

test('pull slides the spinner without resizing anything, release refreshes', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate(() => {
    window.__refreshed = 0
    api.feeds.refresh = function () { window.__refreshed++; return Promise.resolve() }
  })
  const before = await geometry(page)
  expect(before.height).toBe(0)

  await touch(page, 'touchstart', 200)
  await touch(page, 'touchmove', 230)
  const half = await geometry(page)
  expect(half.height).toBe(0)
  expect(half.listTop).toBe(before.listTop)
  expect(half.transform).toMatch(/^translateY\(/)
  await expect(page.locator('.pull-to-refresh.ready')).toHaveCount(0)

  await touch(page, 'touchmove', 280)
  await expect(page.locator('.pull-to-refresh.ready')).toHaveCount(1)
  expect((await geometry(page)).listTop).toBe(before.listTop)

  await touch(page, 'touchend', 280)
  await expect.poll(() => page.evaluate(() => window.__refreshed)).toBe(1)
  expect((await geometry(page)).transform).toBe('')
  await expect(page.locator('.pull-to-refresh.ready')).toHaveCount(0)
})

test('a short pull springs back without refreshing', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate(() => {
    window.__refreshed = 0
    api.feeds.refresh = function () { window.__refreshed++; return Promise.resolve() }
  })
  await touch(page, 'touchstart', 200)
  await touch(page, 'touchmove', 220)
  await touch(page, 'touchend', 220)
  expect((await geometry(page)).transform).toBe('')
  expect(await page.evaluate(() => window.__refreshed)).toBe(0)
})
