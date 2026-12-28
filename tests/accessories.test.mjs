import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { wearAccessory } from '../src/accessories.js'
import { items } from '../src/collection.js'
import { undyed } from '../src/plumage.js'
import { expandFlock } from '../src/flock.js'
import { birds } from '../src/roster.js'

async function load(id) {
  const file = id === 'macaw' ? 'parrot' : id
  const bytes = await readFile(new URL('../assets/' + file + '.glb', import.meta.url))
  return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '')
}

test('all four pieces fit the bind pose and switch without disposing the bird', async () => {
  const cast = {}
  for (const id of ['macaw', 'cockatiel', 'conure', 'lovebird']) cast[id] = await load(id)
  expandFlock(cast)
  for (const id of Object.keys(birds)) {
    const bird = cast[id].scene,
      head = bird.getObjectByName('Head')
    const original = [...head.children]
    bird.traverse((o) => {
      if (!o.isMesh) return
      for (const resource of [o.geometry, o.material])
        resource.addEventListener('dispose', () => assert.fail(id))
    })
    let pending = new Set()
    for (const item of ['round', 'aviator', 'bow', 'crown', '']) {
      wearAccessory(bird, id, item)
      assert.equal(pending.size, 0, id + ' ' + item)
      if (!item) break
      const group = bird.getObjectByName('Accessory')
      assert.equal(group.parent, head)
      assert.equal(head.children.length, original.length + 1)
      assert.ok(group.children.length <= 2)
      wearAccessory(bird, id, item)
      assert.equal(bird.getObjectByName('Accessory'), group)
      for (const mesh of group.children) {
        for (const attr of Object.values(mesh.geometry.attributes)) {
          assert.ok(attr.array.every(Number.isFinite))
        }
        for (const resource of [mesh.geometry, mesh.material]) {
          pending.add(resource)
          resource.addEventListener('dispose', () => assert.ok(pending.delete(resource)))
        }
      }
      bird.updateMatrixWorld(true)
      const eye = bird.getObjectByName('EyeR').getWorldPosition(new T.Vector3())
      const bounds = new T.Box3().setFromObject(group, true)
      if (item === 'round' || item === 'aviator') {
        assert.ok(bounds.containsPoint(eye))
        const lens = group.children.find((m) => m.material.transparent)
        assert.ok(lens && !lens.material.depthWrite)
        const glass = new T.Box3().setFromObject(lens, true)
        assert.ok(glass.min.z < -eye.z && glass.max.z > eye.z)
        assert.ok(Math.abs(glass.getCenter(new T.Vector3()).y - eye.y) < 0.01)
        assert.ok(bounds.min.x < 0, 'back clasp missing')
      } else {
        assert.ok(bounds.min.y > eye.y)
        assert.ok(bounds.max.y > eye.y + 0.5)
      }
    }
    assert.deepEqual(head.children, original)
  }
})

test('equipping during flight uses the same head transform as equipping at rest', async () => {
  const { scene: bird, animations } = await load('macaw')
  wearAccessory(bird, 'macaw', 'aviator')
  const atRest = bird.getObjectByName('Accessory').matrix.clone()
  wearAccessory(bird, 'macaw', '')
  const mixer = new T.AnimationMixer(bird)
  mixer.clipAction(animations.find((c) => c.name === 'Fly')).play()
  mixer.update(0.3)
  bird.position.set(17, 22, -55)
  bird.rotation.y = 2.5
  bird.updateMatrixWorld(true)
  wearAccessory(bird, 'macaw', 'aviator')
  const group = bird.getObjectByName('Accessory')
  assert.ok(atRest.equals(group.matrix))
  const first = group.getWorldPosition(new T.Vector3())
  mixer.update(0.2)
  const second = group.getWorldPosition(new T.Vector3())
  assert.ok(first.distanceTo(second) > 0.001)
  wearAccessory(bird, 'macaw', '')
})

test('every outfit fits all twelve skeletons and each piece can be changed independently', async () => {
  const cast = {}
  for (const id of ['macaw', 'cockatiel', 'conure', 'lovebird']) cast[id] = await load(id)
  expandFlock(cast)
  const slots = ['eyes', 'head', 'neck', 'body', 'plumage']
  const bySlot = slots.map((s) => items.filter((p) => p.slot === s))
  const ids = new Set(items.map((p) => p.id))
  assert.equal(ids.size, items.length)
  for (const list of bySlot) {
    assert.ok(list.length >= 12)
    assert.ok(list.some((p) => p.price === 0))
  }
  for (const [id, { scene: bird }] of Object.entries(cast)) {
    const mesh = bird.getObjectByProperty('isSkinnedMesh', true)
    const original = mesh.geometry,
      raw = original.attributes.color.array.slice()
    const equipped = () => {
      const active = new Map()
      bird.traverse((o) => {
        const slot = o.userData.dressSlot
        if (!slot) return
        assert.ok(!active.has(slot))
        active.set(slot, o)
        assert.equal(o.parent.name, ['eyes', 'head'].includes(slot) ? 'Head' : 'Chest')
        assert.equal(o.children.length, slot === 'eyes' ? 2 : 1)
        for (const m of o.children)
          for (const attr of Object.values(m.geometry.attributes)) {
            assert.ok(attr.array.every(Number.isFinite), id + ' ' + slot)
          }
      })
      return active
    }
    let tinted
    let outfit
    for (let i = 0; i < 12; i++) {
      outfit = Object.fromEntries(slots.map((slot, j) => [slot, bySlot[j][i].id]))
      wearAccessory(bird, id, outfit)
      assert.equal(equipped().size, 4)
      assert.notEqual(mesh.geometry, original)
      assert.equal(undyed(mesh.geometry), original)
      if (!tinted) tinted = mesh.geometry
      assert.equal(mesh.geometry, tinted, 'changing dye reuses one copy of the geometry')
    }
    const before = equipped()
    delete outfit.head
    wearAccessory(bird, id, outfit)
    const after = equipped()
    assert.equal(after.size, 3)
    for (const [slot, g] of after) assert.equal(g, before.get(slot))
    const { position, skinIndex, color } = tinted.attributes
    const dyedBones = new Set()
    for (let i = 0; i < position.count; i++) {
      const bone = mesh.skeleton.bones[skinIndex.getX(i)].name
      const p = i * color.itemSize
      if ([0, 1, 2].some((j) => raw[p + j] !== color.array[p + j])) {
        assert.ok(!/^(Eye|Foot|Smile)/.test(bone))
        if (bone === 'Head') assert.ok(position.getX(i) * 175 < 136, 'bill tip was dyed')
        dyedBones.add(bone)
      }
    }
    for (const bone of ['Head', 'Chest', 'WingL', 'WingR', 'Tail'])
      assert.ok(dyedBones.has(bone), id + ' ' + bone)
    let disposed = 0
    tinted.addEventListener('dispose', () => disposed++)
    wearAccessory(bird, id, {})
    assert.equal(disposed, 1)
    assert.equal(equipped().size, 0)
    assert.equal(mesh.geometry, original)
    assert.deepEqual(original.attributes.color.array, raw)
    const mantle = bird.getObjectByName('Sapphire mantle')
    if (mantle) assert.ok(mantle.visible)
  }
})
