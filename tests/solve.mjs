import { strict as assert } from 'node:assert'
// Solve each minigame using only what appears on the screen and real keyboard and mouse input.
export async function solve(kind, { page, step, key, control, click }) {
  const board = control('board'),
    pick = (i) => key(String(i + 1))
  const active = () => page.evaluate(() => document.body.dataset.mode === 'quest')
  const tile = (selector) => board.locator(selector)
  const index = async (selector) =>
    board.evaluate((root, s) => [...root.children].indexOf(root.querySelector(s)), selector)
  const status = async () => control('response').innerText()
  console.log('Playing', kind)
  if (kind === 'track' || kind === 'lights') {
    if (kind === 'track') {
      await key('2')
      const state = await control('progress').innerText()
      await key('Escape')
      await click('talk')
      assert.equal(await control('progress').innerText(), state)
    }
    for (let i = 0; i < 30 && (await active()); i++) {
      await key('h')
      const cell = await index('.target')
      assert.ok(cell >= 0)
      await pick(cell)
    }
  } else if (kind === 'recipe') {
    await tile('[aria-label*="小鱼"]').click()
    assert.match(await status(), /食谱/)
    for (const name of ['鸡蛋', '牛奶', '奶油', '草莓']) await tile('[aria-label*="' + name + '"]').click()
  } else if (kind === 'catch') {
    await pick(((await index('.lit')) + 1) % 6)
    assert.match(await status(), /换位置/)
    await step(26)
    for (let i = 0; i < 3; i++) await pick(await index('.lit'))
  } else if (kind === 'pairs') {
    const seen = {}
    for (let i = 0; i < 6; i++) {
      await pick(i)
      if (!(await active())) {
        assert.equal(i, 5, 'All three pairs require six cards')
        return
      }
      const label = await tile('button').nth(i).getAttribute('aria-label')
      const val = label.split(' · ').at(-1)
      assert.notEqual(val, '翻开')
      ;(seen[val] ??= []).push(i)
      if (i % 2 === 1) {
        await step(15)
        if (!(await active())) return
      }
    }
    assert.equal(Object.values(seen).length, 3)
    for (const [a, b] of Object.values(seen)) {
      if ((await tile('button').nth(a).getAttribute('class')).includes('paired')) continue
      await pick(a)
      await pick(b)
      if (!(await active())) break
    }
  } else if (kind === 'echo') {
    await click('suggest')
    const seq = []
    let prior = -1
    while (await tile('button').first().isDisabled()) {
      await step(1)
      const n = await index('.lit')
      if (n >= 0 && n !== prior) seq.push(n)
      prior = n
    }
    assert.ok(seq.length >= 3)
    await pick((seq[0] + 1) % 3)
    assert.match(await status(), /发光/)
    for (const n of seq) await pick(n)
  } else if (kind === 'aim') {
    await key('Space')
    assert.match(await status(), /再来/)
    for (let n = 0; n < 100 && (await active()); n++) {
      await step(2)
      if (
        await control('gauge').evaluate((el) => {
          const bar = el.querySelector('i').getBoundingClientRect()
          const pin = el.querySelector('strong').getBoundingClientRect()
          return pin.left > bar.left && pin.right < bar.right
        })
      )
        await key('Space')
    }
  }
  assert.ok(!(await active()), kind + ' failed to finish')
}
