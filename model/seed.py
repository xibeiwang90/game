"""Build, texture, render and export the roller seed. Run with Blender 4.5 -b -P model/seed.py."""
import math
from pathlib import Path
import tempfile

import bpy
from mathutils import Vector
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene

# From the round end toward the stalk. The last section of the profile
# folds back into the little dimple on the tip. Each row is (UV, x, radius).
PROFILE = []
for i in range(52):
    a = -math.pi / 2 + (1.332 + math.pi / 2) * i / 51
    s = math.sin(a)
    PROFILE.append((.9 * i / 51, .708*s - .008*s*s, .68*math.cos(a)*(1-.043*s*s)))
PROFILE += [
    (.905, .682, .145), (.910, .683, .138), (.914, .682, .134),
    (.918, .684, .131), (.923, .690, .127), (.930, .696, .120),
    (.937, .700, .109), (.944, .704, .096), (.951, .708, .087),
    (.958, .711, .076), (.965, .714, .060), (.972, .716, .045),
    (.978, .715, .034), (.983, .710, .027), (.989, .703, .022),
    (.995, .700, .015), (1., .699, 0.)
]


def smooth(a, b, v):
    q = np.clip((v-a)/(b-a), 0, 1)
    return q*q*(3-2*q)


def lerp(a, b, f):
    return a + (b-a)*f


def paint_shell():
    """Three-dimensional pigment field evaluated on the UV surface.

    The mottling continues through the UV cut. Broad patches remain visible
    from a distance while the fine speckle is reserved for close shots.
    """
    width, height = 640, 1280
    u = ((np.arange(width, dtype=np.float32)+.5) / width)[None,:]
    t = ((np.arange(height, dtype=np.float32)+.5) / height)[:,None] * (2*np.pi)
    arc, xx, rr = np.asarray(PROFILE).T
    x = np.interp(u,arc,xx).astype(np.float32) / .7
    r = np.interp(u,arc,rr).astype(np.float32) / .68
    y, z = r*np.cos(t), r*np.sin(t)
    rng = np.random.default_rng(947)
    grid = rng.uniform(-1,1,(94,94,94)).astype(np.float32)

    def noise(x,y,z):
        def axis(p):
            i = np.floor(p)
            f = p-i
            k = i.astype(np.int32) % 94
            return k, (k+1)%94, f*f*(3-2*f)
        a,b,dx = axis(x)
        c,d,dy = axis(y)
        e,f,dz = axis(z)
        def layer(i):
            return lerp(lerp(grid[a,c,i],grid[b,c,i],dx),
                        lerp(grid[a,d,i],grid[b,d,i],dx),dy)
        return lerp(layer(e),layer(f),dz)

    # Irregular outlines give the blotches a naturally broken edge.
    xx = 5.35*x + .38*noise(7*x+3,6*y,7*z) + 1.55
    yy = 5.9*y + .41*noise(6*x,7*y,8*z+1)
    zz = 6.6*z + .36*noise(5*x-2,6*y+3,7*z)
    bands = noise(2*x,3*y-5,2*z)
    fibre = noise(18*x+10,78*y+3*x,72*z-18*x)
    grain = noise(115*x,123*y,129*z)
    grit = rng.normal(0,1,(height,width)).astype(np.float32)
    p = (noise(xx,yy,zz) + .49*noise(xx*2+5,yy*2,zz*2)
         + .28*noise(xx*4,yy*4-12,zz*4) + .15*noise(xx*9,yy*9,zz*9)
         + .08*fibre + .066*grain + .019*grit)
    rim = np.abs(np.sin(t)) / (1+.70*x*x)
    dark = smooth(-.068,.098,p) * smooth(.052,.119,rim+.028*grain+.048*p)
    tan = np.array([213,151,84],np.float32)
    cocoa = np.array([108,62,34],np.float32)
    color = lerp(tan,cocoa,dark[...,None])
    # Streaks, tiny freckles and occasional lighter chips in the dark husk.
    variation = (18*bands - 13*p + 16*fibre + 12*grain + 6.4*grit
                 + 44*smooth(.60,.94,grain+.13*grit) - 24*smooth(.64,.9,-grain))
    color += variation[...,None]*np.array([1,.82,.64])
    # Paired lips, fine centre groove, and a pale margin between the valves.
    ridge = (9*np.exp(-((rim-.022)/.011)**2)
             - 57*np.exp(-(rim/.007)**2)
             - 43*np.exp(-((rim-.049)/.008)**2))
    edge = np.array([249,192,118]) + (ridge+7*grain+5*fibre+2.7*grit)[...,None]
    color = lerp(color,edge,1-smooth(.043,.064,rim[...,None]))
    # Smooth, lighter stalk attachment, dark recess down the middle.
    ring = (-73*np.exp(-((u-.913)/.007)**2)-25*np.exp(-((u-.939)/.006)**2)
            + 14*np.exp(-((u-.963)/.012)**2) + 57*np.sin(t*21+5*x)*r
            + 8*grain+6*grit)
    cap = lerp(np.array([247,189,115]),np.array([116,61,28]),smooth(.979,.991,u[...,None]))
    color = lerp(color,cap+ring[...,None],smooth(.900,.913,u[...,None]))

    # Store sRGB bytes in a packed image so the .blend and .glb stand alone.
    rgba = np.ones((height,width,4),dtype=np.float32)
    rgba[:,:,:3] = np.clip(color/255.,0,1)
    im = bpy.data.images.new('Toasted husk',width=width,height=height,alpha=False)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    with tempfile.TemporaryDirectory() as folder:
        file = Path(folder)/'seed_husk.png'
        im.file_format='PNG'
        im.filepath_raw=str(file)
        im.save()
        im.pack()
    im.filepath_raw='//seed_husk.png'
    return im


def shell_mesh():
    # Concentrate loops on both lips, leaving a narrow recessed line between.
    quadrant = [0.,.009,.021,.034,.046,.054,.068] + [
        .068+(math.pi/2-.068)*k/13 for k in range(1,14)]
    angles = quadrant[:-1]+[math.pi-a for a in reversed(quadrant[1:])]
    angles += [a+math.pi for a in angles]
    n=len(angles)
    verts = []
    faces = []
    coords = []
    rings = []
    for i,(u,x,r) in enumerate(PROFILE):
        if i in (0,len(PROFILE)-1):
            rings.append([len(verts)]*n)
            verts.append((x,0,0))
            continue
        ring=[]
        for a in angles:
            d=abs(math.sin(a))/(1+.7*(x/.7)**2)
            ridge = (.013*math.exp(-((d-.019)/.023)**2)
                     - .003*math.exp(-((d-.053)/.009)**2))
            extent = min(1., max(0., (.912-u)/.045), u/.07)
            rr = r + (ridge-.012*math.cos(a)**6)*extent
            ring.append(len(verts))
            verts.append((x,rr*math.cos(a),rr*math.sin(a)))
        rings.append(ring)
    for i in range(len(PROFILE)-1):
        u,v=PROFILE[i][0],PROFILE[i+1][0]
        for j,a in enumerate(angles):
            k=(j+1)%n
            lo=a/(2*math.pi)
            hi=angles[k]/(2*math.pi) if k else 1.
            f = [rings[i][j], rings[i][k], rings[i+1][k], rings[i+1][j]]
            uv = [(u,lo),(u,hi),(v,hi),(v,lo)]
            if f[0]==f[1]:
                del f[0],uv[0]
            elif f[2]==f[3]:
                del f[-1],uv[-1]
            faces.append(f)
            coords.extend(uv)
    # Fit the shared rolling envelope exactly.
    v = np.array(verts)
    v[:,1] *= .68/np.abs(v[:,1]).max()
    v[:,2] *= .68/np.abs(v[:,2]).max()
    mesh = bpy.data.meshes.new('Husk, equatorial ridge and stem scar')
    mesh.from_pydata(v.tolist(),[],faces)
    mesh.update()
    mesh.uv_layers.new(name='Husk UV').data.foreach_set(
        'uv',np.asarray(coords,dtype=np.float32).ravel())
    for poly in mesh.polygons:
        poly.use_smooth=True
    shell=bpy.data.objects.new('HempSeed',mesh)
    scene.collection.objects.link(shell)
    mat=bpy.data.materials.new('Honey and cocoa')
    mat.use_nodes=True
    mat.use_backface_culling=True
    nodes=mat.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.48
    image=nodes.new('ShaderNodeTexImage')
    image.location=(-580,270)
    image.image=paint_shell()
    image.extension='EXTEND'
    mat.node_tree.links.new(image.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(mat)
    mesh.calc_loop_triangles()
    print('Seed triangles:',len(mesh.loop_triangles))
    return shell


def studio():
    scene.render.engine='CYCLES'
    scene.cycles.samples=18
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=2
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Warm skylight')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.7,.8,1,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.38
    bpy.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.68))
    floor=bpy.context.object
    floor.name='Studio ground'
    mat=bpy.data.materials.new('Parchment')
    mat.diffuse_color=(.84,.72,.57,1)
    floor.data.materials.append(mat)
    floor.visible_diffuse=False
    def aim(obj):
        obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
    for name,pos,watts,size,col in [
            ('Softbox',(2,-3,4),310,3.2,(1,.90,.80)),
            ('Fill',(-3,-1,2),110,3,(.78,.88,1)),
            ('Rim',(-1,3,3),250,3.5,(1,.81,.55))]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        light=bpy.context.object
        light.name=name
        light.data.energy=watts
        light.data.shape='DISK'
        light.data.size=size
        light.data.color=col
        aim(light)
    bpy.ops.object.camera_add(location=(3.9,-8,2))
    cam=bpy.context.object
    cam.data.type='ORTHO'
    cam.data.ortho_scale=2.15
    aim(cam)
    scene.camera=cam
    scene.render.resolution_x=820
    scene.render.resolution_y=680
    scene.render.resolution_percentage=100
    scene.render.filepath='//../art/seed.png'


seed=shell_mesh()
studio()
bpy.ops.object.select_all(action='DESELECT')
seed.select_set(True)
bpy.context.view_layer.objects.active=seed
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'model'/'seed.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets'/'seed.glb'),export_format='GLB',
                          use_selection=True,export_animations=False)
bpy.ops.render.render(write_still=True)
