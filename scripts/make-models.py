"""Builds the hero's GLB models.  Run: Blender -b --python scripts/make-models.py"""
import bpy, bmesh, math, os, random
from mathutils import Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "models")
random.seed(7)

def mat(name, hexcol, rough=0.8, emit=0.0, metal=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    lin = [((int(hexcol[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4)] + [1]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = lin
        b.inputs["Emission Strength"].default_value = emit
    return m

def snow(): return mat("snow", "eef3fb", 0.62)

def obj(name, bm, m, parent=None, smooth=False, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler, o.parent = loc, rot, parent
    return o

def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.parent, o.location = parent, loc
    return o

def box(p, m, size, loc, rot=(0, 0, 0), bevel=0.02, name="box"):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    return obj(name, bm, m, p, loc=loc, rot=rot)

def cone(p, m, r1, r2, h, loc, seg=16, rot=(0, 0, 0), name="cone", smooth=False, jag=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)
    if jag:
        for i, v in enumerate(v for v in bm.verts if v.co.z < 0):
            f = 1 + (jag if i % 2 else -jag) + random.uniform(-jag, jag) / 2
            v.co.x *= f; v.co.y *= f; v.co.z += random.uniform(-jag, jag) * h * 0.4
    return obj(name, bm, m, p, smooth, loc, rot)

def blob(p, m, r, loc, scale=(1, 1, 1), sub=2, rough=0.0, freq=2.0, name="blob"):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    off = Vector((random.random() * 9, random.random() * 9, random.random() * 9))
    for v in bm.verts:
        if rough: v.co *= 1 + noise.fractal(v.co * freq / r + off, 1.0, 2.0, 3) * rough
        v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
    return obj(name, bm, m, p, True, loc)

def tube(p, m, pts, radius, name="tube", taper=True):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = radius, 2, True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for i, c in enumerate(pts):
        sp.points[i].co = (*c, 1)
        sp.points[i].radius = 1 - 0.6 * i / (len(pts) - 1) if taper else 1
    tmp = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp); me.materials.append(m)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.parent = p
    return o

def slope(p, m, w, run, rise, z, side, thick, name, lumpy=0.0):
    """One roof plane, ridge along X. side=-1 is the front."""
    bm = bmesh.new(); nx, ny = 36, 14
    grid = []
    for j in range(ny + 1):
        t = j / ny
        row = []
        for i in range(nx + 1):
            x = (i / nx - 0.5) * w
            y, zz = side * run * t, z + rise * (1 - t)
            if lumpy:
                zz += noise.noise(Vector((x * 2.3, y * 2.3, side))) * lumpy
                if j == ny: zz -= abs(noise.noise(Vector((x * 4, side, 0)))) * 0.16
            row.append(bm.verts.new((x, y, zz)))
        grid.append(row)
    for j in range(ny):
        for i in range(nx):
            f = [grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]]
            bm.faces.new(f if side < 0 else f[::-1])
    bm.normal_update()
    ex = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    bmesh.ops.translate(bm, vec=(0, 0, thick), verts=[v for v in ex["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm, m, p, bool(lumpy))

def house(i, wall, trim, w, h, d, rise):
    root = empty(f"house_{i}")
    wm, tm = mat(f"wall{i}", wall), mat(f"trim{i}", trim)
    dark, stone = mat("wood", "3b2418"), mat("stone", "5d5a5c", 0.95)
    glow, gold = mat("glow", "ffb45a", 0.4, emit=2.2), mat("brass", "caa14a", 0.3, metal=1)
    fy = -d / 2
    box(root, stone, (w + 0.14, d + 0.14, 0.3), (0, 0, 0.15))
    n = int(h / 0.17)                                   # clapboard siding
    for k in range(n):
        box(root, wm, (w + (0.04 if k % 2 else 0), d + (0.04 if k % 2 else 0), h / n * 0.97), (0, 0, 0.3 + h / n * (k + 0.5)), bevel=0.012)
    top = 0.3 + h
    bm = bmesh.new()                                    # gable prism
    pts = [(-d/2, 0), (d/2, 0), (0, rise)]
    a = [bm.verts.new((-w/2, y, z)) for y, z in pts]; b = [bm.verts.new((w/2, y, z)) for y, z in pts]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for k in range(3): bm.faces.new((a[k], b[k], b[(k+1) % 3], a[(k+1) % 3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj("gable", bm, wm, root, loc=(0, 0, top))
    run, drop = d / 2 + 0.32, rise * (d / 2 + 0.32) / (d / 2)
    for s in (-1, 1):
        slope(root, dark, w + 0.5, run, drop, top + rise - drop + 0.02, s, 0.08, "roof")
        slope(root, snow(), w + 0.54, run * 1.02, drop * 1.02, top + rise - drop * 1.02 + 0.11, s, 0.14, "roofsnow", lumpy=0.06)
    tube(root, snow(), [(x / 8 * (w + 0.5) - (w + 0.5) / 2, 0, top + rise + 0.22 + random.uniform(-.02, .02)) for x in range(9)], 0.11, "ridge", False)
    ice = mat("ice", "cfe6ff", 0.12)
    for k in range(int(w * 9)):                          # icicles along the eave
        x = -w / 2 - 0.2 + k / (w * 9) * (w + 0.4) + random.uniform(-.03, .03)
        L = random.uniform(0.06, 0.26)
        cone(root, ice, 0.001, 0.022, L, (x, -run, top + rise - drop + 0.04 - L / 2), seg=6)
    cx = w * 0.27                                        # chimney
    brick = mat("brick", "7c3b30", 0.9)
    for k in range(9):
        box(root, brick, (0.34, 0.34, 0.105), (cx, d * 0.2, top + rise * 0.35 + k * 0.11), bevel=0.012)
    blob(root, snow(), 0.22, (cx, d * 0.2, top + rise * 0.35 + 1.01), (1, 1, 0.42), 3, 0.12)
    empty(f"smoke_{i}", root, (cx, d * 0.2, top + rise * 0.35 + 1.15))

    def window(x, z, ww=0.52, wh=0.62):
        box(root, glow, (ww, 0.04, wh), (x, fy - 0.035, z), bevel=0)
        for dx in (-ww/2, 0, ww/2): box(root, tm, (0.05 if dx else 0.028, 0.07, wh + 0.05), (x + dx, fy - 0.06, z), bevel=0.008)
        for dz in (-wh/2, 0, wh/2): box(root, tm, (ww + 0.05, 0.07, 0.05 if dz else 0.028), (x, fy - 0.06, z + dz), bevel=0.008)
        box(root, tm, (ww + 0.16, 0.16, 0.06), (x, fy - 0.09, z - wh/2 - 0.04))
        tube(root, snow(), [(x - ww/2 - .05, fy - .11, z - wh/2 + .02), (x, fy - .12, z - wh/2 + .045), (x + ww/2 + .05, fy - .11, z - wh/2 + .02)], 0.04, "sill", False)
    door_h = min(1.15, h * 0.75)
    box(root, dark, (0.56, 0.09, door_h), (0, fy - 0.05, 0.3 + door_h / 2))
    for dx in (-0.31, 0.31): box(root, tm, (0.07, 0.11, door_h + 0.06), (dx, fy - 0.06, 0.3 + door_h / 2))
    box(root, tm, (0.72, 0.13, 0.09), (0, fy - 0.07, 0.3 + door_h + 0.05))
    blob(root, gold, 0.035, (0.17, fy - 0.12, 0.3 + door_h * 0.48))
    box(root, stone, (0.95, 0.42, 0.13), (0, fy - 0.24, 0.07))
    pine, berry = mat("wreath", "1f5a38", 0.9), mat("berry", "c0182c", 0.35)
    wz = 0.3 + door_h * 0.74
    for k in range(34):
        a = k / 34 * math.tau
        blob(root, pine, 0.055, (math.cos(a) * 0.17 + random.uniform(-.012, .012), fy - 0.12, wz + math.sin(a) * 0.17), sub=1, rough=0.5)
    for a in (4.2, 4.7, 5.2): blob(root, berry, 0.03, (math.cos(a) * 0.17, fy - 0.17, wz + math.sin(a) * 0.17))
    for x in (-w * 0.31, w * 0.31): window(x, 0.3 + h * 0.5)
    if h > 1.9: window(0, top - 0.02 + rise * 0.28, 0.4, 0.42)
    empty(f"sign_{i}", root, (0, fy - 0.3, -0.05))
    # string lights under the front eave
    wire = mat("wire", "14221a", 0.6)
    z0, y0 = top + rise - drop - 0.02, -run + 0.03
    pts = [(-w/2 - .25 + t / 30 * (w + .5), y0, z0 - abs(math.sin(t / 30 * math.pi * 4)) * 0.11) for t in range(31)]
    tube(root, wire, pts, 0.008, "wire", False)
    cols = [("red", "ff3b30"), ("amber", "ffc24d"), ("green", "3ddc84"), ("blue", "5aa9ff")]
    for k, c in enumerate(pts[1::2]):
        n_, hx = cols[k % 4]
        blob(root, mat("bulb_" + n_, hx, 0.3, emit=3), 0.035, (c[0], c[1], c[2] - 0.05), (1, 1, 1.5), 1)

def tree():
    root = empty("tree")
    needles, bark = mat("needle", "1d4a33", 0.92), mat("bark", "3a2517", 0.95)
    cone(root, bark, 0.16, 0.11, 0.6, (0, 0, 0.3), 10)
    for k in range(7):
        r, z = 1.05 - k * 0.135, 0.65 + k * 0.36
        cone(root, needles, r, 0.02, 0.72, (0, 0, z), 30, rot=(0, 0, k * 1.1), jag=0.14)
        cone(root, snow(), r * 0.62, 0.02, 0.4, (0, 0, z + 0.2), 30, rot=(0, 0, k * 2.3), jag=0.2)

def lamp():
    root = empty("lamp")
    iron, glow = mat("iron", "14161b", 0.4, metal=0.8), mat("glow", "ffb45a", 0.4, emit=2.2)
    cone(root, iron, 0.13, 0.09, 0.2, (0, 0, 0.1), 12)
    cone(root, iron, 0.05, 0.035, 1.9, (0, 0, 1.15), 10)
    box(root, glow, (0.22, 0.22, 0.3), (0, 0, 2.25))
    for x in (-.12, .12):
        for y in (-.12, .12): box(root, iron, (0.03, 0.03, 0.34), (x, y, 2.25), bevel=0)
    cone(root, iron, 0.24, 0.02, 0.18, (0, 0, 2.51), 4, rot=(0, 0, math.pi / 4))
    blob(root, snow(), 0.14, (0, 0, 2.55), (1, 1, 0.45), 2, 0.2)

def snowman():
    """Original character: tall knit beanie, striped scarf, twig arms."""
    root = empty("snowman")
    s, coal = mat("snowman_snow", "f4f8ff", 0.55), mat("coal", "15151a", 0.5)
    for r, z, sq in ((0.82, 0.72, 0.92), (0.58, 1.72, 0.94), (0.42, 2.48, 0.97)):
        blob(root, s, r, (0, 0, z), (1, 1, sq), 6, 0.045, 1.6)
    for x in (-0.14, 0.14): blob(root, coal, 0.052, (x, -0.385, 2.58), sub=2, rough=0.25)
    for k in range(6):
        a = math.radians(-130 + k * 16)
        blob(root, coal, 0.027, (math.cos(a) * 0.2, -0.385 - 0.012 * (1 - abs(k - 2.5) / 2.5), 2.45 + math.sin(a) * 0.14 + 0.02), sub=1, rough=0.3)
    carrot = mat("carrot", "e2701d", 0.65)
    cone(root, carrot, 0.075, 0.006, 0.5, (0, -0.62, 2.47), 24, rot=(math.radians(94), 0, 0), smooth=True)
    for k in range(5):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.066 - k * 0.011, minor_radius=0.004, location=(0, -0.46 - k * 0.075, 2.47 - 0.006 * k), rotation=(math.pi / 2, 0, 0))
        o = bpy.context.object; o.data.materials.append(mat("carrot_ridge", "b8530f", 0.7)); o.parent = root
    for z, r in ((1.78, 0.575), (1.48, 0.55), (1.16, 0.6)): blob(root, coal, 0.06, (0, -r + 0.01, z), sub=2, rough=0.2)
    red, cream = mat("scarf_red", "a5142a", 1), mat("scarf_cream", "efe4cc", 1)
    for k in range(48):                                 # wrapped scarf, striped
        a, b = k / 48 * math.tau, (k + 1) / 48 * math.tau
        tube(root, cream if k % 8 < 2 else red, [(math.cos(t) * 0.385, math.sin(t) * 0.385, 2.14 + math.sin(t) * 0.035) for t in (a, (a + b) / 2, b)], 0.09, "scarf", False)
    for k in range(9):
        box(root, cream if k % 4 == 2 else red, (0.2, 0.07, 0.1), (0.2 + k * 0.012, -0.46 - 0.14 * math.sin(min(1, k / 5) * 1.57), 2.06 - k * 0.092), rot=(-0.12, -0.1, 0.1))
    for k in range(7): box(root, red, (0.014, 0.03, 0.13), (0.23 + k * 0.028, -0.61, 1.22), bevel=0.004)
    knit, cuff = mat("knit", "1f5c46", 1), mat("knit_cuff", "efe4cc", 1)
    for k in range(13):                                 # ribbed beanie
        t = k / 12
        bpy.ops.mesh.primitive_torus_add(major_radius=max(0.03, 0.34 * math.cos(t * 1.45)), minor_radius=0.052, major_segments=48, location=(0.01 * t, 0.015 + 0.05 * t * t, 2.79 + t * 0.34))
        o = bpy.context.object; o.data.materials.append(cuff if k < 2 else knit); o.parent = root
        for p in o.data.polygons: p.use_smooth = True
    blob(root, cuff, 0.12, (0.012, 0.075, 3.2), sub=5, rough=0.2, freq=9)
    twig = mat("twig", "4a2e1c", 0.95)
    for side, name in ((-1, "arm_left"), (1, "arm_right")):
        arm = empty(name, root, (side * 0.5, 0, 1.85))
        tube(arm, twig, [(0, 0, 0), (side * 0.3, -0.02, 0.06), (side * 0.55, -0.05, 0.2), (side * 0.85, -0.06, 0.33)], 0.045)
        for dx, dz in ((0.2, 0.2), (0.23, 0.02), (0.08, 0.24)):
            tube(arm, twig, [(side * 0.74, -0.055, 0.28), (side * (0.74 + dx), -0.07, 0.28 + dz)], 0.022)

def big_tree():
    root = empty("big_tree")
    needles, bark = mat("needle", "1d5a3e", 0.9), mat("bark", "3a2517", 0.95)
    cone(root, bark, 0.34, 0.24, 1.0, (0, 0, 0.5), 14)
    tiers = 11
    R = lambda k: 2.35 - k * 0.2
    for k in range(tiers):
        z = 1.1 + k * 0.5
        cone(root, needles, R(k), 0.03, 1.05, (0, 0, z), 46, rot=(0, 0, k * 1.1), jag=0.13)
        cone(root, snow(), R(k) * 0.55, 0.02, 0.5, (0, 0, z + 0.33), 46, rot=(0, 0, k * 2.3), jag=0.22)
    colors = [("red", "e8283c"), ("gold", "f2b63c"), ("blue", "4f9dff"), ("pink", "ff7ab0")]
    for i in range(70):                                   # baubles on the boughs
        k = random.randrange(0, tiers - 1); a = i * 2.399
        n, hx = colors[i % 4]
        blob(root, mat("orn_" + n, hx, 0.18, emit=0.5, metal=0.7), random.uniform(0.09, 0.14),
             (math.cos(a) * R(k) * 0.9, math.sin(a) * R(k) * 0.9, 0.62 + k * 0.5 + random.uniform(-.05, .1)), sub=3)
    for i in range(190):                                  # fairy lights, wound up the tree
        t = i / 190; z = 0.8 + t * 5.3; r = max(0.12, 2.25 * (1 - t) ** 0.95); a = t * math.tau * 8
        blob(root, mat("bulb_warm", "ffd58a", 0.3, emit=3), 0.032, (math.cos(a) * r, math.sin(a) * r, z), sub=1)
    top = 1.1 + (tiers - 1) * 0.5 + 0.75                  # a bow, not a star
    red = mat("ribbon", "c81d3a", 0.35)
    for s in (-1, 1):
        tube(root, red, [(0, 0, top), (s * .32, 0, top + .28), (s * .46, 0, top + .02), (s * .26, 0, top - .12), (0, 0, top)], 0.075, "bow", False)
        tube(root, red, [(0, 0, top), (s * .16, -0.05, top - .34), (s * .3, -0.1, top - .7)], 0.06, "tail")
    blob(root, red, 0.11, (0, 0, top), sub=3)

def gift(i, wrap, ribbon):
    root = empty(f"gift_{i}")
    w, r = mat(f"wrap{i}", wrap, 0.45), mat(f"ribbon{i}", ribbon, 0.25, metal=0.4)
    s, h, t = 0.9, 0.66, 0.05
    for x, y, sx, sy in ((0, -1, s, t), (0, 1, s, t), (-1, 0, t, s), (1, 0, t, s)):
        box(root, w, (sx, sy, h), (x * (s - t) / 2, y * (s - t) / 2, h / 2), bevel=0.012)
    box(root, w, (s, s, t), (0, 0, t / 2))
    for x, y, sx, sy in ((0, -1, .14, .03), (0, 1, .14, .03), (-1, 0, .03, .14), (1, 0, .03, .14)):
        box(root, r, (sx, sy, h), (x * s / 2, y * s / 2, h / 2), bevel=0.006)
    box(root, mat(f"inner{i}", "ffd27a", 0.5, emit=2.5), (s - .14, s - .14, 0.02), (0, 0, h - 0.16), bevel=0)
    lid = empty(f"lid_{i}", root, (0, 0, h))
    box(lid, w, (s + .08, s + .08, 0.17), (0, 0, 0.06), bevel=0.02)
    box(lid, r, (0.15, s + .1, 0.19), (0, 0, 0.062), bevel=0.006)
    box(lid, r, (s + .1, 0.15, 0.188), (0, 0, 0.063), bevel=0.006)
    for d in (-1, 1):
        tube(lid, r, [(0, 0, .17), (d * .2, .03, .36), (d * .3, 0, .24), (d * .16, -.03, .17), (0, 0, .18)], 0.035, "loop", False)
        tube(lid, r, [(0, 0, .17), (d * .12, -.2, .18), (d * .2, -.33, .165)], 0.03, "end")
    blob(lid, r, 0.06, (0, 0, .2), sub=2)

def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), export_format="GLB", export_apply=True, export_yup=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

# ── places in the story ────────────────────────────────────────────────
def wood(): return mat("timber", "6b4327", 0.85)
def dark_wood(): return mat("timber_dark", "43291a", 0.85)
def brass(): return mat("brass", "d5ad65", 0.28, metal=1)

def lights_along(p, x0, x1, y, z, n):
    cols = [("warm", "ffd58a"), ("red", "ff4a3d"), ("warm", "ffd58a"), ("green", "3ddc84")]
    pts = [(x0 + (x1 - x0) * t / n, y, z - abs(math.sin(t / n * math.pi * 7)) * 0.14) for t in range(n + 1)]
    tube(p, mat("wire", "14221a", 0.6), pts, 0.01, "wire", False)
    for k, c in enumerate(pts[1::2]):
        nm, hx = cols[k % 4]
        blob(p, mat("bulb_" + nm, hx, 0.3, emit=3), 0.045, (c[0], c[1], c[2] - 0.06), (1, 1, 1.5), 1)

def shell(name, w, d, h, roof_back=True):
    """An open-fronted timber room with a snowy roof."""
    root = empty(name)
    for k in range(int(w / 0.42)):
        x = -w / 2 + 0.21 + k * (w - 0.42) / (int(w / 0.42) - 1)
        box(root, wood() if k % 2 else dark_wood(), (w / int(w / 0.42) - 0.015, d, 0.14), (x, 0, 0.07), bevel=0.01)
    for k in range(int(h / 0.3)):
        z = 0.14 + 0.15 + k * 0.3
        box(root, wood(), (w, 0.16, 0.285), (0, d / 2, z), bevel=0.025)
        for sx in (-1, 1): box(root, wood(), (0.16, d, 0.285), (sx * w / 2, 0, z), bevel=0.025)
    top = 0.14 + int(h / 0.3) * 0.3
    for sx in (-1, 1): box(root, dark_wood(), (0.24, 0.24, top), (sx * w / 2, -d / 2, top / 2), bevel=0.04)
    box(root, dark_wood(), (w + 0.4, 0.26, 0.24), (0, -d / 2, top), bevel=0.04)
    for side in ((-1, 1) if roof_back else (-1,)):
        run = d / 2 + 0.35
        slope(root, dark_wood(), w + 0.6, run, 1.0, top + 0.1, side, 0.1, "roof")
        slope(root, snow(), w + 0.66, run * 1.02, 1.02, top + 0.21, side, 0.16, "roofsnow", lumpy=0.07)
    lights_along(root, -w / 2, w / 2, -d / 2 - 0.16, top - 0.14, 44)
    return root, top

def workshop():
    root, top = shell("workshop", 9.4, 3.4, 4.2)
    for z in (1.05, 2.55):
        box(root, dark_wood(), (8.6, 1.0, 0.12), (0, 1.15, z), bevel=0.02)
        for x in (-3.6, -1.2, 1.2, 3.6): box(root, brass(), (0.07, 0.6, 0.07), (x, 1.34, z - 0.25), rot=(math.radians(-40), 0, 0))
    for k, x in enumerate((-4.2, -3.9, 4.0, 4.3)):          # tins and spools
        cone(root, mat(f"tin{k}", ["8f252b", "d5ad65", "173c32", "f3ebdd"][k], 0.4, metal=0.3), 0.12, 0.12, 0.32, (x, 1.3, 2.77), 18)

def desk():
    root, top = shell("desk_room", 8.0, 3.6, 3.4)
    box(root, wood(), (5.8, 1.5, 0.14), (0, 0.2, 1.05), bevel=0.04)
    for x in (-2.7, 2.7):
        for y in (-0.4, 0.8): box(root, dark_wood(), (0.14, 0.14, 0.95), (x, y, 0.55))
    T = 1.12
    def thing(n, x, y=0.1): return empty("obj_" + n, root, (x, y, T))
    o = thing("notebook", -2.2)                              # Python
    box(o, mat("leather", "173c32", 0.6), (0.62, 0.82, 0.1), (0, 0, 0.05)); box(o, mat("paper", "f3ebdd", 0.9), (0.57, 0.77, 0.03), (0.01, 0, 0.11))
    for k in range(8): box(o, mat("ink", "26343a", 0.9), (0.42 - (k % 3) * 0.08, 0.018, 0.006), (-0.02, 0.28 - k * 0.075, 0.128), bevel=0)
    tube(o, brass(), [(0.4, -0.3, 0.06), (0.5, 0.28, 0.06)], 0.025, "pen", False)
    o = thing("typewriter", -1.1)                            # Java
    body = mat("typebody", "8f252b", 0.35, metal=0.3)
    box(o, body, (0.76, 0.62, 0.2), (0, 0, 0.1), bevel=0.07); box(o, body, (0.76, 0.26, 0.18), (0, 0.18, 0.27), bevel=0.06)
    cone(o, mat("platen", "17171a", 0.5), 0.075, 0.075, 0.9, (0, 0.2, 0.42), 20, rot=(0, math.pi / 2, 0))
    box(o, mat("paper", "f3ebdd", 0.9), (0.46, 0.012, 0.36), (0, 0.27, 0.62), rot=(-0.18, 0, 0), bevel=0)
    for r in range(3):
        for c in range(8 - r % 2): cone(o, mat("keys", "f3ebdd", 0.4), 0.028, 0.028, 0.03, (-0.27 + c * 0.077 + (r % 2) * 0.038, -0.24 + r * 0.085, 0.215 + r * 0.014), 10)
    o = thing("laptop", 0.15)                                # web
    alu = mat("alu", "aab2bd", 0.3, metal=0.85)
    box(o, alu, (1.05, 0.72, 0.05), (0, -0.1, 0.025)); box(o, mat("keys_dark", "26343a", 0.6), (0.9, 0.36, 0.008), (0, -0.04, 0.054), bevel=0)
    box(o, alu, (1.05, 0.04, 0.7), (0, 0.32, 0.39), rot=(-0.22, 0, 0))
    box(o, mat("screen", "123049", 0.3, emit=0.6), (0.96, 0.01, 0.6), (0, 0.292, 0.392), rot=(-0.22, 0, 0), bevel=0)
    for k in range(6): box(o, mat("code", ["7fe0b0", "ffd58a", "8fc4ff"][k % 3], 0.5, emit=1.4), (0.5 - (k * 37 % 5) * 0.07, 0.006, 0.026), (-0.18 - (k % 2) * 0.04, 0.27 + k * 0.012 - 0.03, 0.6 - k * 0.078), rot=(-0.22, 0, 0), bevel=0)
    o = thing("orb", 1.35)                                   # AI / ML
    cone(o, brass(), 0.24, 0.16, 0.14, (0, 0, 0.07), 28)
    blob(o, mat("orb_glass", "6fc8ff", 0.05, emit=1.1, metal=0.4), 0.27, (0, 0, 0.4), sub=4)
    for k in range(24): blob(o, mat("orb_spark", "ffffff", 0.3, emit=4), 0.014, (math.cos(k * 2.4) * 0.31 * math.sin(k / 24 * math.pi), math.sin(k * 2.4) * 0.31 * math.sin(k / 24 * math.pi), 0.4 + 0.31 * math.cos(k / 24 * math.pi)), sub=1)
    o = thing("gears", 2.25)                                 # automation
    box(o, dark_wood(), (0.8, 0.3, 0.07), (0, 0, 0.035))
    for gi, (x, z, r, n) in enumerate(((-0.14, 0.36, 0.25, 14), (0.24, 0.24, 0.15, 9), (0.2, 0.58, 0.12, 8))):
        g = empty(f"gear_{gi}", o, (x, 0, z))
        cone(g, brass(), r, r, 0.09, (0, 0, 0), 32, rot=(math.pi / 2, 0, 0))
        cone(g, dark_wood(), r * 0.28, r * 0.28, 0.11, (0, 0, 0), 16, rot=(math.pi / 2, 0, 0))
        for k in range(n):
            a = k / n * math.tau
            box(g, brass(), (0.07, 0.085, 0.055), (math.cos(a) * (r + 0.02), 0, math.sin(a) * (r + 0.02)), rot=(0, -a, 0), bevel=0.008)
    mug = empty("mug", root, (-0.55, -0.35, T))              # coffee
    cone(mug, mat("mug", "f3ebdd", 0.25), 0.12, 0.13, 0.26, (0, 0, 0.13), 24); cone(mug, mat("coffee", "3a2113", 0.15), 0.11, 0.11, 0.01, (0, 0, 0.262), 24)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.075, minor_radius=0.022, location=(0.14, 0, 0.14), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object; o.data.materials.append(mat("mug", "f3ebdd", 0.25)); o.parent = mug
    lights_along(root, -3.6, 3.6, 1.7, 3.0, 36)

def gallery():
    root, top = shell("gallery", 9.4, 2.4, 4.2)
    box(root, mat("wallpaper", "173c32", 0.95), (9.1, 0.06, 3.9), (0, 1.07, 2.12), bevel=0)
    for k, (x, z) in enumerate((x, z) for z in (2.95, 1.35) for x in (-3.0, 0, 3.0)):
        f = empty(f"frame_{k}", root, (x, 1.0, z))
        for dx, dz, sx, sz in ((0, .63, 2.36, .12), (0, -.63, 2.36, .12), (-1.12, 0, .12, 1.34), (1.12, 0, .12, 1.34)):
            box(f, brass(), (sx, 0.12, sz), (dx, -0.04, dz), bevel=0.035)
        tube(root, mat("wire", "14221a", 0.6), [(x - .5, 1.0, z + .66), (x, 1.02, z + .92), (x + .5, 1.0, z + .66)], 0.008, "hang", False)

def cabin():
    root = empty("cabin")
    W, H, Y = 6.0, 3.3, -1.6
    for k in range(int(H / 0.3)):                            # log walls with a doorway
        z = 0.16 + k * 0.3
        for x0, x1 in (((-W/2, -0.8), (0.8, W/2)) if z < 2.55 else ((-W/2, W/2),)):
            cone(root, wood() if k % 2 else dark_wood(), 0.16, 0.16, x1 - x0, ((x0 + x1) / 2, Y, z), 14, rot=(0, math.pi / 2, 0))
        for sx in (-1, 1): cone(root, wood(), 0.16, 0.16, 3.4, (sx * W / 2, 0.05, z + 0.02), 14, rot=(math.pi / 2, 0, 0))
    box(root, wood(), (W, 0.2, H), (0, 1.7, H / 2))
    for k in range(14):                                      # plank floor
        box(root, wood() if k % 2 else dark_wood(), (W / 14 - 0.015, 3.2, 0.08), (-W / 2 + W / 14 * (k + 0.5), 0.05, 0.04), bevel=0.008)
    T, ty = 0.92, -0.55                                      # table just inside the door
    cone(root, mat("rug", "8f252b", 0.95), 1.05, 1.05, 0.02, (0, ty, 0.09), 40)
    cone(root, wood(), 0.62, 0.62, 0.08, (0, ty, T - 0.04), 40)
    cone(root, dark_wood(), 0.09, 0.07, T - 0.1, (0, ty, (T - 0.1) / 2 + 0.08), 16)
    cone(root, dark_wood(), 0.36, 0.16, 0.1, (0, ty, 0.13), 24)
    mug = mat("cocoa_mug", "a5222f", 0.22)
    cone(root, mat("saucer", "f3ebdd", 0.3), 0.3, 0.34, 0.035, (0, ty, T + 0.018), 36)
    cone(root, mug, 0.165, 0.19, 0.34, (0, ty, T + 0.2), 36)
    cone(root, mat("cocoa", "4a2412", 0.12), 0.165, 0.165, 0.01, (0, ty, T + 0.372), 36)
    for r, z in ((0.19, T + 0.37),):
        bpy.ops.mesh.primitive_torus_add(major_radius=r - 0.012, minor_radius=0.016, location=(0, ty, z))
        o = bpy.context.object; o.data.materials.append(mug); o.parent = root
    bpy.ops.mesh.primitive_torus_add(major_radius=0.1, minor_radius=0.03, location=(0.22, ty, T + 0.2), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object; o.data.materials.append(mug); o.parent = root
    for i, (mx, my) in enumerate(((-0.06, 0.02), (0.055, -0.045), (0.035, 0.07))):
        box(root, mat("marshmallow", "fff6ec", 0.8), (0.085, 0.085, 0.06), (mx, ty + my, T + 0.39), rot=(0.15 * i, -0.1, i * 0.8), bevel=0.022)
    empty("steam", root, (0, ty, T + 0.44))
    for s in (-1, 1):
        slope(root, dark_wood(), W + 0.8, 2.25, 1.5, H + 0.0, s, 0.12, "roof")
        slope(root, snow(), W + 0.86, 2.3, 1.53, H + 0.13, s, 0.18, "roofsnow", lumpy=0.08)
    bm = bmesh.new()
    for sx in (-W/2, W/2):
        v = [bm.verts.new((sx, y, z)) for y, z in ((-1.8, H), (1.8, H), (0, H + 1.25))]; bm.faces.new(v)
    obj("gables", bm, wood(), root)
    door = empty("door", root, (-0.78, Y - 0.06, 0))
    for k in range(5): box(door, mat("doorwood", "8f252b", 0.6), (0.305, 0.12, 2.38), (0.155 + k * 0.312, 0, 1.2), bevel=0.02)
    for z in (0.5, 1.9): box(door, brass(), (1.45, 0.02, 0.07), (0.75, -0.07, z), bevel=0.008)
    blob(door, brass(), 0.07, (1.32, -0.11, 1.15), sub=3)
    for k in range(46):
        a = k / 46 * math.tau
        blob(door, mat("wreath", "1f5a38", 0.9), 0.085, (0.78 + math.cos(a) * 0.32, -0.12, 1.62 + math.sin(a) * 0.32), sub=1, rough=0.5)
    for a in (4.2, 4.7, 5.2): blob(door, mat("berry", "c0182c", 0.35), 0.05, (0.78 + math.cos(a) * 0.32, -0.19, 1.62 + math.sin(a) * 0.32))
    for x in (-1.95, 1.95):
        box(root, mat("glow", "ffb45a", 0.4, emit=2.2), (0.9, 0.05, 0.8), (x, Y - 0.17, 1.6), bevel=0)
        for d in (-0.46, 0, 0.46): box(root, mat("trim", "f3ebdd", 0.7), (0.06, 0.09, 0.86), (x + d, Y - 0.19, 1.6), bevel=0.008)
        for d in (-0.41, 0, 0.41): box(root, mat("trim", "f3ebdd", 0.7), (0.98, 0.09, 0.06), (x, Y - 0.19, 1.6 + d), bevel=0.008)
    box(root, mat("stone", "5d5a5c", 0.95), (2.2, 0.8, 0.16), (0, Y - 0.45, 0.08))
    lights_along(root, -W/2 - .3, W/2 + .3, -2.3, H - 0.14, 44)

def sign():
    root = empty("sign")
    for x in (-1.15, 1.15):
        box(root, dark_wood(), (0.16, 0.16, 1.5), (x, 0, 0.75), bevel=0.03)
        blob(root, snow(), 0.14, (x, 0, 1.52), (1, 1, 0.55), 2, 0.15)
    box(root, wood(), (2.9, 0.14, 0.92), (0, -0.05, 1.05), bevel=0.05)
    tube(root, snow(), [(-1.45 + k * 0.29, -0.05, 1.54 + random.uniform(-.02, .03)) for k in range(11)], 0.08, "cap", False)
    gold = mat("sign_gold", "f0cf8a", 0.3, emit=0.5, metal=0.6)
    for text, size, z in (("Varshith", 0.5, 1.12), ("workshop", 0.24, 0.72)):
        cu = bpy.data.curves.new(text, "FONT"); cu.body = text; cu.size = size; cu.align_x = "CENTER"; cu.extrude = 0.015
        tmp = bpy.data.objects.new(text, cu); bpy.context.collection.objects.link(tmp)
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp); me.materials.append(gold)
        o = bpy.data.objects.new("text_" + text, me); bpy.context.collection.objects.link(o)
        o.parent, o.location, o.rotation_euler = root, (0, -0.135, z - 0.08), (math.pi / 2, 0, 0)

bpy.ops.wm.read_factory_settings(use_empty=True)
specs = [("8c2332", "efe4cc", 2.3, 1.75, 1.9, 1.15), ("2f5d4a", "efe4cc", 2.0, 1.45, 1.8, 1.0),
         ("34508a", "f2ead8", 2.3, 2.1, 1.9, 1.05), ("a4612f", "f2e2c4", 2.1, 1.55, 1.8, 1.2),
         ("6b3355", "efe4cc", 2.0, 2.0, 1.8, 1.25), ("2f6470", "f2ead8", 2.2, 1.5, 1.8, 1.0)]
for i, sp in enumerate(specs): house(i, *sp)
tree(); lamp()
export("village.glb")
snowman(); export("snowman.glb")
big_tree()
for i, c in enumerate([("0f7a55", "d5ad65"), ("8f252b", "f3ebdd"), ("d5ad65", "8f252b"), ("c3c9d3", "8f252b"), ("26343a", "d5ad65"), ("123326", "7a1f2b")]):
    gift(i, *c)
export("plaza.glb")
workshop(); desk(); gallery(); cabin(); sign()
export("places.glb")

# ── friends: Santa and his sleigh, reindeer, elves (all our own designs) ──
def red(): return mat("coat", "b3202e", 0.6)
def fur(): return mat("fur", "f6f1e8", 0.95)
def skin(): return mat("skin", "e8b08a", 0.7)
def black(): return mat("boots", "17120f", 0.5)
def gold(): return mat("trim_gold", "e0b355", 0.25, emit=0.35, metal=0.8)

def face(p, z, r):
    blob(p, skin(), r, (0, 0, z), sub=3)
    for s in (-1, 1):
        blob(p, black(), r * 0.11, (s * r * 0.36, -r * 0.92, z + r * 0.12), sub=2)
        blob(p, mat("cheek", "e0776a", 0.7), r * 0.17, (s * r * 0.55, -r * 0.78, z - r * 0.16), (1, 0.5, 1))
    blob(p, mat("nose_skin", "d98a70", 0.6), r * 0.17, (0, -r * 0.98, z - r * 0.06))

def santa(parent, loc):
    root = empty("santa", parent, loc)
    blob(root, red(), 0.44, (0, 0, 0.42), (1, 0.95, 1.08), 3)
    cone(root, black(), 0.445, 0.445, 0.11, (0, 0, 0.34), 28)
    box(root, gold(), (0.16, 0.05, 0.13), (0, -0.44, 0.34))
    cone(root, fur(), 0.05, 0.05, 0.42, (0, -0.415, 0.64), 8)
    head = empty("santa_head", root, (0, 0, 0.98)); face(head, 0, 0.24)
    for i in range(26):                                      # beard
        a, row = -1.25 + (i % 9) * 0.31, i // 9
        blob(head, fur(), 0.085 - row * 0.008, (math.sin(a) * (0.2 - row * 0.05), -math.cos(a) * (0.19 - row * 0.03), -0.13 - row * 0.09), sub=2, rough=0.25)
    for s in (-1, 1): tube(head, fur(), [(0, -0.25, -0.07), (s * 0.12, -0.25, -0.11), (s * 0.2, -0.2, -0.06)], 0.045, "moustache")
    cone(head, fur(), 0.245, 0.245, 0.1, (0, 0, 0.16), 24)
    tube(head, red(), [(0, 0, 0.2), (0.02, 0.01, 0.34), (0.14, 0.03, 0.44), (0.28, 0.05, 0.38)], 0.2, "hat")
    blob(head, fur(), 0.09, (0.3, 0.05, 0.36), sub=3, rough=0.15)
    for s, n in ((-1, "santa_arm_left"), (1, "santa_arm_right")):
        arm = empty(n, root, (s * 0.4, 0, 0.72))
        tube(arm, red(), [(0, 0, 0), (s * 0.24, -0.08, -0.04), (s * 0.34, -0.1, 0.24)], 0.11, "sleeve", False)
        blob(arm, fur(), 0.11, (s * 0.34, -0.1, 0.24), (1, 1, 0.6)); blob(arm, black(), 0.1, (s * 0.35, -0.1, 0.35))

def sleigh():
    root = empty("sleigh")                                    # flies toward +X
    body = mat("lacquer", "7d0f1c", 0.22, metal=0.2)
    box(root, body, (1.7, 0.9, 0.14), (0, 0, 0.3), bevel=0.05)
    for s in (-1, 1):
        box(root, body, (1.6, 0.08, 0.42), (-0.02, s * 0.45, 0.55), bevel=0.035)
        tube(root, gold(), [(-0.86, s * 0.46, 0.8), (0.82, s * 0.46, 0.76), (1.05, s * 0.46, 0.95), (0.95, s * 0.46, 1.12), (0.82, s * 0.46, 1.04)], 0.035, "rail", False)
        tube(root, gold(), [(-1.05, s * 0.5, 0.0), (0.9, s * 0.5, 0.0), (1.22, s * 0.5, 0.12), (1.3, s * 0.5, 0.36), (1.12, s * 0.5, 0.48)], 0.045, "runner", False)
        for x in (-0.55, 0.5): tube(root, gold(), [(x, s * 0.5, 0.0), (x, s * 0.42, 0.3)], 0.03, "strut", False)
    box(root, body, (0.12, 0.9, 0.72), (-0.86, 0, 0.7), rot=(0, -0.14, 0), bevel=0.05)
    box(root, body, (0.1, 0.9, 0.5), (0.82, 0, 0.55), rot=(0, 0.25, 0), bevel=0.04)
    blob(root, mat("sack", "8a6a3f", 0.95), 0.45, (-0.55, 0, 0.82), (0.9, 0.9, 1.05), 3, 0.18)
    for k, (x, y, z, hx) in enumerate(((-0.7, -0.15, 1.3, "1f7a52"), (-0.45, 0.14, 1.34, "d5ad65"), (-0.56, -0.02, 1.48, "3f6fd1"))):
        box(root, mat(f"parcel{k}", hx, 0.4), (0.24, 0.24, 0.22), (x, y, z), rot=(0.2 * k, 0.25, 0.6 * k))
    santa(root, (0.25, 0, 0.37))

def reindeer():
    root = empty("reindeer")                                  # faces +X
    coat, pale = mat("hide", "7a4b2a", 0.85), mat("hide_pale", "d9bf9a", 0.9)
    blob(root, coat, 0.34, (0, 0, 0.72), (1.55, 0.85, 0.95), 3, 0.05)
    blob(root, pale, 0.2, (-0.5, 0, 0.8), (0.7, 0.9, 0.9))
    tube(root, coat, [(0.34, 0, 0.8), (0.55, 0, 1.0), (0.66, 0, 1.18)], 0.15, "neck", False)
    blob(root, coat, 0.17, (0.72, 0, 1.24), (1.25, 0.9, 0.95), 3)
    blob(root, pale, 0.1, (0.91, 0, 1.19), (1.2, 0.95, 0.85), 3)
    blob(root, black(), 0.045, (1.02, 0, 1.21), sub=3)
    antler = mat("antler", "d8c3a0", 0.6)
    for s in (-1, 1):
        blob(root, black(), 0.025, (0.83, s * 0.12, 1.29))
        cone(root, coat, 0.06, 0.005, 0.2, (0.62, s * 0.18, 1.35), 8, rot=(-s * 0.9, 0, 0))
        tube(root, antler, [(0.68, s * 0.08, 1.37), (0.6, s * 0.2, 1.57), (0.63, s * 0.27, 1.73), (0.73, s * 0.3, 1.83)], 0.035, "antler")
        tube(root, antler, [(0.6, s * 0.2, 1.57), (0.75, s * 0.24, 1.66)], 0.025, "tine")
        tube(root, antler, [(0.63, s * 0.27, 1.73), (0.51, s * 0.34, 1.82)], 0.022, "tine")
    for x, n in ((0.32, "leg_f"), (-0.32, "leg_b")):
        for s, sn in ((-1, "l"), (1, "r")):
            leg = empty(n + sn, root, (x, s * 0.16, 0.6))
            tube(leg, coat, [(0, 0, 0), (0.03, 0, -0.3), (0, 0, -0.55)], 0.075, "shin")
            cone(leg, black(), 0.05, 0.035, 0.08, (0, 0, -0.57), 10)
    tube(root, red(), [(0.5, -0.15, 0.95), (0.62, 0, 0.84), (0.5, 0.15, 0.95)], 0.035, "collar", False)
    blob(root, gold(), 0.065, (0.66, 0, 0.83), sub=3)

def elf():
    root = empty("elf")                                       # faces the camera
    tunic, legs = mat("tunic", "1f7a48", 0.7), mat("stripe", "c22b38", 0.7)
    for s in (-1, 1):
        tube(root, legs, [(s * 0.09, 0, 0.36), (s * 0.1, 0, 0.1)], 0.055, "leg", False)
        tube(root, black(), [(s * 0.1, 0.02, 0.08), (s * 0.11, -0.12, 0.06), (s * 0.12, -0.2, 0.13)], 0.065, "shoe")
        blob(root, gold(), 0.028, (s * 0.12, -0.21, 0.15))
    cone(root, tunic, 0.24, 0.1, 0.42, (0, 0, 0.55), 20, jag=0.1)
    cone(root, black(), 0.19, 0.18, 0.06, (0, 0, 0.51), 20)
    for k in range(8):
        a = k / 8 * math.tau
        cone(root, legs, 0.06, 0.004, 0.13, (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.72), 8, rot=(math.pi, 0, 0))
    face(root, 0.93, 0.18)
    for s in (-1, 1): cone(root, skin(), 0.055, 0.004, 0.2, (s * 0.22, 0, 0.95), 10, rot=(0, s * 1.15, 0))
    cone(root, legs, 0.19, 0.19, 0.05, (0, 0, 1.06), 20)
    tube(root, tunic, [(0, 0, 1.08), (0, 0, 1.24), (0.08, 0, 1.36), (0.2, 0, 1.34)], 0.165, "hat")
    blob(root, gold(), 0.045, (0.22, 0, 1.33), sub=3)
    tube(root, tunic, [(-0.12, 0, 0.7), (-0.26, -0.03, 0.56), (-0.27, -0.08, 0.45)], 0.05, "arm", False)
    blob(root, skin(), 0.055, (-0.27, -0.08, 0.43))
    arm = empty("elf_arm", root, (0.12, 0, 0.7))
    tube(arm, tunic, [(0, 0, 0), (0.17, -0.04, 0.02), (0.22, -0.06, 0.22)], 0.05, "arm", False)
    blob(arm, skin(), 0.058, (0.23, -0.06, 0.26))

sleigh(); reindeer(); elf()
export("friends.glb")
