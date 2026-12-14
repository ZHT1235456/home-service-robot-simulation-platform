import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import source from './assets/softgoods.glb?url'
import { Mat, mesh } from './form'

type Piece = 'Cushion' | 'Duvet' | 'Runner'
const models = new Map<Piece, T.BufferGeometry>()
export async function loadFabrics() {
  const { scene } = await new GLTFLoader().loadAsync(source)
  for (const name of ['Cushion', 'Duvet', 'Runner'] as const) {
    const part = scene.getObjectByName(name)
    if (!(part instanceof T.Mesh)) throw Error('缺少软装模型 ' + name)
    models.set(name, part.geometry)
  }
}
export function fabric(
  p: T.Group,
  name: Piece,
  m: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  thick: number,
  flat = false,
) {
  const a = mesh(p, m, models.get(name)!, x, y, z)
  a.scale.set(w, h, thick)
  if (flat) a.rotation.x = -Math.PI / 2
  return a
}
