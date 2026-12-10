# Printable Dias caravel (caravela latina), derived from tools/ship.mjs.
# Units while building: metres, Y up, +X = bow, Z = beam. Exported in mm, Z up.
import numpy as np, math, sys, os
from functools import reduce
from manifold3d import Manifold, Mesh, CrossSection
import trimesh

L, B, keelY, waterY = 22, 3.4, 0, 1.9
def sheer(t): return 3.3 + 1.6*(1-t)**3 + 0.6*t**4
def halfBeam(t):
    s = math.sin(math.pi*min(1, max(0, 0.08 + t*0.95)))
    return B*max(s,0)**0.55*((1-(t-0.85)*2.2) if t > 0.85 else 1)
def keelAt(t): return keelY + 0.9*(max(0, t-0.8)/0.2)**2 + 0.6*(max(0, 0.12-t)/0.12)**2
X = lambda t: t*L - L/2
T_ = lambda x: (x + L/2)/L

def from_mesh(V, F):
    V = np.asarray(V, np.float32); F = np.asarray(F, np.uint32)
    vol = np.einsum('ij,ij->i', V[F[:,0]], np.cross(V[F[:,1]], V[F[:,2]])).sum()
    if vol < 0: F = F[:, ::-1].copy()
    m = Manifold(Mesh(vert_properties=V, tri_verts=F))
    assert m.status().name == 'NoError', m.status()
    return m

def loft(sections):
    """sections: list of (N,3) closed rings with equal N. Returns a closed solid."""
    S = len(sections); N = len(sections[0]); V = np.concatenate(sections); F = []
    for i in range(S-1):
        for j in range(N):
            a = i*N+j; b = i*N+(j+1) % N; c = a+N; d = b+N
            F += [[a, b, d], [a, d, c]]
    for k, (ring, flip) in enumerate([(0, True), (S-1, False)]):
        cen = len(V); V = np.vstack([V, sections[ring].mean(0)])
        for j in range(N):
            a = ring*N+j; b = ring*N+(j+1) % N
            F.append([cen, b, a] if flip else [cen, a, b])
    return from_mesh(V, F)

def section(t, inset=0.0, ybot=None, ytop=None, NV=24):
    """Hull cross-section ring at station t (both sides). inset shrinks the half-width."""
    x = X(t); k = keelAt(t); top = sheer(t); hb = halfBeam(t)
    pts = []
    y0 = k if ybot is None else ybot; y1 = (top + 0.45) if ytop is None else ytop
    ys = np.linspace(y0, y1, NV+1)
    def w(y):
        s = min(1.0, (y-k)/(top-k)) if top > k else 1
        s = max(s, 0)
        ww = hb*max(0, 1-(1-s)**2.6)**0.5*(1-0.06*s*s)
        return max(0.05, ww - inset)
    right = [(x, y, w(y)) for y in ys]
    left = [(x, y, -w(y)) for y in ys[::-1]]
    return np.array(right + left, float)

def box(w, h, d, x, y, z): return Manifold.cube([w, h, d], True).translate([x, y, z])
def rod(a, b, r, seg=16):
    a = np.array(a, float); b = np.array(b, float); d = b-a; Ln = np.linalg.norm(d); z = d/Ln
    tmp = np.array([1, 0, 0]) if abs(z[0]) < 0.9 else np.array([0, 1, 0])
    xax = np.cross(tmp, z); xax /= np.linalg.norm(xax); yax = np.cross(z, xax)
    M = np.column_stack([xax, yax, z, a])
    return Manifold.cylinder(Ln, r, r, seg).transform(M)
def vcyl(r0, r1, h, x, y0, z, seg=24):  # vertical (Y) cylinder from y0 up, radius r0 bottom r1 top
    return rod([x, y0, z], [x, y0+h, z], 1, seg) if False else \
        Manifold.cylinder(h, r0, r1, seg).transform(np.array([[1,0,0,x],[0,0,1,y0],[0,-1,0,z]], float))
def union(ms): return reduce(lambda a, b: a + b, ms)

def prism(poly2d, z0, z1):  # polygon in XY (ship coords x,y), extruded along ship Z
    cs = CrossSection([np.array(poly2d, float)])
    if cs.area() < 0: cs = CrossSection([np.array(poly2d[::-1], float)])
    return cs.extrude(z1-z0).translate([0, 0, z0])

# ---------- hull ----------
NS = 90
ts = [i/NS for i in range(NS+1)]
hull = loft([section(t) for t in ts])
hull_noRail = loft([section(t, ytop=sheer(t)) for t in ts])

deckY = sheer(0.55)-0.25
scX0, scX1 = -L/2+0.1, -L/2+5.2; scY = sheer(0.12)+0.1
# stern castle block (raised quarterdeck with solid rail)
cast_pts = [(x, 0.93*halfBeam(T_(x))) for x in np.linspace(scX0, scX1, 30)]
cast_plan = [(x, z) for x, z in cast_pts] + [(x, -z) for x, z in cast_pts[::-1]]
def plan_solid(plan, y0, y1):  # plan polygon in (x,z), extruded in Y
    cs = CrossSection([np.array(plan, float)])
    if cs.area() < 0: cs = CrossSection([np.array(plan[::-1], float)])
    # extrude along Z then rotate so extrusion is along +Y and plan y-> -z
    return cs.extrude(y1-y0).transform(np.array([[1,0,0,0],[0,0,1,y0],[0,-1,0,0]], float))
castle = plan_solid(cast_plan, 3.6, scY+0.7)
# cavities: castle deck and waist deck, leaving 0.2 m bulwarks
cav_c_pts = [(x, 0.93*halfBeam(T_(x))-0.22) for x in np.linspace(scX0+0.22, scX1-0.12, 30)]
cav_castle = plan_solid([(x, z) for x, z in cav_c_pts] + [(x, -z) for x, z in cav_c_pts[::-1]], scY, 9)
wt = [t for t in np.linspace(T_(scX1+0.12), 0.93, 50)]
cav_waist = loft([section(t, inset=0.22, ybot=deckY, ytop=7) for t in wt])
body = (hull + castle) - cav_castle - cav_waist

parts = [body]
# wales: two raised timber bands along each side (good for painting)
for u0, u1 in [(0.28, 0.36), (0.66, 0.74)]:
    wl_ts = np.linspace(0.005, 0.97, 80)
    parts.append(loft([section(t, inset=-0.07, ybot=waterY+(sheer(t)-waterY)*u0, ytop=waterY+(sheer(t)-waterY)*u1, NV=4) for t in wl_ts]))
# stem post (curved) and sternpost, rudder
stem = [(L/2-1.2, 0.75), (L/2-0.2, 0.95), (L/2+0.15, 2.2), (L/2+0.35, 3.6), (L/2+0.55, 4.6)]
for (x0, y0), (x1, y1) in zip(stem, stem[1:]):
    parts.append(rod([x0, y0, 0], [x1, y1, 0], 0.16)); parts.append(Manifold.sphere(0.16, 16).translate([x1, y1, 0]))
parts.append(box(0.25, sheer(0)-keelAt(0)+0.4, 0.25, -L/2-0.05, (sheer(0)+keelAt(0))/2, 0))
parts.append(box(0.9, 3.4, 0.22, -L/2-0.55, keelAt(0)+1.75, 0))
parts.append(box(0.6, 0.6, 0.22, -L/2-0.3, keelAt(0)+1.75+1.4, 0))  # tie rudder to sternpost
# deck furniture
dY = deckY
parts.append(vcyl(0.3, 0.3, 0.75, -1.5, dY-0.05, 0))                     # capstan
for x, z in [(2.0, 0.7), (2.0, -0.7), (2.7, 0.7), (2.7, -0.7), (-3.2, 1.0)]:  # water casks
    parts.append(vcyl(0.3, 0.3, 0.8, x, dY-0.05, z))
boat = (Manifold.sphere(1, 32).scale([2.0, 0.45, 0.7]) ^ box(5, 1, 2, 0, -0.5, 0)).translate([5.4, dY+0.5, 0])
parts.append(boat)
# masts, yards and lateen sails (alternate sides so the sails don't fuse together)
masts = [dict(x=3.6, h=17, yard=20, side=1), dict(x=-1.4, h=14, yard=16, side=-1), dict(x=-6.3, h=11, yard=11, side=1)]
SAIL_T, SAIL_Z, YARD_Z, YARD_R = 0.17, 0.5, 0.38, 0.14
def pattee(a, w0, w1):
    return [(-w1, a), (w1, a), (w0, w0), (a, w1), (a, -w1), (w0, -w0), (w1, -a), (-w1, -a), (-w0, -w0), (-a, -w1), (-a, w1), (-w0, w0)]
sails = []
for m in masts:
    mx, h, yl, sd = m['x'], m['h'], m['yard'], m['side']
    base = keelAt(T_(mx))+0.4; top = base+h-0.6
    parts.append(vcyl(0.32, 0.2, h, mx, base, 0))
    parts.append(vcyl(0.26, 0.22, 0.45, mx, base+h-0.1, 0))                   # masthead
    T = (mx+yl*0.55, top-yl*0.62); P = (mx-yl*0.45, top+yl*0.22); C = (mx-yl*0.25, T[1]-0.2)
    z = sd*SAIL_Z; yz = sd*YARD_Z
    parts.append(rod([T[0], T[1], yz], [P[0], P[1], yz], YARD_R))
    parts.append(box(0.35, 0.5, YARD_Z+0.1, mx, top, sd*(YARD_Z/2)))        # parrel: yard to mast
    sail = prism([T, P, C], z-SAIL_T/2, z+SAIL_T/2)
    # Cross of the Order of Christ, raised 0.06 m on the outer face
    cx = (T[0]+P[0]+C[0])/3; cy = (T[1]+P[1]+C[1])/3; s = yl*0.105
    cr = [(cx+px, cy+py) for px, py in pattee(s*1.5, s*0.22, s*0.62)]
    outer = z + sd*SAIL_T/2
    sail = sail + prism(cr, min(outer, outer+sd*0.06)-0.01, max(outer, outer+sd*0.06)+0.01)
    parts.append(sail); sails.append(sail)

ship_full = union(parts) + box(L*0.86, 0.25, 0.25, -0.5, keelY+0.05, 0)  # keel
cut = box(40, 40, 20, 0, waterY+20, 0)
ship_wl = (union(parts)) ^ cut

S = 1000/150  # 1:150
def export(m, name, waterline=False):
    mm = m.translate([0, -waterY if waterline else 0, 0]).scale([S, S, S])
    mm = mm.transform(np.array([[1,0,0,0],[0,0,-1,0],[0,1,0,0]], float))  # Y-up -> Z-up
    mesh = mm.to_mesh(); V = np.array(mesh.vert_properties)[:, :3]; F = np.array(mesh.tri_verts)
    V[:, 2] -= V[:, 2].min()
    tm = trimesh.Trimesh(V, F, process=True)
    tm.export(name)
    print(os.path.basename(name), 'tris', len(F), 'watertight', tm.is_watertight, 'winding', tm.is_winding_consistent,
          'vol cm3 %.1f' % (tm.volume/1000), 'size mm', np.round(tm.extents, 1), 'bodies', len(mm.decompose()))
    return tm

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
export(ship_wl, f'{out}/dias-caravel-waterline-1-150.stl', waterline=True)
tm_full = export(ship_full, f'{out}/dias-caravel-full-hull-1-150.stl')
# display stand for the full-hull version: base plate + two cradles cut to the hull shape
hk = hull_noRail + box(L*0.86, 0.25, 0.25, -0.5, keelY+0.05, 0)
stand = box(13, 0.45, 4.2, -0.3, -0.85, 0)
for x in (-4.5, 4.0):
    stand = stand + box(0.7, 2.4, 4.2, x, 0.4, 0)
stand = stand - hk.scale([1, 1, 1.04]).translate([0, -0.05, 0])
# name plate edge chamfer-free; export stand
export(stand, f'{out}/dias-caravel-stand-1-150.stl')
