import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expandFlock } from '../src/flock.js'
import { birds } from '../src/roster.js'

async function load(name) {
  const bytes = await readFile(new URL('../assets/' + name + '.glb', import.meta.url))
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  return new GLTFLoader().parseAsync(data, '')
}

function feathers(scene) {
  let mesh
  scene.traverse((o) => {
    if (o.isSkinnedMesh && o.material.name === 'Satin feathers') mesh = o
  })
  return mesh
}

test('flight birds have distinct shapes and preserve the animated foot contact', async () => {
  const cast = { macaw: await load('parrot'), conure: await load('conure') }
  expandFlock(cast)
  const a = new T.Vector3(),
    b = new T.Vector3()
  const silhouettes = new Set()
  for (const id of ['galah', 'lorikeet', 'eclectus', 'hyacinth']) {
    assert.ok(birds[id])
    const source = cast[id === 'hyacinth' ? 'macaw' : 'conure']
    const pair = [cast[id], source]
    const [bird, original] = pair.map((g) => feathers(g.scene))
    assert.notEqual(bird.skeleton, original.skeleton)
    assert.notEqual(bird.geometry, original.geometry)
    assert.notDeepEqual(bird.geometry.attributes.position.array, original.geometry.attributes.position.array)
    cast[id].scene.traverse((o) => {
      if (!o.isMesh) return
      for (const attr of Object.values(o.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    })
    const span = new T.Box3().setFromObject(cast[id].scene, true).getSize(a)
    silhouettes.add(
      span
        .toArray()
        .map((n) => n.toFixed(2))
        .join(','),
    )
    const { skinIndex } = bird.geometry.attributes
    const toes = []
    for (let i = 0; i < skinIndex.count; i++) {
      if (bird.skeleton.bones[skinIndex.getX(i)].name.startsWith('Foot')) toes.push(i)
    }
    assert.ok(toes.length)
    for (const name of ['Idle', 'Run', 'Fly', 'Duck']) {
      const mixers = pair.map(({ scene, animations }) => {
        const mixer = new T.AnimationMixer(scene)
        mixer.clipAction(animations.find((clip) => clip.name === name)).play()
        return mixer
      })
      for (const t of [0, 0.11, 0.26, 0.41]) {
        for (const m of mixers) {
          m.setTime(t)
          m.getRoot().updateMatrixWorld(true)
        }
        for (const i of toes) {
          bird.getVertexPosition(i, a)
          original.getVertexPosition(i, b)
          assert.ok(a.distanceToSquared(b) < 1e-10, id + ' ' + name + ' foot contact')
        }
      }
      for (const m of mixers) m.stopAllAction()
    }
  }
  assert.equal(silhouettes.size, 4)
})
