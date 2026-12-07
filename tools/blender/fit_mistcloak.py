# La capa de bruma de Vin (G5), la parte fija: toma el cuello de Meshy (FBX y texturas 4K), lo pone sobre Vin, lo pesa
# a su esqueleto y escribe src/character/mistcloak.glb (el esqueleto de Vin y el cuello, sin clips). Las tiras que
# cuelgan debajo las simula src/character/cloak.js: pesadas al esqueleto se movían como un bloque.
#   blender -b --factory-startup -P tools/blender/fit_mistcloak.py -- <cuello.fbx> src/character/vin.glb src/character/mistcloak.glb
# Origen: Meshy (image to 3D, "Tattered Shadow Collar", 2026-12-07), plan pago: nuestro. El FBX y sus PNG no van al
# repo (out/meshy-cuello/).
# Pesos: torso, cuello y un poco las clavículas en los hombros. Vin está atada en pose T; un peso en los brazos
# arrastraría el cuello con ellos.
import bpy, sys, os
import numpy as np

src, vin, out = map(os.path.abspath, sys.argv[sys.argv.index('--') + 1:][:3])
TRIS = 8000
WIDTH = 0.52              # m de hombro a hombro: tapa los hombros y la raíz de las tiras
TOP = 1.57                # m: el borde de arriba, a la altura del mentón (Vin de 1,70)
OFFSET = (0.0, 0.01)      # m: el agujero del cuello respecto del hueso Neck (x, y; +y es atrás)
FRONT_SQUASH = 0.75       # la mitad de adelante se acerca al pecho (sobresalía 13 cm, de costado parecía un pico)
# Más fino, casi un anillo (Gabi: "muy ancho y tosco", dos veces): lo que sobra del agujero del cuello (HOLE) se acerca
# al cuello, un poco menos a los costados (no se mete en los hombros); y es más bajo (HEIGHT_SQUASH).
HOLE = 0.115              # m: radio del agujero del cuello, no se toca
SQUEEZE = (0.22, 0.32)    # cuánto queda de lo que sobresale: adelante y atrás, a los costados
HEIGHT_SQUASH = 0.5

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=vin)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    bpy.data.objects.remove(o)   # el cuerpo de Vin (y la esfera de prueba) no van: el cuello usa el esqueleto del juego
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
arm.animation_data_clear()
for pb in arm.pose.bones:
    pb.matrix_basis.identity()

bpy.ops.import_scene.fbx(filepath=src)
capa = next(o for o in bpy.data.objects if o.type == 'MESH')
capa.name = capa.data.name = 'mistcloak'
tris = sum(len(p.vertices) - 2 for p in capa.data.polygons)
if tris > TRIS:
    dec = capa.modifiers.new('dec', 'DECIMATE'); dec.ratio = TRIS / tris
    with bpy.context.temp_override(object=capa, active_object=capa, selected_objects=[capa]):
        assert bpy.ops.object.modifier_apply(modifier='dec') == {'FINISHED'}
for o in [o for o in bpy.data.objects if o not in (arm, capa) and o.type != 'ARMATURE']:
    bpy.data.objects.remove(o)

# los vértices en el mundo, escalados y con el agujero del cuello alrededor del hueso Neck
bone = {b.name: np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}
me = capa.data
n = len(me.vertices)
co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
M = np.array(capa.matrix_world); w = co @ M[:3, :3].T + M[:3, 3]
lo, hi = w.min(0), w.max(0)
s = WIDTH / (hi[0] - lo[0])
w = (w - [0, 0, hi[2]]) * s + [0, 0, TOP]
top = w[w[:, 2] > TOP - 0.06]                       # el borde de arriba rodea el cuello: su centro es el del agujero
hole = (top[:, :2].min(0) + top[:, :2].max(0)) / 2
w[:, :2] += bone['Neck'][:2] + OFFSET - hole
ahead = w[:, 1] < bone['Neck'][1]   # adelante es -y
w[ahead, 1] = bone['Neck'][1] + (w[ahead, 1] - bone['Neck'][1]) * FRONT_SQUASH
rel = w[:, :2] - bone['Neck'][:2]
r = np.hypot(rel[:, 0], rel[:, 1]); side = np.abs(rel[:, 0]) / np.maximum(r, 1e-6)
k = SQUEEZE[0] + (SQUEEZE[1] - SQUEEZE[0]) * side
r2 = np.where(r > HOLE, HOLE + (r - HOLE) * k, r)
w[:, :2] = bone['Neck'][:2] + rel * (r2 / np.maximum(r, 1e-6))[:, None]
w[:, 2] = TOP - (TOP - w[:, 2]) * HEIGHT_SQUASH
local = np.c_[w, np.ones(n)] @ np.array(arm.matrix_world.inverted()).T
me.vertices.foreach_set('co', local[:, :3].ravel())

# pesos, por la altura entre los huesos del torso (en el mundo, pose T)
z, ax = w[:, 2], np.abs(w[:, 0])
ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
names = ['Spine1', 'Spine2', 'Neck']
weights = {k: np.zeros(n) for k in names + ['LeftShoulder', 'RightShoulder']}
zs = [bone[k][2] for k in names]   # 1,24 1,35 1,43
for i in range(len(names) - 1):
    t = ramp(z, zs[i], zs[i + 1]); inside = (z < zs[i + 1]) if i == 0 else (z >= zs[i]) & (z < zs[i + 1])
    weights[names[i]] += np.where(inside, 1 - t, 0); weights[names[i + 1]] += np.where(inside, t, 0)
weights['Neck'] += np.where(z >= zs[-1], 0.6, 0); weights['Spine2'] += np.where(z >= zs[-1], 0.4, 0)   # el cuello alto
# sobre los hombros sigue un poco a la clavícula de ese lado (+x es la izquierda de Vin)
sh = 0.4 * ramp(ax, 0.1, 0.22) * (z < 1.5)
for k in names:
    weights[k] *= 1 - sh
weights['LeftShoulder'] += np.where(w[:, 0] > 0, sh, 0); weights['RightShoulder'] += np.where(w[:, 0] <= 0, sh, 0)
total = sum(weights.values()); assert total.min() > 0.99 and total.max() < 1.01, (total.min(), total.max())

# la malla, en el espacio del esqueleto (como el cuerpo de Vin: hija del esqueleto, sin transformación propia)
capa.parent = arm
capa.matrix_world = arm.matrix_world.copy()
capa.matrix_parent_inverse.identity()
capa.location, capa.rotation_euler, capa.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
for k, v in weights.items():
    g = capa.vertex_groups.new(name=k)
    for i in np.nonzero(v > 1e-3)[0]:
        g.add([int(i)], float(v[i]), 'REPLACE')
mod = capa.modifiers.new('esqueleto', 'ARMATURE'); mod.object = arm

# material: color, normal y rugosidad de Meshy a 1024 (sin metal: es tela)
base = src[:-4]
mat = bpy.data.materials.new('mistcloak'); me.materials.clear(); me.materials.append(mat)
nt = mat.node_tree; bsdf = next(nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Metallic'].default_value = 0
def tex(path, data):
    img = bpy.data.images.load(path); img.scale(1024, 1024)
    if data: img.colorspace_settings.name = 'Non-Color'
    nd = nt.nodes.new('ShaderNodeTexImage'); nd.image = img
    return nd
nt.links.new(tex(base + '.png', False).outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tex(base + '_roughness.png', True).outputs['Color'], bsdf.inputs['Roughness'])
nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(tex(base + '_normal.png', True).outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])

bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_image_format='WEBP',
                          export_skins=True, export_morph=False, export_yup=True)
print('CUELLO', 'verts', n, 'tris', sum(len(p.vertices) - 2 for p in me.polygons), 'escala', round(s, 3),
      'alto', [round(w[:, 2].min(), 3), round(w[:, 2].max(), 3)], 'ancho', round(np.ptp(w[:, 0]), 3), 'hondo', round(np.ptp(w[:, 1]), 3),
      'pesos', {k: int((v > 1e-3).sum()) for k, v in weights.items()})
