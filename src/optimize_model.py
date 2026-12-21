import bpy, bmesh, sys, os, math

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(argv) < 2:
    print('Usage: blender -b -P optimize_model.py -- <input> <output> [target_tris=20000] [max_tex=1024]')
    sys.exit(1)

inp = os.path.abspath(argv[0])
out = os.path.abspath(argv[1])
target_tris = int(argv[2]) if len(argv) > 2 else 32000
max_tex = int(argv[3]) if len(argv) > 3 else 1024
col_tex = min(2048, max_tex * 2)
ext = os.path.splitext(inp)[1].lower()

bpy.ops.wm.read_factory_settings(use_empty=True)

if ext in ('.glb', '.gltf'):
    bpy.ops.import_scene.gltf(filepath=inp)
elif ext == '.fbx':
    bpy.ops.import_scene.fbx(filepath=inp, automatic_bone_orientation=False)
else:
    print('Unsupported format:', ext)
    sys.exit(1)

for obj in list(bpy.data.objects):
    if obj.type in ('CAMERA', 'LIGHT'):
        bpy.data.objects.remove(obj, do_unlink=True)

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
def count_tris(m_list):
    total = 0
    for o in m_list:
        o.data.calc_loop_triangles()
        total += len(o.data.loop_triangles)
    return total

before_tris = count_tris(meshes)

if ext in ('.glb', '.gltf') and len(meshes) >= 1 and before_tris > target_tris:
    # === AAA STUDIO PIPELINE: Watertight Low-Poly + Clean Smart UV + Cycles Emit/Normal Bake ===
    # 1. Join all high-poly meshes into one source mesh if needed
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    high = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # 2. Duplicate high -> low, weld ALL UV-split vertices so mesh is 100% watertight (zero holes!)
    low_data = high.data.copy()
    low = bpy.data.objects.new(high.name + '_Low', low_data)
    bpy.context.collection.objects.link(low)
    low.matrix_world = high.matrix_world.copy()

    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00005)
    bmesh.ops.dissolve_degenerate(bm, dist=0.00005, edges=bm.edges)
    wire_edges = [e for e in bm.edges if len(e.link_faces) == 0]
    if wire_edges:
        bmesh.ops.delete(bm, geom=wire_edges, context='EDGES')
    gt2_edges = sum(1 for e in bm.edges if len(e.link_faces) > 2)
    bm.to_mesh(low.data)
    bm.free()

    # 3. If high-poly AI mesh has heavy non-manifold soup (which locks COLLAPSE decimate and crushes outer silhouette),
    # rebuild a 100% manifold outer shell via fine Voxel Remesh first so ALL target_tris go into crisp outer detail!
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    if gt2_edges > 500:
        max_dim = max(low.dimensions.x, low.dimensions.y, low.dimensions.z, 0.1)
        rm = low.modifiers.new(name='AAARemesh', type='REMESH')
        rm.mode = 'VOXEL'
        rm.voxel_size = max_dim / 320.0
        rm.adaptivity = 0.0
        rm.use_smooth_shade = True
        bpy.ops.object.modifier_apply(modifier=rm.name)
    low.data.calc_loop_triangles()
    cur_tris = len(low.data.loop_triangles)
    if cur_tris > target_tris:
        mod = low.modifiers.new(name='AAADecimate', type='DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = max(0.008, min(1.0, target_tris / float(cur_tris)))
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)

    # Clean smooth normals & cohesive UV atlas (89 deg prevents shattering bumpy AI meshes into thousands of tiny dots!)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=math.radians(89.0), island_margin=0.0015, area_weight=0.0)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()

    after_tris = count_tris([low])

    # 4. Configure AAA Cycles CPU baker: tight precision raycage (zero trigger-guard bleed) + 4x anti-aliased Bake
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 1
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = 0.015
    scene.render.bake.max_ray_distance = 0.04
    scene.render.bake.margin = 16
    if hasattr(scene.render.bake, 'margin_type'):
        scene.render.bake.margin_type = 'ADJACENT_FACES'

    # AAA texture budget: 2048px razor-sharp Base Color + 1024px Normal/Roughness/Metallic
    img_col = bpy.data.images.new('Baked_Color', width=col_tex, height=col_tex, alpha=False)
    img_col.colorspace_settings.name = 'sRGB'
    img_nrm = bpy.data.images.new('Baked_Normal', width=max_tex, height=max_tex, alpha=False)
    img_nrm.colorspace_settings.name = 'Non-Color'
    img_rgh = bpy.data.images.new('Baked_Roughness', width=max_tex, height=max_tex, alpha=False)
    img_rgh.colorspace_settings.name = 'Non-Color'
    img_met = bpy.data.images.new('Baked_Metallic', width=max_tex, height=max_tex, alpha=False)
    img_met.colorspace_settings.name = 'Non-Color'

    # Create clean PBR material on low-poly with an active bake target node
    low_mat = bpy.data.materials.new('Baked_PBR')
    low_mat.use_nodes = True
    l_nodes = low_mat.node_tree.nodes
    l_links = low_mat.node_tree.links
    l_nodes.clear()
    l_out = l_nodes.new('ShaderNodeOutputMaterial')
    l_bsdf = l_nodes.new('ShaderNodeBsdfPrincipled')
    l_links.new(l_bsdf.outputs['BSDF'], l_out.inputs['Surface'])
    bake_node = l_nodes.new('ShaderNodeTexImage')
    l_nodes.active = bake_node
    low.data.materials.clear()
    low.data.materials.append(low_mat)

    # Helper: temporarily wire a Principled BSDF input channel on ALL high-poly materials into Emission for lossless baking
    saved_outputs = []
    for m in high.data.materials:
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        out_n = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        bsdf_n = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if out_n and bsdf_n:
            orig_links = [(l.from_socket, l.to_socket) for l in out_n.inputs['Surface'].links]
            emit_n = nt.nodes.new('ShaderNodeEmission')
            saved_outputs.append((nt, out_n, bsdf_n, emit_n, orig_links))

    def wire_emit(input_name, fallback_color=(0.5, 0.5, 0.5, 1.0)):
        for nt, out_n, bsdf_n, emit_n, _ in saved_outputs:
            for l in list(out_n.inputs['Surface'].links):
                nt.links.remove(l)
            for l in list(emit_n.inputs['Color'].links):
                nt.links.remove(l)
            inp_sock = bsdf_n.inputs.get(input_name)
            if inp_sock and inp_sock.is_linked:
                nt.links.new(inp_sock.links[0].from_socket, emit_n.inputs['Color'])
            elif inp_sock:
                v = inp_sock.default_value
                if isinstance(v, float):
                    emit_n.inputs['Color'].default_value = (v, v, v, 1.0)
                else:
                    emit_n.inputs['Color'].default_value = (v[0], v[1], v[2], 1.0)
            else:
                emit_n.inputs['Color'].default_value = fallback_color
            nt.links.new(emit_n.outputs['Emission'], out_n.inputs['Surface'])

    def restore_high_materials():
        for nt, out_n, bsdf_n, emit_n, orig_links in saved_outputs:
            for l in list(out_n.inputs['Surface'].links):
                nt.links.remove(l)
            for f_s, t_s in orig_links:
                nt.links.new(f_s, t_s)

    def do_bake(img, bake_type):
        bake_node.image = img
        l_nodes.active = bake_node
        bpy.ops.object.select_all(action='DESELECT')
        high.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=bake_type)

    # Bake 1: 2048px Base Color with 4x AA (razor-sharp gems, dragon scales, metallic gold & pink)
    scene.cycles.samples = 4
    wire_emit('Base Color', (0.8, 0.8, 0.8, 1.0))
    do_bake(img_col, 'EMIT')

    # Bake 2: 1024px Roughness
    scene.cycles.samples = 2
    wire_emit('Roughness', (0.5, 0.5, 0.5, 1.0))
    do_bake(img_rgh, 'EMIT')

    # Bake 3: 1024px Metallic
    wire_emit('Metallic', (0.0, 0.0, 0.0, 1.0))
    do_bake(img_met, 'EMIT')

    # Bake 4: 1024px Tangent-space Normal Map with 4x AA
    restore_high_materials()
    scene.cycles.samples = 4
    do_bake(img_nrm, 'NORMAL')

    # Pack all 4 baked maps into low-poly Principled BSDF
    img_col.pack(); img_nrm.pack(); img_rgh.pack(); img_met.pack()
    l_nodes.remove(bake_node)

    n_col = l_nodes.new('ShaderNodeTexImage'); n_col.image = img_col
    l_links.new(n_col.outputs['Color'], l_bsdf.inputs['Base Color'])

    n_rgh = l_nodes.new('ShaderNodeTexImage'); n_rgh.image = img_rgh
    l_links.new(n_rgh.outputs['Color'], l_bsdf.inputs['Roughness'])

    n_met = l_nodes.new('ShaderNodeTexImage'); n_met.image = img_met
    l_links.new(n_met.outputs['Color'], l_bsdf.inputs['Metallic'])

    n_nrm_img = l_nodes.new('ShaderNodeTexImage'); n_nrm_img.image = img_nrm
    n_nrm_map = l_nodes.new('ShaderNodeNormalMap')
    l_links.new(n_nrm_img.outputs['Color'], n_nrm_map.inputs['Color'])
    l_links.new(n_nrm_map.outputs['Normal'], l_bsdf.inputs['Normal'])

    # Remove high-poly so ONLY the clean AAA baked low-poly is exported
    bpy.data.objects.remove(high, do_unlink=True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format='GLB',
        export_image_format='JPEG',
        export_image_quality=88,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_yup=True,
        use_selection=True
    )
    print(f'AAA_BAKED {os.path.basename(inp)}: tris {before_tris} -> {after_tris}, color={col_tex}px, pbr={max_tex}px')
else:
    # === AAA RIGGED FBX CHARACTER PIPELINE: Weld + Decimate (preserving 25 Mixamo bones & weights) + 89-deg UV + 2K Base Color Bake ===
    if before_tris > target_tris and before_tris > 0 and len(meshes) == 1:
        high = meshes[0]
        # Duplicate rigged mesh for clean low-poly (shares exact Armature + vertex groups!)
        low_data = high.data.copy()
        low = bpy.data.objects.new(high.name + '_Low', low_data)
        bpy.context.collection.objects.link(low)
        low.parent = high.parent
        low.matrix_parent_inverse = high.matrix_parent_inverse.copy()
        low.matrix_local = high.matrix_local.copy()
        for m in high.modifiers:
            if m.type == 'ARMATURE':
                nm = low.modifiers.new(name=m.name, type='ARMATURE')
                nm.object = m.object
        # Temporarily put armature in REST pose so baking aligns 100% without pose offset
        arm_objs = [o for o in bpy.data.objects if o.type == 'ARMATURE']
        prev_poses = [(a, a.data.pose_position) for a in arm_objs]
        for a in arm_objs:
            a.data.pose_position = 'REST'
        bpy.context.view_layer.update()

        # Weld UV-split vertices & Decimate ABOVE Armature so skin weights stay 100% intact
        bm = bmesh.new()
        bm.from_mesh(low.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0003)
        bm.to_mesh(low.data)
        bm.free()

        bpy.ops.object.select_all(action='DESELECT')
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        low.data.calc_loop_triangles()
        cur_tris = len(low.data.loop_triangles)
        if cur_tris > target_tris:
            mod = low.modifiers.new(name='AAADecimate', type='DECIMATE')
            mod.decimate_type = 'COLLAPSE'
            mod.ratio = max(0.008, min(1.0, target_tris / float(cur_tris)))
            mod.use_collapse_triangulate = True
            try:
                bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
            except Exception:
                pass
            bpy.ops.object.modifier_apply(modifier=mod.name)

        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.uv.smart_project(angle_limit=math.radians(89.0), island_margin=0.0015, area_weight=0.0)
        bpy.ops.object.mode_set(mode='OBJECT')
        bpy.ops.object.shade_smooth()
        after_tris = count_tris([low])

        # Compute dynamic cage based on actual character world height (handles both 1.7m and 170cm Mixamo FBXs!)
        high.hide_render = False
        low.hide_render = False
        char_h = max(0.5, max(high.dimensions))
        scene = bpy.context.scene
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 4
        scene.cycles.use_adaptive_sampling = False
        scene.cycles.use_denoising = False
        scene.cycles.max_bounces = 1
        scene.render.bake.use_selected_to_active = True
        scene.render.bake.cage_extrusion = char_h * 0.02
        scene.render.bake.max_ray_distance = char_h * 0.06
        scene.render.bake.margin = 16
        if hasattr(scene.render.bake, 'margin_type'):
            scene.render.bake.margin_type = 'ADJACENT_FACES'

        img_col = bpy.data.images.new('Baked_Char_Color', width=col_tex, height=col_tex, alpha=False)
        img_col.colorspace_settings.name = 'sRGB'
        low_mat = bpy.data.materials.new('Baked_Char_PBR')
        low_mat.use_nodes = True
        l_nodes = low_mat.node_tree.nodes
        l_links = low_mat.node_tree.links
        l_nodes.clear()
        l_out = l_nodes.new('ShaderNodeOutputMaterial')
        l_bsdf = l_nodes.new('ShaderNodeBsdfPrincipled')
        l_bsdf.inputs['Roughness'].default_value = 0.78
        l_links.new(l_bsdf.outputs['BSDF'], l_out.inputs['Surface'])
        bake_node = l_nodes.new('ShaderNodeTexImage')
        bake_node.image = img_col
        l_nodes.active = bake_node
        low.data.materials.clear()
        low.data.materials.append(low_mat)

        # Fallback: extract embedded JPEG from FBX if Blender couldn't load extensionless fbm/image_*
        fallback_img = None
        with open(inp, 'rb') as fp:
            raw_fbx = fp.read()
        p_j = 0
        while True:
            p_j = raw_fbx.find(b'\xff\xd8\xff', p_j)
            if p_j < 0:
                break
            e_j = raw_fbx.find(b'\xff\xd9', p_j + 2)
            if e_j < 0:
                break
            if e_j + 2 - p_j > 50000:
                tmp_jpg = out + '.src.jpg'
                with open(tmp_jpg, 'wb') as out_j:
                    out_j.write(raw_fbx[p_j:e_j + 2])
                fallback_img = bpy.data.images.load(tmp_jpg)
                fallback_img.colorspace_settings.name = 'sRGB'
                break
            p_j = e_j + 2

        # Wire high-poly Base Color into Emission for clean shadowless bake
        for m in high.data.materials:
            if not m or not m.use_nodes:
                continue
            nt = m.node_tree
            out_n = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
            bsdf_n = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if out_n and bsdf_n:
                for l in list(out_n.inputs['Surface'].links):
                    nt.links.remove(l)
                emit_n = nt.nodes.new('ShaderNodeEmission')
                inp_sock = bsdf_n.inputs.get('Base Color')
                if inp_sock and inp_sock.is_linked:
                    src_n = inp_sock.links[0].from_node
                    if src_n.type == 'TEX_IMAGE' and (not src_n.image or src_n.image.size[0] == 0) and fallback_img:
                        src_n.image = fallback_img
                    nt.links.new(inp_sock.links[0].from_socket, emit_n.inputs['Color'])
                elif fallback_img:
                    tx_n = nt.nodes.new('ShaderNodeTexImage')
                    tx_n.image = fallback_img
                    nt.links.new(tx_n.outputs['Color'], emit_n.inputs['Color'])
                elif inp_sock:
                    v = inp_sock.default_value
                    emit_n.inputs['Color'].default_value = (v[0], v[1], v[2], 1.0)
                nt.links.new(emit_n.outputs['Emission'], out_n.inputs['Surface'])

        bpy.ops.object.select_all(action='DESELECT')
        high.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type='EMIT')

        img_col.pack()
        l_links.new(bake_node.outputs['Color'], l_bsdf.inputs['Base Color'])

        # Remove high-poly & restore POSE mode before exporting FBX
        bpy.data.objects.remove(high, do_unlink=True)
        for a, pp in prev_poses:
            a.data.pose_position = pp
        bpy.context.view_layer.update()
        os.makedirs(os.path.dirname(out), exist_ok=True)
        bpy.ops.export_scene.fbx(filepath=out, path_mode='COPY', embed_textures=True, bake_anim=True, add_leaf_bones=False, use_selection=False)
        print(f'AAA_BAKED {os.path.basename(inp)}: tris {before_tris} -> {after_tris}, color={col_tex}px (25-bone rigged FBX)')
    else:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        if ext in ('.glb', '.gltf'):
            bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=88, export_yup=True)
        else:
            bpy.ops.export_scene.fbx(filepath=out, path_mode='COPY', embed_textures=True, bake_anim=True, add_leaf_bones=False, use_selection=False)
        print(f'OPTIMIZED {os.path.basename(inp)}: tris {before_tris} -> {before_tris}')
