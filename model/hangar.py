# Blender 5.x • miniature aviation workshop and indexed web mesh export
import bpy, math, sys, os, struct
if not bpy.app.background:
    raise RuntimeError("Run with blender --background --factory-startup in a separate process")
from mathutils import Vector, Matrix
from math import sin, cos, pi, radians as rad
from pathlib import Path
root=Path(__file__).resolve().parent.parent
out=root/'outputs'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
colors={
 'ink':'1f304e','tire':'192336','trim':'354966','metal':'7489a6','steel':'9dacc4','panel':'bbcbe1','ice':'dce8f6','white':'f9fbff','snow':'ffffff','floor':'d0dcec',
 'blue':'285de8','cobalt':'1542ac','sky':'5896ff','light':'a6d3ff','window':'73bbfa','glow':'eaffff','glass':'173964','tint':'265595','red':'ff5143','ruby':'c8292b','rose':'ff8c76','amber':'ffb443','sun':'ffda79','wood':'efaa62','oak':'ac6338','sand':'ffd693','green':'0ed6bc','leaf':'29968d','black':'101927','led':'59edff','stop':'ff3835'}
mats={}
for k,v in colors.items():
    m=bpy.data.materials.new(k)
    m.diffuse_color=[(int(v[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Roughness'].default_value=.22 if k=='glass' else .42
    mats[k]=m
font=bpy.data.fonts.load(os.environ.get('HANGAR_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
def group(name,idx=0):
    global coll,g,base
    coll=bpy.data.collections.new(name)
    sc.collection.children.link(coll)
    g=idx
    base=Matrix.Identity(4)
def place(at=(0,0,0),angle=0):
    global base
    base=Matrix.Translation(at)@Matrix.Rotation(rad(angle),4,'Z')
def obj(name,data,p,mat,rot=(0,0,0),bevel=0,fx=0):
    o=bpy.data.objects.new(name,data);coll.objects.link(o)
    data.materials.append(mats[mat])
    o.matrix_world=base@Matrix.Translation(p)@ (rot if isinstance(rot,Matrix) else mathutils.Euler([rad(a) for a in rot]).to_matrix().to_4x4())
    o['station']=g;o['fx']=fx
    if bevel:
        mod=o.modifiers.new('Soft edges','BEVEL');mod.width=bevel;mod.segments=3 if bevel>=.045 else 2;mod.limit_method='ANGLE';mod.angle_limit=.6;mod.use_clamp_overlap=True
    return o
import mathutils
def mesh(name,p,verts,faces,mat,rot=(0,0,0),b=0,fx=0):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    return obj(name,data,p,mat,rot,b,fx)
def box(p,d,m,b=0,r=(0,0,0),nm='Panel',fx=0):
    x,y,z=[v/2 for v in d]
    return mesh(nm,p,[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,r,b,fx)
def lathe(p,profile,m,r=(0,0,0),n=20,b=0,nm='Turned',fx=0,smooth=False):
    v=[];f=[]
    for j,ring in enumerate(profile):
        z,x=ring[:2];y=ring[2] if len(ring)>2 else x
        for i in range(n):
            a=2*pi*i/n
            v.append((x*cos(a),y*sin(a)+(ring[3] if len(ring)>3 else 0),z))
            if j:
                k=(j-1)*n+i;l=(j-1)*n+(i+1)%n
                f.append((k,l,l+n,k+n))
    f+=[tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))]
    o=mesh(nm,p,v,f,m,r,b,fx)
    if smooth:
        for poly in o.data.polygons[:-2]:poly.use_smooth=True
    return o
def cyl(p,t,h,m,r=(0,0,0),b=0,n=16,fx=0):
    return lathe(p,[(-h/2,t),(h/2,t)],m,r,n,b,'Drum',fx,True)
def sphere(p,d,m,r=(0,0,0),n=16,fx=0):
    a,b,c=d
    return lathe(p,[(c*sin(t),a*cos(t),b*cos(t)) for t in [pi*(i/(n//2)-.5)*.995 for i in range(n//2+1)]],m,r,n,0,'Dome',fx,True)
def rod(a,b,w,m,n=10,fx=0):
    a,b=Vector(a),Vector(b)
    return cyl((a+b)*.5,w,(b-a).length,m,(b-a).to_track_quat('Z','Y').to_matrix().to_4x4(),n=n,fx=fx)
def text(s,p,h,m,r=(90,0,0),thick=.005):
    data=bpy.data.curves.new(s,'FONT');data.body=s;data.font=font;data.size=h;data.align_x='CENTER';data.align_y='CENTER';data.extrude=thick;data.resolution_u=4
    return obj(s,data,p,m,r)
def arc(p,r,start,end,w,m,step=24):
    x,y,z=p
    for i in range(step):
        a=rad(start+(end-start)*(i+.5)/step)
        box((x+r*cos(a),y+r*sin(a),z),(w,abs(rad(end-start))*r/step+.006,.009),m,r=(0,0,math.degrees(a)))
group('00 • Enamel plinth')
box((0,0,-.445),(14.28,12.28,.45),'trim',.16)
box((0,0,-.32),(14.54,12.54,.27),'blue',.115)
box((0,0,-.16),(14.56,12.56,.32),'ice',.12)
# Expansion joints and inset markers
for i in range(7):
    for j in range(6):
        box((2*i-6,2*j-5,-.024),(1.991,1.991,.07),'floor',.009)
for side in (0,90):
    place((0,-6.11,0) if not side else (7.11,0,0),side)
    size=7 if not side else 6
    for i in range(-size+1,size,2):
        box((i,-.165,-.16),(1.4,.016,.09),'steel',.007)
        for s in (-1,1):box((i+.57*s,-.177,-.16),(.12,.024,.054),'glow')
        box((i,0,.008),(1.6,.09,.016),'white')
    for i in range(-size*2+1,size*2):
        box((i*.5,.28,.018),(.03,.16 if i%2 else .085,.01),'white')
    for s in (-1,1):
        for i in range(6):box((s*(size-.36-i*.24),-.18,-.16),(.124,.012,.2),'red',r=(0,-28,0))
place()
# Flight line paint
for s in [-1,1]:
    for i in range(5):
        box((s*4.12,-3.9+i*1.85,.018),(.065,1.63,.008),'white')
    for i in range(9):box((s*4.28,i-4,.02),(.07,.66,.01),'amber')
    box((s*2.84,-5.05,.018),(2.55,.06,.008),'white')
    for j in range(2):
        for i in range(3):box((s*(3.72-i*.18),-4.77+j*.17,.02),(.115,.115,.01),'white')
    for i in range(3):
        box((s*.24,-5.38+i*.31,.023),(.6,.098,.012),'amber',r=(0,0,s*31))
for i in range(4):
    arc((0,-.1,.022),3.25,i*90+7,i*90+83,.07,'white',16)
    arc((0,-.1,.024),3.12,i*90+33,i*90+57,.034,'white',6)
for y in [-4.15,-3.5,2.65,3.35,4.05]:box((0,y,.023),(.08,.38,.01),'white')
group('01 • Ribbed shell and clerestory')
for j in range(2):
    place((-7.05,0,0) if not j else (0,6.05,0),90 if not j else 0)
    L=6 if j==0 else 7
    box((0,.06,1.89),(L*2+.25,.27,3.78),'steel',.055)
    box((0,-.09,1.88),(L*2+.12,.165,3.73),'ice',.036)
    for i in range(-2*L,2*L):
        box((i*.5+.25,-.186,1.89),(.47,.032,3.72),'panel',.01)
    box((0,-.22,.49),(L*2,.12,.94),'blue',.025)
    box((0,-.221,1.12),(L*2,.055,.095),'red')
    box((0,-.3,.135),(L*2,.06,.26),'trim',.026)
    box((0,.0,3.81),(L*2+.33,.57,.18),'white',.06)
    box((0,-.31,3.72),(L*2+.23,.07,.16),'blue',.02)
    for x in range(-L,L+1,2):
        box((x,-.28,1.87),(.17,.22,3.75),'steel',.02)
        box((x,-.41,1.96),(.19,.074,3.57),'ice',.015)
        box((x,-.41,.44),(.24,.15,.88),'cobalt',.02)
        box((x,-.41,1.08),(.205,.095,.14),'red',.02)
    for x in range(-L+1,L,2):
        if (not j and x not in [-5,-3,3,5]) or (j and abs(x)<4):continue
        box((x,-.26,2.97),(1.82,.12,.96),'trim',.045)
        for s in [-1,1]:
            box((x+.435*s,-.332,2.985),(.81,.035,.815),'window',.016)
            box((x+.435*s,-.355,3.23),(.79,.01,.25),'light')
            box((x+.435*s,-.36,2.9),(.81,.045,.04),'white')
        box((x,-.34,2.46),(1.83,.22,.085),'white',.02)
        box((x,-.49,3.56),(1.64,.1,.06),'glow',.025)
    x=-6 if not j else 7
    box((x,-.05,1.9),(.32,.65,3.8),'white',.055)
    box((x,-.056,1.09),(.341,.68,.32),'red',.026)
    box((x,-.05,.33),(.36,.7,.66),'blue',.033)
    for i in range(3):box((x,-.02,2.8+.125*i),(.33,.42,.058),'metal',.01)
place()
box((-6.948,5.936,1.96),(.68,.68,3.99),'white',.073)
box((-6.948,5.936,3.748),(.712,.712,.113),'blue',.012)
place((-7.05,0,0),90)
box((0,-.47,2.94),(3.88,.17,1.48),'white',.095)
box((0,-.57,2.94),(3.72,.05,1.34),'blue',.04)
text('HANGAR',(0,-.605,3.1),.68,'white')
text('E R K A M    B İ L A L    B A L',(0,-.605,2.61),.23,'ice')
for x in [-1.71,1.71]:
    for z in [2.45,3.43]:cyl((x,-.61,z),.032,.02,'light',(90,0,0))
# Segmented rolling door, guides, warning paint
place((0,6.05,0))
box((0,-.46,1.77),(6.05,.29,3.55),'trim',.07)
for i in range(16):
    box((0,-.61,.13+i*.202),(5.58,.095,.193),'blue' if i>2 else 'cobalt',.018)
for s in [-1,1]:
    box((s*2.91,-.65,1.78),(.33,.4,3.58),'white',.035)
    box((s*2.91,-.876,1.73),(.21,.045,3.35),'trim',.01)
    for i in range(9):
        box((s*2.91,-.905,.18+i*.205),(.2,.025,.102),'amber',r=(0,26*s,0))
    box((s*2.91,-.9,2.74),(.095,.05,1.03),'glow',.02)
    box((s*2.57,-.676,2.97),(.19,.08,.12),'stop',.03,fx=3)
    for x in [.42,1.3,2.18]:
        box((x*s,-.68,1.02),(.73,.11,.32),'cobalt',.05)
        box((x*s,-.75,1.02),(.59,.034,.22),'light',.03)
box((0,-.61,3.53),(6.27,.58,.37),'white',.066)
box((0,-.91,3.53),(4.8,.07,.09),'glow',.023)
text('01',(0,-.681,2.24),1.62,'white')
for s in [-1,1]:
    for y,w in [(2.24,1.18),(2.05,.76),(1.86,.35)]:box((s*(.99+w/2),-.687,y),(w,.016,.09),'ice')
# Utility pipes with elbows
for j in range(2):
    x=-4.1+j*.18
    rod((x,-.56,.2),(x,-.56,3.41),.06,'red' if j else 'sky')
    rod((x,-.56,3.41),(-6.84,-.56,3.41-j*.16),.058,'red' if j else 'sky')
    for z in [.46,1.81,3.11]:cyl((x,-.56,z),.08,.09,'trim')

# The fuselage runs along Y. All flight surfaces use closed sections.
group('02 • Kovan / airframe',1)
def body(start,end,m):
    return lathe((0,0,1.13),[(a,b,c,-d) for a,b,c,d in [start,end]],m,(-90,0,0),36,0,'Fuselage',0,True)
profile=[(-3.65,.026,.032,-.075),(-3.58,.248,.206,-.055),(-3.46,.411,.328,-.025),(-3.31,.508,.396,0),(-3.27,.523,.409,0),(-3.15,.558,.443,0),(-2.82,.601,.472,0),(-2.16,.635,.5,.02),(-1.28,.652,.52,.05),(-.42,.626,.501,.065),(.38,.535,.45,.09),(.87,.353,.343,.095),(1.08,.28,.277,.09)]
for i in range(len(profile)-1):
    body(*profile[i:i+2],'blue' if i<3 else ('red' if i==4 else 'white'))
def surface(name,sections,mat):
    # Airfoil sections (span, leading edge, trailing edge, datum, thickness)
    v=[];f=[]
    for x,y0,y1,z,h in sections:
        for a,t in [(0,0),(.045,.62),(.23,1),(.42,.92),(.94,.22),(1,0),(.88,-.27),(.27,-.53),(.054,-.44)]:
            v.append((x,y0+(y1-y0)*a,z+t*h))
    n=9
    for j in range(len(sections)-1):
        for i in range(n):
            a=n*j+i;b=n*j+(i+1)%n
            f.append((a,a+n,b+n,b))
    f.extend([tuple(range(n)),tuple(reversed(range(len(v)-n,len(v))))])
    if sections[0][0]>sections[1][0]:f=[tuple(reversed(q)) for q in f]
    return mesh(name,(0,0,0),v,f,mat,b=.012)
for s in [-1,1]:
    def wing(x):
        return (s*x,-1.5+.206*x,.54+.002*x,1.265+.049*x,.202-.026*x)
    for lo,hi,m in [(.41,1.22,'white'),(1.22,1.49,'blue'),(1.49,1.625,'cobalt'),(1.625,4,'white'),(4,4.16,'red'),(4.16,4.28,'white'),(4.28,4.84,'blue')]:
        surface('Main wing',[wing(lo),wing(hi)],m)
    surface('Wingtip',[wing(4.84),(4.97*s,-.37,.555,1.8,.08)],'blue')
    sphere((4.93*s,-.295,1.846),(.071,.122,.055),'stop' if s<0 else 'green',fx=3)
    for x in (2.37,3.93):
        rod((s*x,.21,1.347+.046*x),(s*x,.52,1.28+.047*x),.012,'steel')
    rod((s*1.78,.214,1.43),(s*3.96,.214,1.513),.011,'metal')
    for x in [2.18,3.5,3.7]:box((x*s,.494,1.305+.046*x),(.056,.22,.058),'steel',.02)
    # Twin booms and stabilizers
    lathe((s*1.78,0,1.315),[(-.87,.08),(-.69,.224),(.3,.198),(1.16,.137),(3.32,.09),(3.51,.055)],'ice',(-90,0,0),20,.008,'Boom',0,True)
    for y,m in [(1.28,'blue'),(1.44,'red'),(3.19,'blue')]:cyl((s*1.78,y,1.315),.144 if y<2 else .106,.095,m,(90,0,0))
    def fin(z):return(s*(1.78+.185*(z-1.315)),2.17+.626*(z-1.315),3.48+.19*(z-1.315),z)
    for a,b,m in [(1.27,1.56,'white'),(1.56,2.34,'blue'),(2.34,2.45,'white'),(2.45,2.64,'red')]:
        v=[]
        for z in (a,b):
            x,y0,y1,z=fin(z)
            for dx,dy in [(-.059,y0),(.059,y0),(.033,y1),(-.033,y1)]:v.append((x+dx,dy,z))
        mesh('Rudder',(0,0,0),v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,b=.018)
    text('K',(1.98*s,3.15,1.965),.54,'white',(90,0,90*s))
    # Main gear and axle
    rod((s*.39,-.22,.98),(s*1.13,.04,.282),.075,'ink')
    rod((s*.43,-.8,1.02),(s*1.13,.04,.282),.056,'metal')
    rod((s*.97,.04,.282),(s*1.32,.04,.282),.068,'steel')
    rod((s*.43,-2.77,1.14),(s*.624,-1.5,1.19),.04,'blue')
    rod((s*.624,-1.5,1.19),(s*.587,.036,1.21),.04,'blue')
surface('Elevator',[(-1.82,2.51,3.49,1.33,.115),(1.82,2.51,3.49,1.33,.115)],'white')
box((0,3.29,1.389),(3.36,.076,.024),'blue',.008)
for x,y,size in [(-1.23,.04,.269),(1.23,.04,.269),(0,-2.74,.211)]:
    z=size+.024
    cyl((x,y,z),size,.184,'tire',(0,90,0),.052,24)
    for s in [-1,1]:
        cyl((x+s*.091,y,z),size*.53,.026,'steel',(0,90,0),.01)
        cyl((x+s*.109,y,z),size*.29,.03,'ink',(0,90,0))
    for s in [-1,1]:box((x,y+s*size,.093),(.33,.14,.15),'amber',.02)
rod((0,-2.5,.92),(0,-2.74,.235),.056,'trim')
rod((.112,-2.68,.56),(.112,-2.74,.235),.035,'metal')
# Belly camera gimbal and lens
cyl((0,-1.72,.613),.28,.25,'trim',b=.032)
sphere((0,-1.72,.459),(.284,.284,.26),'ice')
for y,t,m in [(-1.968,.18,'ink'),(-2.013,.133,'metal'),(-2.052,.107,'glass')]:cyl((0,y,.44),t,.052,m,(90,0,0))
# Dark glazed avionics fairing
lathe((0,0,1.48),[(-2.98,.033,.024,.015),(-2.74,.343,.215,0),(-2.28,.49,.359,-.04),(-1.81,.529,.414,-.045),(-1.32,.493,.359,-.035),(-.84,.378,.231,-.02),(-.59,.23,.156,0)],'glass',(-90,0,0),36,0,'Canopy',0,True)
for y,w,h in [(-2.23,.499,.377),(-1.18,.478,.347)]:
    lathe((0,y,1.51),[(-.038,w,h),(.038,w,h)],'trim',(-90,0,0),32)
cyl((0,-.35,1.69),.169,.067,'steel',b=.018)
sphere((0,-.35,1.724),(.15,.15,.074),'stop',fx=3)
rod((0,.211,1.56),(0,.4,2.035),.028,'ink')
# Pusher assembly, spinning around Y at z 1.22
for y,t,m in [(1.08,.304,'blue'),(1.19,.268,'trim'),(1.31,.19,'metal'),(1.41,.12,'red')]:
    cyl((0,y,1.22),t,.129,m,(90,0,0),.025,24)
for i in range(3):
    a=i*120+20
    for d,w,m in [(.515,.86,'ink'),(.965,.12,'red'),(1.069,.093,'snow')]:
        box((sin(rad(a))*d,1.273,1.22+cos(rad(a))*d),(.136,.054,w),m,.026,(0,a,0),'Propeller',1)
# Stencilled registrations
text('EB-01',(2.832,-.36,1.581),.52,'cobalt',(4,-2,0))
for j in range(3):
    box((-2.84+(j-1)*.292,-.459,1.597),(.184,.598-.12*j,.033),'blue' if j<2 else 'red',.008,(6,2,24))

def bench(w,accent,wood=False):
    box((0,0,1.01),(w,1.23,.128),'wood' if wood else 'white',.044)
    for x in [w/2-.4,-w/2+.4]:
        box((x,0,.52),(.737,1.065,.914),accent,.048)
        box((x,0,.103),(.692,.994,.155),'ink',.026)
        for i in range(3):
            box((x,-.55,.295+i*.242),(.657,.047,.21),'blue' if accent=='cobalt' else 'red',.012)
            box((x,-.592,.337+i*.242),(.345,.06,.035),'ice',.01)
def monitor(x,y,z,w,img):
    box((x,y,z+.033),(.46,.33,.064),'trim',.028)
    rod((x,y,z),(x,y,z+.5),.068,'metal')
    z+=w*.305+.186
    box((x,y,z),(w,.128,w*.627),'ink',.053)
    box((x,y-.07,z),(w-.1,.016,w*.60-.07),'white',fx=img,nm='Display')
    box((x,y-.071,z-w*.299),(.053,.012,.02),'led')
def keyboard(x):
    box((x,-.32,1.108),(.86,.274,.066),'trim',.02)
    for i in range(4):box((x,-.407+i*.062,1.144),(.779,.02,.01),'steel')
    sphere((x+.63,-.32,1.095),(.083,.121,.064),'white')
def stool(x,y):
    for i in range(4):
        a=i*pi*.5
        rod((x+cos(a)*.297,y+sin(a)*.297,.081),(x,y,.288),.036,'ink')
        sphere((x+cos(a)*.297,y+sin(a)*.297,.083),(.079,)*3,'trim',n=8)
    cyl((x,y,.452),.069,.341,'steel')
    cyl((x,y,.64),.366,.162,'blue',b=.042,n=24)
    rod((x,y-.297,.6),(x,y-.44,1.07),.042,'trim')
    box((x,y-.405,1.081),(.692,.163,.586),'cobalt',.077,r=(12,0,0))
    box((x,y-.485,1.241),(.3,.036,.061),'ice',.018,r=(12,0,0))
def can(x,y,z,m):
    cyl((x,y,z+.156),.126,.312,m,b=.026)
    cyl((x,y,z+.313),.1,.01,'ink')
def plant(x,y,z):
    lathe((x,y,z),[(0,.156),(.31,.206),(.36,.208)],'white',n=12)
    for i in range(7):
        a=i*137;t=rad(a);d=.126 if i%2 else .17
        sphere((x+d*sin(t),y-d*cos(t),z+.54+i*.02),(.09,.068,.333),'green' if i%2 else 'leaf',(25+4*i,0,a),10)
def cone(x,y):
    box((x,y,.062),(.47,.47,.105),'trim',.033,r=(0,0,16))
    for a,b,m in [(.11,.312,'red'),(.312,.455,'snow'),(.455,.697,'red')]:
        lathe((x,y,0),[(a,.21-.244*a),(b,.21-.244*b)],m,n=16)
def crate(x,y,z,w,m):
    box((x,y,z+.347),(w,.84,.664),m,.065)
    box((x,y,z+.657),(w+.047,.882,.174),m,.04)
    for i in (-1,1):
        for j in (-1,1):
            box((x+i*(w*.5-.105),y+.426*j,z+.406),(.104,.032,.642),'trim',.008)
            box((x+i*(w*.5-.105),y+.431*j,z+.582),(.077,.04,.109),'ice')
    box((x,y-.431,z+.387),(.364,.044,.158),'white',.018)
    box((x,y-.456,z+.38),(.24,.011,.056),'metal')
    box((x+w*.5,y,z+.4),(.047,.31,.127),'ink',.025)
group('03 • ZekPen’s / maker desk',2)
place((-5.98,-2.48,0),90)
bench(3.69,'cobalt',True);monitor(-.21,.277,1.078,1.657,10);keyboard(-.24);stool(-.57,-1.242)
plant(-1.48,.288,1.08)
can(.992,.265,1.077,'red')
for i in range(5):
    rod((.99,.26,1.259),(.817+i*.094,.257-.1*(i%2),1.74+.146*(i%2)),.027,['amber','sky','ink','sand','green'][i])
box((1.182,-.26,1.12),(.996,.414,.079),'oak',.024)
for i in range(3):
    y=-.387+i*.118
    rod((.817,y,1.193),(1.456,y,1.193),.044,['amber','ink','red'][i])
    rod((1.394,y,1.193),(1.553,y,1.193),.046,'sun')
# Lamp
rod((-1.125,.345,1.09),(-1.407,.356,1.915),.034,'ink')
rod((-1.407,.356,1.915),(-.983,.272,2.217),.031,'ink')
lathe((-.95,.273,2.158),[(-.124,.207),(.125,.085)],'amber',r=(0,-22,0))
group('04 • FilmLocate / camera bay',3)
place((-5.96,2.66,0),90)
bench(3.29,'ruby');monitor(.352,.273,1.078,1.849,11);keyboard(.26)
# Clapper
box((-1,-.164,1.483),(.95,.13,.788),'ink',.034)
for z in [1.344,1.554]:box((-1,-.231,z),(.84,.014,.025),'white')
for a in [0,19]:
    for i in range(8):
        box((-1.437+.124*i*cos(rad(a)),-.17,1.847+.124*i*sin(rad(a))),(.122,.165,.139),'ice' if i%2 else 'black',.014,(0,-a,0))
place((-4.34,3.76,0),41)
for i in range(3):
    a=i*2*pi/3
    rod((0,0,1.43),(.513*cos(a),.513*sin(a),.064),.05,'ink')
    cyl((.513*cos(a),.513*sin(a),.065),.068,.11,'tire')
box((0,0,1.619),(.69,.76,.53),'trim',.084)
for y,r,m in [(-.414,.218,'black'),(-.58,.26,'ink'),(-.69,.228,'metal'),(-.73,.197,'glass')]:
    cyl((0,y,1.622),r,.13,m,(90,0,0),.019,24)
for y in [-.227,.293]:
    cyl((0,y,2),.251,.366,'black',(0,90,0),.021,24)
    for s in [-1,1]:
        cyl((.19*s,y,2),.17,.02,'metal',(0,90,0))
        cyl((.207*s,y,2),.066,.022,'black',(0,90,0))
group('05 • Çözüm / audio bench',4)
place((4.957,4.935,0))
bench(3.567,'cobalt');monitor(-.65,.245,1.078,1.712,12);keyboard(-.718)
box((1,0,1.137),(.661,.567,.103),'trim',.036)
rod((1,0,1.174),(1,0,2.288),.051,'metal')
for i in range(16):
    def hp(i):return(1+.45*cos(pi*i/16),0,1.887+.47*sin(pi*i/16))
    rod(hp(i),hp(i+1),.079,'red')
for s in (-1,1):
    for d,m in [(.456,'red'),(.344,'ink')]:
        cyl((1+s*d,0,1.799),.254,.16,m,(0,90,0),.056,24)
    cyl((1+s*.554,0,1.799),.13,.04,'white',(0,90,0),.013)
place((5.986,2.848,0),-24)
stool(0,0)
group('06 • ÇiPOS / till',5)
place((5.538,-2.249,0),26)
bench(2.367,'ruby')
monitor(-.359,.22,1.078,1.193,13)
box((.679,.137,1.331),(.531,.58,.49),'ink',.08)
box((.679,.085,1.57),(.404,.054,.026),'black')
box((.679,.112,1.702),(.336,.02,.282),'white',r=(-12,0,0))
for i in range(5):box((.679,.075+i*.008,1.621+.04*i),(.228,.023,.012),'metal')
box((-.351,-.248,1.127),(1,.452,.091),'trim',.023)
for i in range(6):
    for j in range(3):box((-.716+i*.14,-.359+.116*j,1.178),(.113,.086,.034),'green' if i==5 else 'ice',.008)
sphere((.613,-.381,1.151),(.145,.182,.082),'tire')
group('07 • Ground support')
place((-5.451,-4.954,0),10)
crate(0,0,0,1.582,'blue');crate(.2,0,.75,1.139,'amber')
place()
for x,y in [(-3.434,-4.648),(3.477,-4.667),(4.37,3.364),(-3.34,2.68)]:cone(x,y)
crate(-2.751,4.22,0,1.074,'amber')
crate(5.791,.361,0,1.361,'blue')
crate(5.874,1.33,0,1.354,'steel')
crate(5.724,.914,.75,1.263,'blue')
# Portable extinguisher
for x,y in [(-6.37,-.16),(3.329,4.364)]:
    cyl((x,y,.501),.181,.966,'red',b=.075)
    cyl((x,y,.537),.184,.259,'white')
    cyl((x,y,1.032),.073,.131,'ink')
    box((x+.058,y,1.11),(.241,.079,.083),'ink',.016)
    rod((x+.104,y,1.109),(x+.255,y,.383),.034,'ink')
# Studio, default orthographic view
group('08 • Studio')
def aim(o):
    o.rotation_euler=(Vector((0,0,1.59))-o.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.cameras.new('Isometric');cam.type='ORTHO';cam.ortho_scale=20.75
o=bpy.data.objects.new('Isometric',cam);coll.objects.link(o);o.location=(18,-18,16.7);aim(o);sc.camera=o
for p,size,energy in [((-3,-6,14),8,2200),((10,3,9),8,1400),((-6,5,8),6,1000)]:
    light=bpy.data.lights.new('Softbox','AREA');light.energy=energy;light.shape='DISK';light.size=size
    o=bpy.data.objects.new('Softbox',light);coll.objects.link(o);o.location=p;aim(o)
sc.world=bpy.data.worlds.new('Daylight');sc.world.color=(.55,.66,.87)
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=True
sc.render.film_transparent=True;sc.render.resolution_x=1560;sc.render.resolution_y=1200
sc.render.image_settings.file_format='PNG';sc.render.filepath=str(out/'studio.png')
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
bpy.context.preferences.filepaths.save_version=0
# Embed the portfolio screens and leave the file framed for editing.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='MATERIAL'
for ob in list(sc.objects):
    if ob.get('fx',0)<10:continue
    filename=['zekpens.jpg','film.jpg','cozum.jpg','cipos.png'][ob['fx']-10]
    image=bpy.data.images.load(str(root/'public'/'assets'/filename))
    mat=mats['white'].copy();mat.name='Monitor • '+filename
    ob.data.materials[0]=mat
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image;tex.location=(-620,150)
    mat.node_tree.links.new(tex.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    uv=ob.data.uv_layers.new()
    sx,_,sz=ob.data.vertices[6].co
    for loop in ob.data.loops:
        x,_,z=ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(x/(2*sx)+.5,z/(2*sz)+.5)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Hangar-01.blend'),compress=True)
# Per corner records preserve sharp edges and split normals.
deps=bpy.context.evaluated_depsgraph_get()
with (out/'mesh.raw').open('wb') as f:
    for o in sc.objects:
        if o.type not in ('MESH','FONT'):continue
        ob=o.evaluated_get(deps); data=ob.to_mesh()
        data.calc_loop_triangles()
        mx=o.matrix_world;rot=mx.to_3x3()
        col=bytes.fromhex(colors['white' if o['fx']>=10 else o.data.materials[0].name])
        pts=[mx@v.co for v in data.vertices]
        ns=[rot@n.vector for n in data.corner_normals]
        fx=o['fx']
        x0,x1,y0,y1,z0,z1=[fn(v[i] for v in pts) for i in range(3) for fn in [min,max]]
        for tri in data.loop_triangles:
            for j,k in zip(tri.vertices,tri.loops):
                v=pts[j];n=ns[k]
                uv=(0.,0.)
                if fx>=10:uv=((v[1]-y0)/(y1-y0) if fx<=11 else (v[0]-x0)/(x1-x0),1-(v[2]-z0)/(z1-z0))
                f.write(struct.pack('<8f3sBBBxx',*v,*n,*uv,col,o['station'],fx,0))
        ob.to_mesh_clear()
print('Exported',len(sc.objects),'objects',flush=True)
if '--studio' in sys.argv:bpy.ops.render.render(write_still=True)
sys.stdout.flush()
os._exit(0)
