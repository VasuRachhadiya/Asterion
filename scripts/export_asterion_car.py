"""
Optional Standalone Blender Python Script: Asterion Apex Procedural Sports Car
Run inside Blender (e.g. blender --background --python scripts/export_asterion_car.py)
to generate and export the original Asterion Apex sports car as a .glb file.
Blender is NOT required to run or build the browser game.
"""
import bpy
import math
import os


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)


def make_material(name, base_color, metallic=0.0, roughness=0.4, emission=(0, 0, 0, 1), emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(name, location, scale, mat, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def build_asterion_apex():
    clear_scene()
    paint = make_material("AsterionPaint", (0.04, 0.55, 0.95, 1.0), metallic=0.85, roughness=0.2)
    carbon = make_material("CarbonTrim", (0.05, 0.05, 0.06, 1.0), metallic=0.2, roughness=0.45)
    glass = make_material("TintedGlass", (0.05, 0.08, 0.12, 0.7), metallic=0.1, roughness=0.05)
    tire_mat = make_material("TireRubber", (0.04, 0.04, 0.04, 1.0), metallic=0.0, roughness=0.85)
    rim_mat = make_material("AlloyRim", (0.75, 0.78, 0.82, 1.0), metallic=0.95, roughness=0.18)
    headlight = make_material("HeadlightLED", (0.9, 0.97, 1.0, 1.0), emission=(0.9, 0.97, 1.0, 1.0), emission_strength=8.0)
    taillight = make_material("TaillightLED", (1.0, 0.05, 0.12, 1.0), emission=(1.0, 0.05, 0.12, 1.0), emission_strength=8.0)

    # Lower chassis & wedge body
    add_box("ChassisLower", (0.0, 0.36, 0.0), (1.96, 0.34, 4.45), paint)
    add_box("CabinGlasshouse", (0.0, 0.74, -0.15), (1.52, 0.42, 2.05), glass)
    add_box("RoofPanel", (0.0, 0.96, -0.25), (1.38, 0.06, 1.25), paint)
    add_box("FrontSplitter", (0.0, 0.17, 2.25), (2.02, 0.06, 0.35), carbon)
    add_box("RearDiffuser", (0.0, 0.20, -2.22), (1.88, 0.16, 0.30), carbon)
    add_box("RearWingBlade", (0.0, 1.05, -2.02), (1.92, 0.05, 0.28), carbon, (math.radians(8), 0, 0))
    add_box("WingStanchionL", (-0.55, 0.78, -2.00), (0.05, 0.50, 0.18), carbon)
    add_box("WingStanchionR", (0.55, 0.78, -2.00), (0.05, 0.50, 0.18), carbon)

    # Side mirrors
    add_box("MirrorL", (-1.05, 0.66, 0.65), (0.20, 0.09, 0.14), paint)
    add_box("MirrorR", (1.05, 0.66, 0.65), (0.20, 0.09, 0.14), paint)

    # Interior seats & dashboard
    add_box("Dashboard", (0.0, 0.58, 0.55), (1.42, 0.22, 0.38), carbon)
    add_box("DriverSeat", (-0.36, 0.48, -0.20), (0.46, 0.52, 0.48), carbon)
    add_box("PassengerSeat", (0.36, 0.48, -0.20), (0.46, 0.52, 0.48), carbon)

    # Headlights & Taillights
    add_box("HeadlightL", (-0.68, 0.42, 2.22), (0.42, 0.08, 0.08), headlight)
    add_box("HeadlightR", (0.68, 0.42, 2.22), (0.42, 0.08, 0.08), headlight)
    add_box("TaillightBar", (0.0, 0.54, -2.23), (1.76, 0.07, 0.06), taillight)

    # Four wheels
    wheel_positions = [(-0.96, 0.34, 1.38), (0.96, 0.34, 1.38), (-0.98, 0.36, -1.38), (0.98, 0.36, -1.38)]
    for i, pos in enumerate(wheel_positions):
        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.34, depth=0.28, location=pos, rotation=(0, math.pi / 2, 0))
        tire = bpy.context.active_object
        tire.name = f"WheelTire_{i}"
        tire.data.materials.append(tire_mat)

        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.23, depth=0.29, location=pos, rotation=(0, math.pi / 2, 0))
        rim = bpy.context.active_object
        rim.name = f"WheelRim_{i}"
        rim.data.materials.append(rim_mat)

    out_path = os.path.abspath("asterion_apex.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format='GLB')
    print(f"Exported {out_path}")


if __name__ == "__main__":
    build_asterion_apex()
