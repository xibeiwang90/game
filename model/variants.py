"""Blender 4.5. Build three distinct companions on the original macaw action rig.

  blender -b --factory-startup -P model/variants.py
  blender -b --factory-startup -P model/variants.py -- lovebird

The base file is read anew for every bird. Only the named companions are
saved. The procedural meshes use the same (forward, down, near) design space
as parrot.py, so the fitted feet and all flight and face pivots stay aligned.
"""
from pathlib import Path
from math import sin, cos, pi, sqrt, radians, exp
from mathutils import Vector, Euler
from functools import lru_cache
import bpy, sys

ROOT = Path(__file__).resolve().parents[1]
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
            verts.append(pt(fit(bone, p)))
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
        radius=max(.015,k**(.43 if love else .58)*(1.12-.28*t))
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

SPECIES = ('cockatiel', 'lovebird', 'conure')

def variant(c,l,g):
    return c if tiel else l if love else g

def fit(part,p):
    """Map each family of surfaces and the corresponding rest pivots together."""
    x,y,d=p
    if part in (head,crest,beak) or part.startswith('Eye'):
        x=822+(x-822)*variant(.97,1.1,.99)+variant(-8,-11,-5)
        y=145+(y-145)*variant(.92,1.03,.97)+variant(16,9,5)
        d*=variant(.955,1.09,.985)
    elif part == body:
        x=791+(x-791)*variant(.875,1.015,.935)
        y=365+(y-365)*variant(.91,.98,.975)
        d*=variant(.89,1.035,.94)
    elif part.startswith(('Fan','Wing')):
        x=799+(x-799)*variant(.99,.77,.91)
        y=350+(y-350)*variant(.89,.96,.963)
        d*=variant(.88,.98,.927)
    return (x,y,d)

def ramp(u,*stops):
    if u<=stops[0][0]: return color(stops[0][1])
    for (lo,a),(hi,b) in zip(stops,stops[1:]):
        if u<hi:return mix(color(a),color(b),(u-lo)/(hi-lo))
    return color(stops[-1][1])

def body_paint(p):
    x,y,d=p
    if tiel:
        # Dove-grey satin with a light bib at the neck.
        return ramp(y,(190,'f4edc8'),(219,'dddfdc'),(253,'aaacb8'),(348,'62647d'))
    if love:
        # A bright yellow scarf fades into a green breast and a cyan rump.
        belly=ramp(y,(190,'ff8625'),(230,'ffc531'),(270,'acd82c'),(355,'49b842'))
        return mix(belly,color('0eabe2'),(750-x)/49 * clamp((y-253)/63))
    # Dusky pearl collar, chartreuse abdomen and a warm garnet waistcoat.
    flank=ramp(y,(195,'455b52'),(235,'dddab6'),(264,'acc86a'),(311,'83cb38'),(360,'209652'))
    patch=1-((y-315)/40)**2-(d/58)**2
    return mix(flank,color('ec3520'),patch*2.5*clamp((x-800)/60))

def chest():
    form(body,[
      (795,182,0,2,2,0),(796,189,0,48,43,0),(797,210,0,78,69,0),
      (797,247,0,96,83,0),(796,280,0,100,84,0),(791,313,0,94,75,0),
      (786,341,0,76,61,0),(781,360,0,49,40,0),(777,368,0,2,2,0)
    ],lambda t,x,y,p:body_paint(p)*(.85+.12*x),28)
    levels=[(222,797,86,76,.46),(245,797,96,83,.27),(268,797,100,85,.06),
        (291,795,99,82,-.22),(314,791,93,74,-.63),(334,787,82,66,-.94)]
    for row,(cy,cx,rad,dep,slope) in enumerate(levels):
        for j in range(-3,4-row%2):
            ang=.342*(j+.5*(row%2))
            axis=V((-sin(ang),0,cos(ang)))
            normal=V((cos(ang),0,sin(ang)))
            r=[]
            for k in range(7):
                t=(1-cos(k*pi/6))/2
                q=max(.01,sin(k*pi/6))
                v=(t-.5)*50
                p=V((cx+rad*cos(ang),cy,dep*sin(ang)))+Y*v
                p+=normal*(v*slope+3.5*q-5*(1-t)**2+1)
                r.append((p,axis*(19*q),normal*(6*q)))
            def bib(t,u,v,p):
                col=body_paint(p)
                if conure and row<3:
                    col=mix(color('46595e'),col,clamp(t*1.26))
                    col=mix(col,color('ffefc4'),clamp((t-.68)*3))
                return col*(.76+.39*t-.093*abs(u))
            patch(body,r,bib,8)
    down=variant(('565773','9397af'),('198547','69ca35'),('126a54','55bc48'))
    for s in (1,-1):
        sphere(body,(780,347,33*s),(48,27,28),down[0],-36,n=14,m=9)
        for i in range(3):
            feather(body,(808,319+i*7,44*s),(735+i*14,375+i*3,52*s),14,8,down,-2,12*s,n=8,m=8)
    # A folded mantle of scapular feathers, especially visible in chase view.
    for j,(y,x,radius,slope) in enumerate([(222,711,77,-.47),(245,701,84,-.28),
             (270,696,85,-.08),(296,695,82,.08),(318,699,74,.38)]):
        for k in range(-2,3-j%2):
            a=.36*(k+.5*(j%2))
            axis=V((sin(a),0,cos(a)))
            normal=V((-cos(a),0,sin(a)))
            rows=[]
            for i in range(7):
                u=(1-cos(pi*i/6))/2
                height=max(.012,sin(pi*i/6))
                h=(u-.5)*58
                p=V((x+88*(1-cos(a))+slope*h,y+h,radius*sin(a)))
                p+=normal*(5*height-6*(1-u)**2)
                rows.append((p,axis*(18*height),normal*(6*height)))
            def mantle(t,u,v,p):
                pair=variant(('555975','aeb2bf'),('148244','8bda29'),('0a5c42','64ba43'))
                base=mix(color(pair[0]),color(pair[1]),t*.83+.17-.13*abs(u))
                if love:base=mix(base,color('0bacea'),(p.y-290)/43)
                return base
            patch(body,rows,mantle,8)

def tail_fan():
    # The lovebird has a stubby, splayed turquoise rump. The conure's red
    # tail and the cockatiel's longer grey retrices read clearly from behind.
    pairs=variant(
      [(542,448,13),(583,430,25),(630,409,37)],
      [(632,374,15),(647,375,33),(660,370,49)],
      [(574,433,12),(596,423,28),(624,411,41)])
    center=variant((516,463),(620,379),(560,443))
    main=variant(('454462','858ca9'),('07569c','05adad'),('6d173d','c21734'))
    sides=variant(('6b718b','d3d5de'),('02836c','23d079'),('8e0f32','f83227'))
    upper=variant(('595b73','a1a7b7'),('1733a0','21a9ff'),('851035','e8341d'))
    for s in (1,-1):
        for i,(x,y,d) in enumerate(pairs):
            feather(tail,(747,318,11*s),(x,y,s*d),13-i,10,main if i<2 else sides,-7,6*s,n=10,m=11)
        feather(tail,(744,308,10*s),(pairs[1][0]+7,pairs[1][1]-24,29*s),13,10,upper,-5,6*s,n=10,m=10)
    feather(tail,(735,315,0),(center[0]+5,center[1]-17,0),14,12,upper,-12,0,n=10,m=11)
    feather(tail,(720,330,0),(*center,0),13,12,main,-6,0,n=10,m=11)

def wings():
    primary,secondary,covert,mantle=variant(
        [('34354b','5c6079'),('515670','949bb0'),('c9d2dc','fffef7'),('6b7087','aaafbf')],
        [('062c71','0697ab'),('008159','11bd84'),('117843','38ca49'),('338d15','96df31')],
        [('09194d','2548b2'),('08507b','17a3bd'),('00623e','21b75e'),('0b684f','73c334')])
    for side,s in [('R',1),('L',-1)]:
        wing='Wing.'+side
        def vane(b,x,y,d,tx,ty,td,w,h,ink,bend=-3,arch=4):
            feather(b,(x,y,s*d),(tx,ty,s*td),w,h,ink,bend,arch*s,n=10,m=10)
        sphere(wing,(785,267,57*s),(77,39,13),primary[0],-27,n=14,m=9)
        tips=variant(
            [(635,333),(617,353),(644,363),(694,357),(735,345),(785,328)],
            [(650,317),(653,343),(675,355),(710,347),(749,335),(781,322)],
            [(630,330),(618,349),(652,356),(700,347),(744,345),(785,326)])
        for i,(tx,ty) in enumerate(tips):
            vane('Fan%d.%s'%(i,side),804+i*6,237+i*5,65,tx,ty,48+4*i,17,8,primary,3+i*1.5,9)
        for i,(tx,ty) in enumerate([(664,296),(692,314),(735,326),(780,317),(811,299)]):
            ink=covert if tiel and i in (1,2,3) else secondary
            vane('Fan%d.%s'%(i,side),800+i*11,227+i*4,78,tx,ty,69+i*5,17,7,ink,1+i*2,11)
        for i,(tx,ty) in enumerate([(689,264),(710,270),(741,290),(790,295),(823,286),(840,278)]):
            vane(wing,792+i*11,211+i*3,82,tx,ty,79+i*4,17,7,covert,-4+i*1.8,16)
        sphere(wing,(795,234,74*s),(66,29,16),mantle[0],-6,n=14,m=9)
        for i,(tx,ty) in enumerate([(712,240),(741,234),(763,243),(798,244),(833,250),(857,247)]):
            vane(wing,789+i*8,205+i,78,tx,ty,100+3*i,14,6,mantle,-6,19)
        for i in range(4):
            vane(wing,795+i*6,205,78,746+i*31,222+(i%3)*5,119,10,6,mantle,-3,16)

def crown():
    if tiel:
        # Tall, flexible lemon crest. Each pair parts outwards in depth.
        def flash(t,x,y,p):
            return mix(color('f5ac09'),color('ffe637'),.31+x*.24+.63*t)
        path(crest,[(846,89,0,8,12),(842,57,0,16,19),(829,21,0,12,16),
                    (805,-12,0,9,13),(772,-29,0,4,8),(753,-38,0,.3,.3)],flash,14,3)
        for s in (1,-1):
            path(crest,[(838,90,14*s,7,10),(825,56,18*s,13,14),(802,25,28*s,10,13),
                (765,0,41*s,7,10),(731,-12,53*s,.3,.4)],flash,12,3)
            path(crest,[(828,93,28*s,7,10),(791,62,38*s,11,14),
                (750,42,47*s,9,12),(704,34,64*s,.3,.5)],'ffcf16',12,3)
    elif love:
        # Smooth round crown with two short, peach-coloured locks.
        feather(crest,(852,86,7),(771,66,8),13,18,('e15f16','ff9534'),-13,4,n=12,m=10)
        feather(crest,(838,84,-3),(789,53,-11),11,13,('f9831f','ffb43c'),-5,-9,n=12,m=10)
    else:
        for s in (1,-1):
            feather(crest,(846,86,8*s),(745,63,23*s),14,16,('24323a','48565c'),-16,s*7,n=12,m=10)
        feather(crest,(846,83,0),(756,43,0),13,15,('233437','48545b'),-14,0,n=12,m=10)

def face_paint(p):
    x,y,d=p
    if tiel:
        back=ramp(y,(93,'f2c63b'),(147,'ffdb3a'),(205,'f4c33c'))
        yellow=ramp(y,(88,'ffe435'),(140,'ffe850'),(186,'ffdc39'),(229,'fff2a6'))
        return mix(back,yellow,(x-748)/53)
    if love:
        # Olive nape, tangerine forehead and a mango cheek.
        back=ramp(y,(61,'e87c13'),(104,'a0bb20'),(147,'78bd24'),(220,'a4d22b'))
        face=ramp(y,(62,'ff6710'),(109,'ff5b11'),(149,'ff8918'),(195,'ffb51e'),(222,'ffdf34'))
        return mix(back,face,(x-752+.13*(143-y))/63)
    base=ramp(y,(61,'33434b'),(104,'38464c'),(148,'293437'),(202,'253d35'))
    cheek=ramp(y,(105,'44614c'),(160,'59bc36'),(188,'3e9728'),(214,'267343'))
    return mix(base,cheek,min((y-120)/38,(x-762)/52))

def skull():
    form(head,[
      (828,61,0,1,1,0),(831,65,0,31,32,0),(830,77,0,52,52,0),
      (824,96,0,67,65,0),(818,128,0,75,77,0),(814,163,0,76,80,0),
      (817,183,0,75,77,0),(823,203,0,62,67,0),(830,216,0,40,43,0),
      (835,220,0,2,2,0)
    ],lambda t,x,y,p:face_paint(p),36)
    for s in (1,-1):
        # Sweep the nape down to the collar without obscuring the ear patches.
        for i in range(4):
            x=743+8*i
            start=(757+i*7,134,s*(8+15*i))
            end=(x-3,192+6*i,s*(8+15*i))
            hue=variant(('df9608','ffe137'),('899f26','a9d735'),('202e37','3b5449'))
            feather(head,start,end,10,11,hue,-8,5*s,n=10,m=8)
        mask=[
            (860,84,46*s,1,1,0),(861,88,46*s,14,10,-8*s),
            (864,101,46*s,26,17,-17*s),(865,127,45*s,35,21,-25*s),
            (862,151,49*s,44,23,-28*s),(863,170,50*s,44,24,-27*s),
            (868,191,42*s,35,21,-21*s),(876,207,30*s,20,15,-13*s),
            (881,214,21*s,1,1,0)]
        if tiel:
            for i in (4,5,6):
                x,y,d,rx,rd,sl=mask[i]
                mask[i]=(x+6,y,d,rx-6,rd,sl*.84)
        form(head,mask,lambda t,x,y,p:face_paint(p),24)
        if tiel:
            # A round orange auricular patch on each cheek.
            sphere(head,(812,164,79*s),(28,27,8),'ffa521',-9,-3*s,n=26,m=13)
            sphere(head,(812,164,82*s),(26,25,8),
                lambda t,x,y,p:mix(color('f54307'),color('ff6c08'),t),-9,-3*s,n=26,m=13)

def eyes():
    for side,s in [('R',1),('L',-1)]:
        eye='Eye.'+side
        if not tiel:
            sphere(eye,(873,128,50*s),(33,32.8,13),'fff3d4',-9,42*s,n=24,m=14)
        sphere(eye,(875,128,52*s),(30,28.5,15),
            lambda t,x,y,p:mix(color('331c23'),color('fff6e3'),(p.y-105)/1.6),
            -7,44*s,n=28,m=21)
        sphere(eye,(888,130,58*s),(21,22.3,6),'201728',-5,56*s,n=24,m=15,mat=1)
        sphere(eye,(889,131,58.5*s),(19.5,21,6),
            lambda t,x,y,p:mix(color('311828'),color(variant('9c4c2e','c4552d','ae5c24')),t),
            -5,56*s,n=24,m=15,mat=1)
        sphere(eye,(890,129,59*s),(15.4,16.8,6.9),'130f1b',-5,56*s,n=24,m=15,mat=1)
        sphere(eye,(892,120,67*s),(4.9,4.4,2.5),'ffffff',24,47*s,n=12,m=8,mat=2)
        sphere(eye,(900,135,55*s),(1.9,1.9,1.8),'ffebce',0,57*s,n=10,m=7,mat=2)
        path(head,[(847,110,64*s,.2,.2),(861,96,61*s,4,5),(873,92,53*s,5,6),
            (889,96,39*s,4,5),(895,102,30*s,.2,.3)],variant('ffcd1f','ff7932','293a41'),10)

def bill():
    # Compact hooks with their own bridge, nostrils, mandible and tongue.
    hi,mid,lo=variant(('fff0c2','bea18c','766b72'),('ff7652','ed2021','a70927'),
                      ('817d88','413947','211b2c'))
    def shade(t,x,y,p):
        return mix(mix(color(mid),color(hi),.41-.58*x),color(lo),max(x*.94,(t-.4)*1.9))
    wide=variant(.71,.815,.784)
    tall=variant(.77,.848,.78)
    def fit_x(x):return 884+(x-884)*wide
    def fit_y(y):return 154+(y-154)*tall
    bill=[(880,143,0,8,23,0),(891,138,0,24,33,0),(905,136,0,36,39,0),
        (920,137,0,36,38,-2),(937,142,0,34,33,-6),(949,150,0,27,26,-10),
        (956,161,0,15,18,-10),(956,177,0,5,11,-8),(952,191,0,2,5,-4),(948,198,0,.2,.35,-.5)]
    rows=[]
    for x,y,d,h,w,sl in spline(bill,3):
        rows.append((V((fit_x(x),fit_y(y),0)),V((sl*wide,h*tall,0)),Z*w*.88))
    patch(head,rows,shade,24)
    for s in (1,-1):
        sphere(head,(fit_x(916),fit_y(118),30*s),(2.4,3.6,1.7),lo,17,0,n=10,m=7)
    form(beak,[(888,154,0,3,6,0),(894,165,0,14,20,0),(897,178,0,11,18,0),
        (905,189,0,8,14,0),(909,194,0,4,5,0)],'371321',14)
    sphere(beak,(903,187,0),(11,6,15),'f55b62',37,n=14,m=9)
    path(beak,[(885,154,0,4,21),(889,172,0,8,24),(895,187,0,10,19),
      (900,195,0,9,17),(911,195,0,5,11),(917,191,0,.3,1)],
      lambda t,x,y,p:mix(color(lo),color(mid),.45+.39*x),14,2)

def feet():
    lo,hi=variant(('bc6e4d','f5997a'),('ba6443','f99157'),('a4654c','eb986b'))
    for side,s in [('R',1),('L',-1)]:
        foot='Foot.'+side
        cx=783+(-11 if s==1 else 12)
        d=34*s
        sphere(foot,(cx-1,375,d),(13,24,13),lo,-8,n=14,m=9)
        sphere(foot,(cx,393,d),(24,11,18),hi,0,n=14,m=9)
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
            path(foot,[a,b,c,e,f],lambda t,x,y,p:mix(color(lo),color(hi),t),10,2)
            path(foot,[(ex-5*sg,ey-2,ed,4,4),(ex+1*sg,ey,ed,6,6),(ex+6*sg,ey+7,ed,4,4),
                       (ex+6*sg,ey+16,ed,.25,.25)],'583031',8,2)

def apply_geometry(species):
    # Source remains untouched. Borrow its skinned object, rig, materials,
    # lights and animation actions, replace only the mesh in this new file.
    bird=bpy.data.objects['Macaw']
    rig=bird.parent
    src=bird.data
    mesh=bpy.data.meshes.new(species.title()+' | plumage')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    ink=mesh.color_attributes.new(name='Plumage',type='FLOAT_COLOR',domain='POINT')
    ink.data.foreach_set('color',[a for rgba in colors for a in rgba])
    for mat in src.materials:mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index',slots)
    bird.data=mesh
    bird.vertex_groups.clear()
    for name,indices in groups.items():
        bird.vertex_groups.new(name=name).add(indices,1,'REPLACE')
    bpy.data.meshes.remove(src)
    # Resize the armature in Edit Mode without changing the animation axes.
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in rig.data.edit_bones:
        pivot=bone.head.copy()
        xyz=(783+pivot.x/S,401-pivot.z/S,-pivot.y/S)
        offset=pt(fit(bone.name,xyz))-pivot
        bone.head+=offset
        bone.tail+=offset
    bpy.ops.object.mode_set(mode='OBJECT')
    for item in list(bpy.context.scene.objects):
        if item.type=='EMPTY' and item.empty_display_type=='IMAGE':
            bpy.data.objects.remove(item,do_unlink=True)
    bird['species']=species
    # Open the wing laterally before lifting it for a readable silhouette
    # from the game's chase camera. Keep the source clip's name and timing.
    rig.animation_data.action=bpy.data.actions['Fly']
    for frame in range(19):
        wave=sin(2*pi*frame/18)
        for sign,side in [(1,'R'),(-1,'L')]:
            wing=rig.pose.bones['Wing.'+side]
            angle=variant(43,49,46)+5*wave
            wing.rotation_quaternion=Euler((0,radians(37+22*wave),sign*radians(angle)),'ZYX').to_quaternion()
            wing.scale=(variant(1,1.16,1.07),1,1)
            for prop in ['rotation_quaternion','scale']:
                wing.keyframe_insert(prop,frame=frame,group=wing.name)
    rig.animation_data.action=bpy.data.actions['Idle']
    bpy.context.scene.frame_set(0)
    for obj in bpy.context.scene.objects:obj.select_set(False)
    rig.select_set(True)
    bird.select_set(True)
    return rig

def portrait(species):
    scene=bpy.context.scene
    scene.render.filepath='//../art/'+species+'.png'
    target=V((variant(-.19,.0,-.14),0,variant(.95,.9,.90)))
    cam=scene.camera
    cam.data.ortho_scale=variant(3.01,2.46,2.72)
    cam.location=(3.36,-8.9,2.21)
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.view_settings.exposure=-.53
    scene.frame_set(0)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_location=target
            view.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
    scene.cycles.samples=18
    pref=bpy.context.preferences.addons['cycles'].preferences
    try:
        pref.compute_device_type='OPTIX'
        pref.get_devices()
        for dev in pref.devices:dev.use=(dev.type=='OPTIX')
        if any(dev.use for dev in pref.devices):scene.cycles.device='GPU'
    except (RuntimeError,TypeError):scene.cycles.device='CPU'

def build(species):
    global tiel,love,conure
    tiel,love,conure=[species==k for k in SPECIES]
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'model'/'parrot.blend'))
    bpy.context.preferences.filepaths.save_version=0
    for coll in (verts,faces,colors,slots,groups):coll.clear()
    chest()
    tail_fan()
    wings()
    crown()
    skull()
    eyes()
    bill()
    feet()
    rig=apply_geometry(species)
    portrait(species)
    print(species, len(verts), 'vertices,',sum(len(f)-2 for f in faces),'triangles')
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'model'/(species+'.blend')),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets'/(species+'.glb')),use_selection=True,
        export_format='GLB',export_vertex_color='MATERIAL',export_animations=True,
        export_animation_mode='ACTIONS',export_force_sampling=True,export_anim_single_armature=True,
        export_optimize_animation_size=True,export_yup=True)
    bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    request=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else SPECIES
    for species in request:
        if species not in SPECIES:raise ValueError('Choose one of '+str(SPECIES))
        build(species)
