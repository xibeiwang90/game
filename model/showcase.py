"""Animate a rolling take-off and landing using the same rig and seed as the game.

blender --background --factory-startup --python model/showcase.py
Pass -- --test to render just the contact and the high point of the arc.
"""
import bpy
from pathlib import Path
from math import sin, cos, pi, radians, sqrt
from mathutils import Vector, Quaternion
import subprocess
import tempfile
import sys

ROOT=Path(__file__).resolve().parents[1]
TEST='--test' in sys.argv
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'model'/'parrot.blend'))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
rig=bpy.data.objects['MacawRig']
camera=scene.camera
scene.render.fps=30
scene.frame_start=0
scene.frame_end=119
scene.render.resolution_x=1152
scene.render.resolution_y=864
scene.render.resolution_percentage=100
scene.render.film_transparent=False
scene.render.use_persistent_data=True
scene.cycles.samples=24
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.cycles.use_adaptive_sampling=False
scene.view_settings.exposure=-.54
prefs=bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type='OPTIX'
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use=(dev.type=='OPTIX')
    if any(dev.use for dev in prefs.devices):
        scene.cycles.device='GPU'
        scene.cycles.denoiser='OPTIX'
        print('Motion render on OptiX')
except (RuntimeError,TypeError):
    scene.cycles.device='CPU'

# A continuous turquoise studio cove with a soft gradient and contact shadows.
cross=[(-25,0),(2.5,0)]
for i in range(1,25):
    a=i*pi/48
    cross.append((2.5+4*sin(a),4-4*cos(a)))
cross.append((6.5,30))
mesh=bpy.data.meshes.new('Cyclorama')
mesh.from_pydata([(x,y,z) for y,z in cross for x in (-36,46)],[],
                 [(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(cross)-1)])
mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
floor=bpy.data.objects.new('Turquoise infinite sweep',mesh)
scene.collection.objects.link(floor)
floor.visible_diffuse=False
mat=bpy.data.materials.new('Lagoon')
mat.use_nodes=True
bsdf=mat.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value=(.33,.81,.84,1)
bsdf.inputs['Roughness'].default_value=.9
bsdf.inputs['Emission Color'].default_value=(.075,.46,.56,1)
bsdf.inputs['Emission Strength'].default_value=.35
floor.data.materials.append(mat)

bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets'/'seed.glb'))
first=bpy.data.objects['HempSeed']
second=first.copy()
scene.collection.objects.link(second)
first.name,second.name='Roller 1','Roller 2'
first.rotation_mode=second.rotation_mode='XYZ'
for im in bpy.data.images:
    if im.source=='FILE' and not im.packed_file: im.pack()

# Capture the exported action library before keying a new composite performance.
library={}
for name,length in [('Run',16),('Fly',18),('Duck',24)]:
    rig.animation_data.action=bpy.data.actions[name]
    library[name]=[]
    for f in range(length):
        scene.frame_set(f)
        library[name].append({b.name:b.matrix_basis.decompose() for b in rig.pose.bones})
rig.animation_data.action=bpy.data.actions.new('From seed to seed')

def clamp(x): return min(1,max(0,x))
def smooth(x):
    x=clamp(x)
    return x*x*(3-2*x)
def blend(a,b,u):
    return a[0].lerp(b[0],u), a[1].slerp(b[1],u), a[2].lerp(b[2],u)
def keys(ob,*props):
    for p in props: ob.keyframe_insert(p,frame=frame)

# The seeds roll without sliding. The center of the first seed coasts to a stop
# while the other receives the landing impulse, retaining the loop's final phase.
radius=.68
speed=1.08
takeoff,touchdown=42,78
gap=5.4
x0=speed*takeoff/30
x1=x0+gap
lights=[o for o in scene.objects if o.type=='LIGHT']
for ob in lights: ob.location.z+=1.36
origins=[o.location.copy() for o in lights]
for frame in range(121):
    phase=frame/120
    u=clamp((frame-takeoff)/(touchdown-takeoff))
    arc=4*u*(1-u)
    airborne=smooth((frame-39)/7)*smooth((81-frame)/7)
    crouch=.43*smooth((frame-32)/7)*smooth((43-frame)/4)
    crouch+=.38*smooth((frame-77)/4)*smooth((90-frame)/9)
    lift=1.26*arc
    stride=(-frame*16/15)%16
    run_a=library['Run'][int(stride)]
    run_b=library['Run'][(int(stride)+1)%16]
    fly=library['Fly'][(frame-40)%18]
    tuck=library['Duck'][frame%24]
    for b in rig.pose.bones:
        run=blend(run_a[b.name],run_b[b.name],stride%1)
        pose=blend(blend(run,fly[b.name],airborne),tuck[b.name],crouch)
        b.location,b.rotation_quaternion,b.scale=pose
        if b.name.startswith('Wing.'):
            angle=-6
            b.rotation_quaternion @= Quaternion((0,1,0),radians(angle)*airborne)
        if b.name.startswith('Eye.'):
            b.scale.z=1-.96*max(0,1-abs(frame-22)/3,1-abs(frame-98)/2)
        keys(b,'location','rotation_quaternion','scale')

    t=max(0,(frame-takeoff)/30)
    x_first=speed*min(frame,takeoff)/30+speed*(t-.15*t*t)
    x_second=x1+speed*max(0,frame-touchdown)/30
    for seed,x,angle in [(first,x_first,x_first/radius),
                         (second,x_second,(x_second-x1-(120-touchdown)/30*speed)/radius)]:
        seed.rotation_euler=(0,angle,0)
        seed.location=(x,0,radius+.016*sin(angle)**2)
        keys(seed,'rotation_euler','location')
    x=x_first if frame<=takeoff else x_second
    if takeoff<frame<touchdown: x=x0+(u*.75+.25*smooth(u))*gap
    z=2*radius+.028*sin(first.rotation_euler.y*(1-u)+second.rotation_euler.y*u)**2
    rig.location=(x,0,z+lift)
    rig.rotation_euler.y=radians(-12*sin(2*pi*u))
    keys(rig,'location','rotation_euler')
    # The studio rig travels with the performance, keeping the last and first
    # shots matched for repeated playback.
    for ob,origin in zip(lights,origins):
        ob.location=origin+Vector((x,0,lift*.65))
        keys(ob,'location')

    push=smooth((frame-26)/33)*smooth((94-frame)/33)
    yaw=radians(17+8*sin(phase*2*pi)+10*push)
    target=Vector((x-.10+.28*sin(2*pi*u),0,1.77+.62*push))
    camera.location=target+Vector((10*sin(yaw),-10*cos(yaw),1.95+.46*push))
    camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale=5.6+2.02*push
    keys(camera,'location','rotation_euler')
    keys(camera.data,'ortho_scale')

for name,fr in [('Balance',0),('Gather',38),('Lift off',takeoff),('Glide',60),
                ('Land',touchdown),('Recover',90)]:
    scene.timeline_markers.new(name,frame=fr)
scene.frame_set(0)
scene.render.image_settings.file_format='FFMPEG'
scene.render.ffmpeg.format='MPEG4'
scene.render.ffmpeg.codec='H264'
scene.render.ffmpeg.constant_rate_factor='HIGH'
scene.render.filepath='//../art/motion.mp4'
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.overlay.show_overlays=False
        area.spaces.active.shading.type='MATERIAL'
        area.spaces.active.shading.use_scene_lights=True
        area.spaces.active.shading.use_scene_world=True
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'model'/'showcase.blend'),compress=True)

scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
if TEST:
    for frame in (0,46,60,81):
        scene.frame_set(frame)
        scene.render.filepath=str(ROOT/'art'/('parrot_test%d.png'%frame))
        bpy.ops.render.render(write_still=True)
else:
    with tempfile.TemporaryDirectory(prefix='macaw-') as work:
        scene.render.filepath=str(Path(work)/'bird_')
        bpy.ops.render.render(animation=True)
        subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-framerate','30',
                        '-i',str(Path(work)/'bird_%04d.png'),'-an','-c:v','libx264','-preset',
                        'medium','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',
                        str(ROOT/'art'/'motion.mp4')],check=True)
