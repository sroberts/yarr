// @ts-check
const { test, expect } = require('@playwright/test')

// #177: field edges clear the 3:1 non-text floor, and the toast actions and
// Instapaper pill take tokens instead of raw colours.

function rgb(s) { return s.match(/[\d.]+/g).slice(0, 3).map(Number) }
function lum([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function contrast(a, b) {
  const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

for (const theme of ['light', 'dark']) {
  test(`${theme}: a text field's edge clears 3:1 on the base, the box and raised`, async ({ page }) => {
    await page.goto('/')
    await page.waitForFunction(() => window.vm)
    const c = await page.evaluate((theme) => {
      document.body.classList.remove('theme-light', 'theme-dark')
      document.body.classList.add('theme-' + theme)
      const input = document.createElement('input')
      input.className = 'form-control'
      document.body.appendChild(input)
      const probe = document.createElement('div')
      document.body.appendChild(probe)
      const bg = (v) => { probe.style.background = 'var(' + v + ')'; return getComputedStyle(probe).backgroundColor }
      const out = { edge: getComputedStyle(input).borderTopColor, base: bg('--surface-base'), box: bg('--surface-box'), raised: bg('--surface-raised') }
      input.remove(); probe.remove()
      return out
    }, theme)
    expect(contrast(c.edge, c.base)).toBeGreaterThanOrEqual(3)
    expect(contrast(c.edge, c.box)).toBeGreaterThanOrEqual(3)
    expect(contrast(c.edge, c.raised)).toBeGreaterThanOrEqual(3)
  })
}

test('toast actions share one accent-on-toast colour; the Instapaper pill takes its ink token', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  const c = await page.evaluate(() => {
    const make = (cls) => { const el = document.createElement('button'); el.className = cls; document.body.appendChild(el); return el }
    const els = ['card-undo-btn', 'app-toast-btn', 'sync-chip-btn', 'card-action-pill action-instapaper visible'].map(make)
    const out = els.map((el) => getComputedStyle(el).color)
    const probe = document.createElement('div'); probe.style.color = 'var(--accent-on-toast)'; document.body.appendChild(probe)
    out.push(getComputedStyle(probe).color)
    // an unresolved token would fall back to the inherited text colour, and
    // every button would match it trivially; so would a bare accent
    probe.style.color = 'var(--accent)'; out.push(getComputedStyle(probe).color)
    out.push(getComputedStyle(document.body).color)
    els.concat(probe).forEach((el) => el.remove())
    return out
  })
  const [undo, toast, sync, pill, token, accent, text] = c
  expect(token).not.toBe(text)
  expect(token).not.toBe(accent)
  expect(undo).toBe(token)
  expect(toast).toBe(token)
  expect(sync).toBe(token)
  expect(pill).toBe('rgb(17, 18, 20)')
})

test('disabled controls take one of two tokens: labelled .7, icon-only .4', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  const o = await page.evaluate(() => {
    const make = (tag, cls, wrap) => {
      const el = document.createElement(tag); el.className = cls; el.disabled = true; el.textContent = 'x'
      let host = el
      if (wrap) { host = document.createElement('div'); host.className = wrap; host.appendChild(el) }
      document.body.appendChild(host); const v = getComputedStyle(el).opacity; host.remove(); return v
    }
    return {
      btn: make('button', 'btn btn-default'),
      toolbar: make('button', 'toolbar-item'),
      menu: make('button', 'dropdown-item'),
      readerNav: make('button', 'reader-nav-btn'),
      segmented: make('button', '', 'segmented'),
      stepper: make('button', '', 'segmented segmented-stepper'),
      listen: make('button', 'card-listen-btn'),
    }
  })
  expect(o).toEqual({ btn: '0.7', toolbar: '0.7', menu: '0.7', readerNav: '0.7', segmented: '0.7', stepper: '0.4', listen: '0.4' })
})

test('phone: a disabled Previous drops its arrow but keeps its room', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.waitForFunction(() => window.vm)
  await page.evaluate(() => {
    var list = [1, 2].map(function (n) {
      return { id: 891000 + n, feed_id: 1, title: 'Nav ' + n, status: 'read', link: 'https://example.com/' + n, content: '<p>x</p>', media_links: [], date: new Date().toISOString() }
    })
    api.items.list = function () { return Promise.resolve({ list: list, has_more: false }) }
    api.items.get = function (id) { return Promise.resolve(list.find(function (i) { return i.id == id })) }
    api.items.update = function () { return Promise.resolve() }
    vm.feedSelected = ''
    return vm.$nextTick().then(function () { return vm.refreshItems(false) }).then(function () { vm.itemSelected = 891001 })
  })
  const prev = page.locator('.reader-nav-btn', { hasText: 'Previous' })
  const next = page.locator('.reader-nav-btn', { hasText: 'Next' })
  await expect(prev).toBeDisabled()
  await expect(next).toBeEnabled()
  const vis = (loc) => loc.locator('.icon').evaluate((el) => [getComputedStyle(el).visibility, el.getBoundingClientRect().width > 0])
  expect(await vis(prev)).toEqual(['hidden', true])
  expect(await vis(next)).toEqual(['visible', true])
})
