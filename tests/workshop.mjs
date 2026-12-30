import assert from 'node:assert/strict'

export async function exerciseSandbox(page) {
  const key = (k) => page.keyboard.press(k)
  const action = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible:not([inert] *)')
      .first()
      .click()
  const screen = (id) =>
    page.waitForSelector('body[data-screen="' + id + '"]', { state: 'attached' })
  const read = (id) => page.evaluate((k) => JSON.parse(localStorage.getItem('speng1.' + k)), id)
  const checkpoint = await read('save')
  await screen('home')
  assert.equal(
    await page
      .locator('[data-do=trial],[data-do=rift],[data-do=wildlands],[data-do=legion],[data-do=duel]')
      .count(),
    0,
  )
  await key('F2')
  await screen('play')
  assert.equal(await page.locator('#swap').count(), 0)
  assert.equal(await page.locator('#waveName').textContent(), 'Boomerang')
  await key('q')
  await screen('build')
  for (const id of ['fork', 'blast', 'pierce', 'recall']) await action('inspect-' + id)
  await key('Escape')
  await key('F2')
  await screen('workshop')
  for (let i = 0; i < 10; i++) {
    await key(String((i + 1) % 10))
    assert.equal(
      await page.locator('[data-do=preset-' + i + ']').getAttribute('aria-pressed'),
      'true',
    )
  }
  for (const size of [100, 500, 200]) {
    await action('population-' + size)
    assert.equal(
      await page.locator('[data-do=population-' + size + ']').getAttribute('aria-pressed'),
      'true',
    )
  }
  assert.equal(await page.locator('[data-do^=castas]').count(), 0)
  await action('mythics')
  await screen('mythics')
  for (const id of ['comet', 'light', 'gate']) await action('mythic-' + id)
  assert.equal(await page.locator('.mythic-choice[aria-pressed=true]').count(), 3)
  await key('Escape')
  await screen('workshop')
  await action('power-max')
  await action('threat-training')
  await action('mods')
  await action('modclear')
  await action('modcat-rare')
  await action('plus-fork')
  await action('modsave')
  await action('modall')
  await action('modload')
  await action('modapply')
  await action('apply')
  await screen('play')
  const sandbox = await read('sandbox')
  assert.equal(sandbox.hero, 'hero')
  assert.deepEqual(sandbox.mythics, ['comet', 'light', 'gate'])
  assert.equal(sandbox.spellbook.gear.weapon, 'astrolabe')
  assert.equal(sandbox.population, 200)
  assert.equal(sandbox.spellbook.mods.fork, 1)
  assert.equal(sandbox.spellbook.mods.recall, 0)
  assert.ok(!('runes' in sandbox))
  await key('2')
  assert.equal(await page.locator('#waveName').textContent(), 'Stormsplitter')
  await key('Enter')
  await page.waitForSelector('#nova.waiting')
  await action('pace')
  assert.equal(await page.locator('#paceLabel').textContent(), '0.35×')
  assert.equal(await page.locator('#pace .mw-utility .mw-tap').count(), 1)
  await key('c')
  await screen('photo')
  await action('step')
  const dl = page.waitForEvent('download', { timeout: 20000 })
  await action('capture')
  assert.match((await dl).suggestedFilename(), /^Spell-Flood-.+\.png$/)
  await key('Escape')
  await key('Escape')
  await action('graph-damage')
  await screen('report')
  await key('Escape')
  await action('menu')
  await action('sandbox')
  await action('continue-sandbox')
  await screen('pause')
  await action('back')
  await screen('play')
  assert.equal(await page.locator('#waveName').textContent(), 'Stormsplitter')
  assert.deepEqual(await read('save'), checkpoint)
  console.log(
    'Ten presets, rank editor, three Mythics, Nova, photo, report, resume and campaign isolation passed.',
  )
}
