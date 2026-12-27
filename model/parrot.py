"""Build the scarlet macaw, its flight rig and four game loops in Blender 4.5.

Run with blender --factory-startup --background --python model/parrot.py
Dimensions below are measured in pixels on the side elevation of art/hero.png.
The authoring axes are (forward, down, near), converted by pt() at mesh creation.
"""
from pathlib import Path
from math import sin,cos,pi,sqrt,radians,exp,atan2
from mathutils import Vector, Euler
from functools import lru_cache
import bpy, sys

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.fps = 30
scene.unit_settings.system = 'METRIC'
S = 1/175
V = Vector
X,Y,Z = V((1,0,0)),V((0,1,0)),V((0,0,1))
def pt(p):
    x,y,d = p
    return V(((x-783)*S,-d*S,(401-y)*S))

def clamp(x):
    return min(1,max(0,x))

@lru_cache(None)
def color(h):
    def linear(n):
        t=int(n,16)/255
        return ((t+.055)/1.055)**2.4 if t>.04045 else t/12.92
    return V(tuple(linear(h[n:n+2]) for n in (0,2,4)))

def mix(a,b,u):
    return a.lerp(b,clamp(u))

verts,faces,colors,slots,groups = [],[],[],[],{}
def patch(bone, rows, paint, steps=14, mat=0):
    """An orderly loft with smooth, closed tips. Rows store two oriented semiaxes."""
    first=len(verts)
    m=len(rows)
    k=m//2
    c,a,b=rows[k]
    # The final conversion from sketch space has negative determinant.
    reverse=a.cross(b).dot(rows[k+1][0]-rows[k-1][0])>0
    if isinstance(paint,str):
        paint=color(paint)
    for j,(center,axis1,axis2) in enumerate(rows):
        for i in range(steps):
            ang=i*2*pi/steps
            x,y=cos(ang),sin(ang)
            p=center+axis1*x+axis2*y
            verts.append(pt(p))
            col=paint(j/(m-1),x,y,p) if callable(paint) else paint
            colors.append((*col,1))
    def face(f):
        faces.append(tuple(reversed(f)) if reverse else f)
        slots.append(mat)
    for j in range(m-1):
        for i in range(steps):
            a=first+j*steps+i
            b=first+j*steps+(i+1)%steps
            face((a,b,b+steps,a+steps))
    face(range(first+steps-1,first-1,-1))
    face(range(first+steps*(m-1),first+steps*m))
    groups.setdefault(bone,[]).extend(range(first,len(verts)))

def sphere(bone,c,r,paint,angle=0,yaw=0,n=20,m=13,mat=0):
    """Rounded forms in sketch coordinates, tilted in profile then about vertical."""
    rows=[]
    a,b=radians(angle),radians(yaw)
    w=X*cos(b)-Z*sin(b)
    u=(w*cos(a)+Y*sin(a))*r[0]
    v=(-w*sin(a)+Y*cos(a))*r[1]
    d=(X*sin(b)+Z*cos(b))*r[2]
    for i in range(m):
        ang=pi*(i/(m-1)-.5)
        s=max(.003,cos(ang))
        rows.append((V(c)+v*sin(ang),u*s,d*s))
    patch(bone,rows,paint,n,mat)

def spline(ctrl,res=3):
    pts=[V(p) for p in ctrl]
    for i in range(len(pts)-1):
        a,b,c,d=pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,len(pts)-1)]
        for j in range(res):
            t=j/res
            yield .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
    yield pts[-1]

def form(bone,sections,paint,n=30):
    rows=[]
    for x,y,d,rx,rd,slant in spline(sections):
        rows.append((V((x,y,d)),V((max(.35,rx),0,slant)),Z*max(.35,rd)))
    patch(bone,rows,paint,n)

def path(bone,points,paint,n=12,res=3,mat=0,base=Z):
    """Sections (x, y, depth, width, thickness) swept along a smooth centerline."""
    seq=list(spline(points,res))
    rows=[]
    for i,p in enumerate(seq):
        tang=V((seq[min(i+1,len(seq)-1)]-seq[max(i-1,0)])[:3]).normalized()
        a=base.cross(tang).normalized()
        b=tang.cross(a).normalized()
        rows.append((V(p[:3]),a*max(.15,p[3]),b*max(.15,p[4])))
    patch(bone,rows,paint,n,mat)

def feather(bone,start,end,w,h,hue,bend=-6,arch=4,tilt=0,n=12,m=10):
    """Curved vane with a cambered cross-section and graduated root shadow."""
    a,b=V(start),V(end)
    d=b-a
    c=Z.cross(d).normalized()
    if c.y<0: c=-c
    e=d.normalized().cross(c)
    if e.z<0: e=-e
    phi=radians(tilt)
    u=c*cos(phi)+e*sin(phi)
    v=e*cos(phi)-c*sin(phi)
    rows=[]
    for j in range(m):
        t=(1-cos(pi*j/(m-1)))/2
        k=4*t*(1-t)
        p=a+d*t+c*(bend*k)+e*(arch*k)
        radius=max(.015,k**.56*(1.12-.28*t))
        rows.append((p,u*w*radius,v*h*radius))
    lo,hi=map(color,hue)
    def paint(t,x,y,p):
        edge=1-.22*abs(x)**3-.085*exp(-90*x*x)
        return mix(lo,hi,.04+t*1.12)*edge
    patch(bone,rows,paint,n)

body='Chest'
head='Head'
crest='Crown'
beak='Smile'
tail='Tail'
RED=('9e071e','fc3128')
FIRE=('bf0c1d','ff4829')
GOLD=('ed7604','ffda15')
AZURE=('0051bb','13cfea')
BLUE=('081981','2267df')
COBALT=('08196d','1648bf')
IVORY=('e99754','fff3d2')

# Pear-shaped torso and little overlapping chest feathers.
def chest_paint(t,x,y,p):
    return mix(color('a30822'),color('fd3026'),.55+.34*x+.29*cos(3*(t-.34)))
form(body,[
 (795,182,0,2,2,0),(796,189,0,48,43,0),(797,210,0,78,69,0),
 (797,247,0,96,83,0),(796,280,0,100,84,0),(791,313,0,94,75,0),
 (786,341,0,76,61,0),(781,360,0,49,40,0),(777,368,0,2,2,0)
],chest_paint,36)
for row,(cy,cx,rad,dep,slope) in enumerate([(222,797,86,76,.46),(245,797,96,83,.27),
             (268,797,100,85,.06),(291,795,99,82,-.22),(314,791,93,74,-.63),(334,787,82,66,-.94)]):
    for j in range(-3,4-row%2):
        ang=.342*(j+.5*(row%2))
        axis=V((-sin(ang),0,cos(ang)))
        normal=V((cos(ang),0,sin(ang)))
        r=[]
        for k in range(9):
            t=(1-cos(k*pi/8))/2
            q=max(.01,sin(k*pi/8))
            v=(t-.5)*50
            p=V((cx+rad*cos(ang),cy,dep*sin(ang)))+Y*v
            p+=normal*(v*slope+3.5*q-5*(1-t)**2+1)
            r.append((p,axis*(19*q),normal*(6*q)))
        patch(body,r,lambda t,u,v,p:mix(color('9f0919'),color('fc3021'),.45+.55*t-.068*row-.1*abs(u)),12)
for s in (1,-1):
    sphere(body,(780,347,33*s),(48,27,28),'c8151a',-36,n=20)
    for i in range(3):
        feather(body,(808,319+i*7,44*s),(735+i*14,375+i*3,52*s),14,8,RED,-2,12*s)

# Long tapered tail, blue outer quills and the scarlet central pair.
for s in (1,-1):
    for i,(x,y,d) in enumerate([(536,461,7),(570,450,25),(616,431,40)]):
        feather(tail,(749,322,13*s),(x,y,s*d),16-i,8,BLUE if i<2 else COBALT,-9,7*s,n=16,m=14)
    feather(tail,(744,310,10*s),(574,378,29*s),12,7,RED,-6,6*s)
feather(tail,(732,320,0),(519,438,0),15,9,FIRE,-14,2,n=16,m=15)
feather(tail,(725,333,0),(525,465,0),14,9,BLUE,-11,1,n=16,m=14)

# Feather fans. Separate bones allow individual primary groups to spread in flight.
for side,s in [('R',1),('L',-1)]:
    wing='Wing.'+side
    def vane(b,x,y,d,tx,ty,td,w,h,ink,bend=-3,arch=4):
        feather(b,(x,y,s*d),(tx,ty,s*td),w,h,ink,bend,arch*s,n=16,m=14)
    sphere(wing,(785,267,s*57),(77,39,13),'1634a8',-27,n=28,m=15)
    for i,(tx,ty) in enumerate([(636,329),(627,345),(655,359),(700,350),(744,345),(785,326)]):
        vane('Fan%d.%s'%(i,side),804+i*6,237+i*5,65,tx,ty,48+4*i,17,8,
             BLUE if i!=1 else COBALT,3+i*1.5,9)
    for i,(tx,ty) in enumerate([(664,296),(692,314),(735,326),(780,317),(811,299)]):
        vane('Fan%d.%s'%(i,side),800+i*11,227+i*4,78,tx,ty,69+i*5,17,7,AZURE,1+i*2,11)
    for i,(tx,ty) in enumerate([(689,264),(710,270),(741,290),(790,295),(823,286),(840,278)]):
        vane(wing,792+i*11,211+i*3,82,tx,ty,79+i*4,16,7,GOLD,-4+i*1.8,16)
    sphere(wing,(795,234,74*s),(66,29,16),'e41a1b',-6,n=24)
    for i,(tx,ty) in enumerate([(712,240),(741,234),(763,243),(798,244),(833,250),(857,247)]):
        vane(wing,789+i*8,205+i,78,tx,ty,100+3*i,14,6,FIRE,-6,19)
    for i in range(4):
        vane(wing,795+i*6,205,78,746+i*31,222+(i%3)*5,119,10,6,RED,-3,16)

# Broad, squarish cheek silhouette with a small cape at the neck.
def skull_paint(t,x,y,p):
    return mix(color('ae0a1e'),color('f7231d'),1.05-.6*t+.22*x)
form(head,[
 (828,62,0,1,1,0),(831,66,0,31,32,0),(830,77,0,52,52,0),
 (825,97,0,64,63,0),(821,128,0,72,74,0),(816,163,0,74,80,0),
 (819,183,0,73,78,0),(823,203,0,59,67,0),(830,216,0,40,43,0),
 (835,220,0,2,2,0)
],skull_paint,44)
for s in (1,-1):
    for i in range(5):
        feather(head,(774+i*8,105+i*2,s*(33+9*i)),(743+i*13,182+i*7,s*(16+14*i)),16,10,
                RED,-9,9*s,n=12,m=10)
    for i in range(3):
        feather(head,(790+i*15,127+i*8,s*(64+i*7)),(763+i*24,194+i*8,s*(48+i*12)),13,9,RED,-4,10*s)
# Crest sweeps back in three separate arcs.
path(crest,[(858,79,0,6,7),(829,55,0,15,20),(780,35,0,14,18),(728,32,0,11,15),(692,41,0,5,7),(678,47,0,.3,.4)],
     lambda t,x,y,p:mix(color('bb0b1e'),color('ff3120'),.45+.44*t+.31*x),18,4)
for s in (1,-1):
    path(crest,[(837,82,20*s,6,7),(804,71,26*s,14,14),(755,65,32*s,14,13),(709,75,41*s,11,10),
                (680,92,43*s,6,6),(667,106,44*s,.3,.5)],'ef1c1d',16)
    path(crest,[(811,79,16*s,5,5),(773,85,30*s,11,12),(731,108,37*s,11,11),
                (700,139,38*s,.3,.5)],'ca121b',14)

# Warm cream facial mask, dark upper lids and glossy amber irises.
for side,s in [('R',1),('L',-1)]:
    mask=[
        (860,84,46*s,1,1,0),(861,88,46*s,14,10,-8*s),
        (864,101,46*s,26,17,-17*s),(865,127,45*s,35,21,-25*s),
        (862,151,49*s,44,23,-28*s),(863,170,50*s,44,24,-27*s),
        (868,191,42*s,35,21,-21*s),(876,207,30*s,20,15,-13*s),
        (881,214,21*s,1,1,0)]
    form(head,mask,lambda t,x,y,p:mix(color('ffc078'),color('fff2ce'),1.28-t),32)
    eye='Eye.'+side
    sphere(eye,(871,126,56*s),(30,28.5,14),'401720',-9,42*s,n=36,m=22)
    sphere(eye,(872,129,57*s),(29.5,26.8,16),'fff6e3',-9,42*s,n=36,m=22)
    sphere(eye,(886,130,63*s),(21,22.3,6),'2a1220',-5,56*s,n=28,m=17,mat=1)
    sphere(eye,(887,131,63.5*s),(19.5,21,6),
            lambda t,x,y,p:mix(color('381322'),color('d66a1f'),t),-5,56*s,n=28,m=17,mat=1)
    sphere(eye,(888,129,64*s),(15.4,16.8,6.9),'130f1b',-5,56*s,n=28,m=17,mat=1)
    sphere(eye,(890,120,72*s),(4.9,4.4,2.5),'ffffff',24,47*s,n=14,m=10,mat=2)
    sphere(eye,(898,135,60*s),(1.9,1.9,1.8),'ffebce',0,57*s,n=12,m=8,mat=2)
    path(head,[(845,111,67*s,.2,.2),(859,96,63*s,4,5),(871,94,56*s,5,6),
               (887,103,44*s,4,5),(895,105,31*s,.2,.3)],'ffdfa1',12)

# Curved two-tone upper bill. Its lower rim and tip darken into horn.
bill=[
 (880,143,0,8,23,0),(891,138,0,24,33,0),(905,136,0,36,39,0),
 (920,137,0,36,38,-2),(937,142,0,34,33,-6),(949,150,0,27,26,-10),
 (956,161,0,15,18,-10),(956,177,0,5,11,-8),(952,191,0,2,5,-4),(948,198,0,.2,.35,-.5)]
rows=[]
for x,y,d,h,w,sl in spline(bill,6):
    rows.append((V((x,y,0)),V((sl,h,0)),Z*w))
def bill_paint(t,x,y,p):
    horn=mix(color('242033'),color('554034'),.5-.36*x)
    gold=mix(color('ec8c44'),color('ffe1a5'),.69-.55*x)
    return mix(gold,horn,max((x-.37)*7,(p.x-947+x*23)*.26,(t-.518)*37))
patch(head,rows,bill_paint,48)
for s in (1,-1):
    sphere(head,(916,118,34*s),(3,5,2),'975335',17,0,n=14,m=9)
# The visible red mouth is recessed between the lower bill and upper hook.
form(beak,[(888,154,0,3,6,0),(894,165,0,17,24,0),(897,182,0,13,21,0),
           (907,197,0,9,17,0),(914,202,0,4,5,0)],'38111b',22)
sphere(beak,(907,195,0),(14,7,18),'e94443',39,n=22,m=13)
path(beak,[(885,154,0,4,24),(889,176,0,9,27),(897,197,0,12,24),
           (906,207,0,11,19),(918,207,0,6,14),(926,201,0,.3,1)],
     lambda t,x,y,p:mix(color('30202b'),color('634430'),.45+.4*x),22,4)

# Orange zygodactyl feet, with a hooked nail on each toe.
for side,s in [('R',1),('L',-1)]:
    foot='Foot.'+side
    offset=-11 if s==1 else 12
    cx=783+offset
    d=34*s
    sphere(foot,(cx-1,375,d),(13,24,13),'d86211',-8,n=18,m=10)
    sphere(foot,(cx,393,d),(24,11,18),'f28312',0,n=18,m=11)
    for i,(dx,dz) in enumerate([(56,-10),(47,15),(-33,6)]):
        sg=1 if dx>0 else -1
        ex=cx+dx
        ed=d+s*dz
        ey=395+.0032*((ex-783)**2+ed**2)
        a=(cx,390,d,6,8)
        b=(cx+dx*.36,390,d+s*dz*.5,11,10)
        c=(cx+dx*.8,ey-5,ed,9.6,9)
        e=(ex,ey+1,ed,7,7)
        f=(ex+3*sg,ey+3,ed,.4,.4)
        path(foot,[a,b,c,e,f],lambda t,x,y,p:mix(color('d8610c'),color('ff9a1d'),t),14)
        path(foot,[(ex-5*sg,ey-2,ed,4,4),(ex+1*sg,ey,ed,6,6),(ex+6*sg,ey+7,ed,4,4),
                   (ex+6*sg,ey+16,ed,.25,.25)],'63352a',12)

# All rigidly weighted parts share one skinned mesh and three PBR materials.
mesh=bpy.data.meshes.new('Macaw | layered plumage')
mesh.from_pydata(verts,[],faces)
mesh.update()
mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
ink=mesh.color_attributes.new(name='Plumage',type='FLOAT_COLOR',domain='POINT')
ink.data.foreach_set('color',[a for rgba in colors for a in rgba])
for name,rough,spec in [('Satin feathers',.73,.23),('Glossy eyes',.25,.4),('Catchlight',.32,.25)]:
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.use_backface_culling=True
    nodes=mat.node_tree.nodes
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=rough
    bsdf.inputs['Specular IOR Level'].default_value=spec
    col=nodes.new('ShaderNodeVertexColor')
    col.layer_name=ink.name
    col.location=(-300,300)
    mat.node_tree.links.new(col.outputs['Color'],bsdf.inputs['Base Color'])
    if name=='Catchlight':
        bsdf.inputs['Emission Color'].default_value=(1,.98,.9,1)
        bsdf.inputs['Emission Strength'].default_value=.8
    mesh.materials.append(mat)
mesh.polygons.foreach_set('material_index',slots)
bird=bpy.data.objects.new('Macaw',mesh)
scene.collection.objects.link(bird)
for name,indices in groups.items():
    group=bird.vertex_groups.new(name=name)
    group.add(indices,1,'REPLACE')

arm=bpy.data.armatures.new('Macaw | controls')
rig=bpy.data.objects.new('MacawRig',arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,xyz,parent=None,length=20):
    b=arm.edit_bones.new(name)
    b.head=pt(xyz)
    b.tail=b.head+V((0,S*length,0))
    if parent: b.parent=arm.edit_bones[parent]
bone('Root',(783,401,0),length=44)
bone(body,(783,359,0),'Root',54)
bone(head,(819,196,0),body,43)
bone(beak,(884,161,0),head)
bone(crest,(834,73,0),head)
bone(tail,(727,325,0),body)
for side,s in [('R',1),('L',-1)]:
    bone('Foot.'+side,(783,398,34*s),'Root')
    bone('Eye.'+side,(871,128,56*s),head)
    bone('Wing.'+side,(803,238,58*s),body)
    for j in range(6): bone('Fan%d.%s'%(j,side),(801,237+j*6,69*s),'Wing.'+side)
bpy.ops.object.mode_set(mode='OBJECT')
arm.display_type='STICK'
bird.parent=rig
bird.modifiers.new('Flight rig','ARMATURE').object=rig

def key(bone,x=0,y=0,z=0,dx=0,dy=0,dz=0,scale=(1,1,1)):
    b=rig.pose.bones[bone]
    b.rotation_mode='QUATERNION'
    b.rotation_quaternion=Euler(tuple(map(radians,(x,y,z))),'XYZ').to_quaternion()
    b.location=(dx*S,dy*S,dz*S)
    b.scale=scale
    for p in ['rotation_quaternion','location','scale']:
        b.keyframe_insert(p,frame=frame,group=bone)

rig.animation_data_create()
for name,period in [('Run',16),('Fly',18),('Duck',24),('Idle',120)]:
    action=bpy.data.actions.new(name)
    action.use_fake_user=True
    rig.animation_data.action=action
    run,fly,duck,idle=(int(k==name) for k in ('Run','Fly','Duck','Idle'))
    for frame in range(period+1):
        f=frame/period
        a=2*pi*f
        wave=sin(a)
        breath=sin(2*a)
        t=1-cos(2*a)
        blink=1-.982*max(0,1-abs(f-.68)*36)*idle
        key('Root')
        key(body,y=10*run+32*duck+5*fly+idle*breath*.8+run*breath*1.5,
            dz=3*idle*breath+run*(4*t-6)+fly*(2-4*wave)+duck*(-25+2*wave),
            scale=(1,1,1-.27*duck))
        key(head,y=-5*run-13*duck-3*fly-2*idle*breath+1.8*wave,
            z=idle*(-8-7*wave)-4*run,dx=duck*10,dz=idle*2.5*breath)
        key(beak,y=2*idle+idle*wave*3-3*run-12*duck+6*fly)
        key(crest,y=-6*wave-8*run-14*duck)
        key(tail,y=5*wave+12*run+8*fly-10*duck,z=6*idle*breath)
        for side,s in [('R',1),('L',-1)]:
            step=wave*s
            lift=max(0,cos(a)*s)
            key('Eye.'+side,scale=(1,1,blink))
            key('Foot.'+side,y=run*(11*step+8*lift)+fly*(19*s),
                dx=20*run*step-fly*(21*s),dz=12*run*lift-3*run*step**2+6*fly)
            key('Wing.'+side,y=idle*(2+1.8*breath)+run*(6+3*breath)+fly*(36+20*wave)-duck*18,
                z=s*(idle*(3+2*breath)+run*(7-2*breath)+fly*19+duck*5),
                dy=-s*(15*fly))
            for j in range(6):
                key('Fan%d.%s'%(j,side),y=fly*(2.1-j)*(5.2+1.2*wave),
                    z=fly*s*(2-j)*1.2,scale=(1+fly*.38,1,1))
scene.frame_start=0
scene.frame_end=119
scene.frame_set(0)
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.cycles.max_bounces=4
scene.cycles.use_denoising=True
scene.render.resolution_x=1000
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.view_settings.exposure=-.25
scene.world=bpy.data.worlds.new('Apricot sky')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(1,.9,.84,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.7
scene.render.film_transparent=True
target=V((-.22,0,.91))
def aim(ob,loc):
    ob.location=loc
    ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,power,size,col):
    lamp=bpy.data.lights.new(name,type='AREA')
    obj=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj)
    aim(obj,pos)
    lamp.energy=power
    lamp.shape='DISK'
    lamp.size=size
    lamp.color=col
light('Warm key',(3,-4,6),420,4,(1,.93,.82))
light('Sky fill',(-4,-3,2),150,4,(.64,.82,1))
light('Sun on crest',(-2,3,4),500,3,(1,.83,.59))
cam=bpy.data.cameras.new('Portrait')
camera=bpy.data.objects.new('Portrait',cam)
scene.collection.objects.link(camera)
scene.camera=camera
cam.type='ORTHO'
cam.ortho_scale=2.95
aim(camera,(2,-9,2.35))
reference=bpy.data.objects.new('Concept art | hidden reference',None)
scene.collection.objects.link(reference)
reference.empty_display_type='IMAGE'
reference.data=bpy.data.images.load(str(ROOT/'art'/'hero.png'))
reference.data.pack()
reference.empty_display_size=1536*S
reference.rotation_euler=(pi/2,0,0)
reference.location=pt((768,512,-120))
reference.hide_render=True
reference.hide_set(True)

for ob in scene.objects: ob.select_set(False)
rig.select_set(True)
bird.select_set(True)
bpy.context.view_layer.objects.active=rig
print('Parrot: %d triangles'%sum(len(f)-2 for f in faces))
scene.render.filepath='//../art/parrot.png'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.region_3d.view_perspective='ORTHO'
        view.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
        view.region_3d.view_location=target
        view.region_3d.view_distance=4.25
        view.overlay.show_overlays=False
        view.shading.color_type='VERTEX'
        view.shading.show_cavity=True
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'model'/'parrot.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets'/'parrot.glb'),use_selection=True,
    export_format='GLB',export_vertex_color='MATERIAL',export_animations=True,
    export_animation_mode='ACTIONS',export_force_sampling=True,export_anim_single_armature=True,
    export_optimize_animation_size=True,export_yup=True)
bpy.ops.render.render(write_still=True)
