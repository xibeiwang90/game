// Render seven transparent menu portraits using only the game's original models.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('..', import.meta.url))
const ids = ['seed', 'cheese', 'pancake', 'macaw', 'cockatiel', 'lovebird', 'conure']
const js = `
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { makeMount } from './src/mounts.js'
import seed from './assets/seed.glb'
import macaw from './assets/parrot.glb'
import cockatiel from './assets/cockatiel.glb'
import lovebird from './assets/lovebird.glb'
import conure from './assets/conure.glb'

const gltf={seed,macaw,cockatiel,lovebird,conure}
const render=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
const side=156
render.setSize(side*4,side*4)
render.setClearColor(0x000000,0)
render.outputColorSpace=T.SRGBColorSpace
const canvas=document.createElement('canvas')
canvas.width=canvas.height=side
const ctx=canvas.getContext('2d')
ctx.imageSmoothingQuality='high'
const scene=new T.Scene()
scene.add(new T.HemisphereLight(0xfffaff,0xffccaf,1.59))
function light(c,p,x,y,z) {
 const s=new T.DirectionalLight(c,p);s.position.set(x,y,z);scene.add(s)
}
light(0xffeddd,2.46,3,6,4)
light(0xc2e7ff,.87,-5,2,5)
light(0xffe798,2.6,-2,3,-4)
const loader=new GLTFLoader()
window.capture=async id=>{
 const bird=!['seed','cheese','pancake'].includes(id)
 const glb=gltf[id]?await loader.parseAsync(gltf[id].buffer,''):null
 const model=bird?glb.scene:makeMount(id,glb?.scene)
 scene.add(model)
 if(bird){
   const mixer=new T.AnimationMixer(model)
   mixer.clipAction(glb.animations.find(a=>a.name==='Idle')).play()
   mixer.update(.12)
   model.rotation.set(-.033,-.42,0)
 }else {
   model.rotation.x=.21
   if(id!=='seed')model.rotation.y=-.62
   model.rotation.z=id==='seed'?-.051:.10
 }
 scene.updateMatrixWorld(true)
 const vertices=[],v=new T.Vector3()
 model.traverse(m=>{
   if(!m.isMesh)return
   if(m.isSkinnedMesh)m.skeleton.update()
   for(let j=0;j<m.geometry.attributes.position.count;j++){
     m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld)
     vertices.push(v.clone())
   }
 })
 const bounds=new T.Box3().setFromPoints(vertices)
 const face=bird?new T.Box3().setFromPoints(vertices.filter(v=>v.y>bounds.max.y-1.15)):bounds
 const center=face.getCenter(new T.Vector3())
 const extent=face.getSize(new T.Vector3())
 const h=bird?Math.max(1.53,extent.x*1.09):Math.max(extent.x,extent.y)*1.076
 if(bird)center.y=bounds.max.y-h*.46
 const camera=new T.OrthographicCamera(-h/2,h/2,h/2,-h/2,.1,30)
 camera.position.set(center.x,center.y,6)
 render.render(scene,camera)
 ctx.clearRect(0,0,side,side)
 ctx.drawImage(render.domElement,0,0,side,side)
 scene.remove(model)
 return {png:canvas.toDataURL('image/png').split(',')[1],h}
}
`
const bundle = await build({
  stdin: { contents: js, resolveDir: dir },
  bundle: true,
  write: false,
  loader: { '.glb': 'binary' },
  target: 'es2020',
})
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
try {
  const page = await browser.newPage()
  page.on('pageerror', (err) => console.error(err))
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  for (const id of ids) {
    const { png, h } = await page.evaluate((id) => window.capture(id), id)
    const blob = Buffer.from(png, 'base64')
    await writeFile(new URL('../assets/portrait-' + id + '.png', import.meta.url), blob)
    console.log(id, blob.length, h)
  }
} finally {
  await browser.close()
}
