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
  test(`${theme}: a text field's edge clears 3:1 on the base and the box`, async ({ page }) => {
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
      const out = { edge: getComputedStyle(input).borderTopColor, base: bg('--surface-base'), box: bg('--surface-box') }
      input.remove(); probe.remove()
      return out
    }, theme)
    expect(contrast(c.edge, c.base)).toBeGreaterThanOrEqual(3)
    expect(contrast(c.edge, c.box)).toBeGreaterThanOrEqual(3)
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
    els.concat(probe).forEach((el) => el.remove())
    return out
  })
  const [undo, toast, sync, pill, token] = c
  expect(undo).toBe(token)
  expect(toast).toBe(token)
  expect(sync).toBe(token)
  expect(pill).toBe('rgb(17, 18, 20)')
})
