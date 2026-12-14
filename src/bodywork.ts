import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import source from './assets/h01.glb?url'
import { mesh, type Mat } from './form'

const parts = [
  'Drive',
  'Column',
  'Pelvis',
  'Diaphragm',
  'Breast',
  'Dart',
  'Collar',
  'Neck',
  'Crown',
  'Parting',
  'Grille',
  'Status',
  'Seal',
  'Windows',
  'SensorBed',
  'OpticRings',
  'OpticCoating',
  'Pupils',
  'Reflex',
  'Pauldron',
  'UpperArm',
  'Forearm',
  'Palm',
  'Finger',
  'FingerTip',
] as const
type Part = (typeof parts)[number]
const bodywork = new Map<Part, T.BufferGeometry>()

export async function loadBodywork() {
  const { scene } = await new GLTFLoader().loadAsync(source)
  for (const name of parts) {
    const obj = scene.getObjectByName(name)
    if (!(obj instanceof T.Mesh) || !obj.geometry.getAttribute('uv'))
      throw new Error('机器人外壳缺少零件 ' + name)
    // The Blender transforms pose the assembly for editing. Each mesh's origin is its own joint.
    bodywork.set(name, obj.geometry)
  }
}

export function panel(parent: T.Group, name: Part, coat: Mat, x = 0, y = 0, z = 0) {
  return mesh(parent, coat, bodywork.get(name)!, x, y, z)
}
