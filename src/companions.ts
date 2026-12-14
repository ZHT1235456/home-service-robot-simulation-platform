import * as T from 'three'
import { group, V, ao, PI, clamp } from './form'
import { Coat, guardHairs, material, section, skull, type Portrait } from './tabby'
import { home, dog } from './residence'

// Image landmarks in pixels. Fit rings to the profile; blend between the
// frontal and lateral photographs at the temples and along the chest.
const ease = (a: number, b: number, t: number) => T.MathUtils.smoothstep(t, a, b)
function portrait(): Portrait {
  const rings = section(
    dog
      ? [
          [203, 1, -54, -53],
          [222, 122, -154, 86],
          [279, 198, -204, 171],
          [346, 229, -243, 211],
          [408, 240, -259, 213],
          [460, 248, -260, 196],
          [524, 270, -236, 172],
          [580, 264, -217, 161],
          [630, 225, -160, 170],
          [663, 151, 35, 228],
          [687, 78, 146, 230],
          [694, 1, 204, 205],
        ]
      : [
          [112, 1, -40, -39],
          [127, 139, -128, 95],
          [192, 239, -227, 181],
          [284, 302, -280, 249],
          [385, 343, -288, 245],
          [474, 351, -275, 245],
          [547, 329, -240, 241],
          [615, 262, -171, 218],
          [669, 149, -35, 214],
          [695, 68, 82, 177],
          [705, 1, 142, 143],
        ],
  )
  const eyeY = dog ? 395 : 382,
    eyeX = dog ? 108 : 132,
    noseY = dog ? 552 : 500,
    top = dog ? 203 : 112,
    height = (dog ? 694 : 705) - top,
    left = dog ? 387 : 379,
    right = dog ? 387 : 379
  function depth(x: number, y: number, c: number) {
    const [r, b, f] = rings(y)
    if (isNaN(c)) c = Math.sqrt(Math.max(0, 1 - (x / r) ** 2))
    const a = Math.abs(x)
    const bump = (u: number, v: number, w: number, h: number) =>
      Math.exp(-(((a - u) / w) ** 2 + ((y - v) / h) ** 2))
    const muzzle = dog
      ? 194 * bump(0, 554, 120, 114) +
        108 * bump(62, 599, 68, 81) +
        71 * bump(0, 639, 84, 35) +
        63 * bump(0, 549, 53, 40)
      : 54 * bump(0, 455, 47, 89) +
        71 * bump(0, 500, 58, 37) +
        83 * bump(78, 546, 83, 63) +
        42 * bump(0, 616, 105, 45)
    const sculpt =
      22 * bump(eyeX, eyeY - 69, 76, 41) -
      27 * bump(eyeX, eyeY, 78, 65) +
      39 * bump(eyeX, eyeY, 43, 38) +
      muzzle +
      28 * bump(dog ? 180 : 211, noseY, 83, 94)
    return (b + f) / 2 + (c * (f - b)) / 2 + sculpt * ease(0, 0.59, c)
  }
  const rim = section(
    dog
      ? [
          [0, 4],
          [17, 53],
          [88, 92],
          [184, 109],
          [272, 104],
          [358, 35],
        ]
      : [
          [0, 6],
          [18, 51],
          [83, 96],
          [163, 112],
          [246, 98],
          [301, 38],
        ],
  )
  return {
    eyeY,
    eyeX,
    eyeWidth: dog ? 38 : 62,
    eyeHeight: dog ? 35 : 53,
    left,
    right,
    noseY,
    height,
    top,
    depth,
    sample(s, t) {
      const y = top + t * height,
        c = Math.cos(2 * PI * (s - 0.5)),
        x = rings(y)[0] * Math.sin(2 * PI * (s - 0.5)),
        z = depth(x, y, c),
        u = left + x - (dog ? 0 : 12 * ease(170, 335, Math.abs(x))),
        v = Math.max(y, top + 6 + Math.max(0, Math.abs(x) - 90) * 0.23)
      const side = clamp((dog ? 1566 : 1602) + z * 0.305, dog ? 1502 : 1513, dog ? 1640 : 1680)
      return [
        x,
        eyeY - y,
        z,
        u,
        v,
        side,
        (dog ? 191 : 158) + (y - eyeY) * 0.334,
        ease(0.08, 0.77, 0.86 - c) * (1 - ease(noseY + 54, noseY + 138, y)),
        1 - 0.23 * ease(0.82, 1, t),
      ]
    },
    ear(s, t, side) {
      const y = t * (dog ? 358 : 301),
        a = 2 * PI * (s - 0.5),
        c = Math.cos(a),
        w = rim(y)[0],
        mid = (dog ? 298 : 284) - (dog ? 106 : 74) * ease(0.05, 0.98, t),
        h = Math.sin(t * PI) ** 0.64,
        x = side * mid + Math.sin(a) * w,
        z = -14 + 46 * t + w * c * 0.72 - 60 * h * ease(0.24, 1, c) - side * (x - mid * side) * 0.23
      return [
        x - side * 216,
        eyeY - 154 - y - (dog ? 17 : 29),
        z,
        (dog ? 371 : 367) + side * mid + (x - side * mid) * 0.79,
        (dog ? 18 : 34) + y,
        (dog ? 1540 : 1596) + side * (x - side * mid) * 0.23,
        (dog ? 91 : 74) + y * 0.27,
        ease(0.05, 0.5, 0.45 - c),
        1 - 0.16 * h * ease(0.39, 1, c),
      ]
    },
  }
}
function shell(coat: Coat, rows: number[][], part: 'trunk' | 'hip' | 'leg' | 'paw', side = 0) {
  const sample = section(rows),
    y0 = rows[0][0],
    end = rows.at(-1)![0],
    trunk = part === 'trunk'
  coat.grid(trunk ? 64 : 32, trunk ? 49 : 24, (s, t) => {
    const y = y0 + t * (end - y0),
      [b, f, w, offset = 0] = sample(y),
      a = 2 * PI * (s - 0.5),
      c = Math.cos(a),
      x = side * offset + w * Math.sin(a),
      z = (b + f) / 2 + c * (f - b) * 0.5,
      ground = dog ? 793 : 817
    let u = (b + f) / 2 + (f - b) * 0.405 * c,
      v = y,
      fu = (dog ? 951 : 960) + x * 0.91,
      fv = y + (dog ? 14 : 8),
      mix = ease(0.04, 0.82, c),
      shade = 0.98
    if (trunk) {
      v = clamp(y, 276, 655)
      u = clamp(u, dog ? 1238 : 1323, dog ? 1630 : 1665)
      if (y > 535) u = Math.min(u, dog ? 1463 : 1532)
      fu = (dog ? 951 : 960) + x * (1 - 0.66 * ease(390, 594, y))
      fv = clamp(fv, dog ? 326 : 265, 584)
      mix = ease(0.15, 0.72, c)
    } else if (part === 'leg') {
      mix = 1
      fu = (dog ? 951 : 960) + side * (dog ? 72 : 54) + (x - offset * side) * 0.76
      fv = clamp(fv, 457, dog ? 757 : 796)
    } else if (part === 'hip') {
      u = (dog ? 1320 : 1400) + (z - (dog ? 1310 : 1394)) * 0.71
      v = clamp(v, dog ? 568 : 507, dog ? 743 : 716)
      mix = 0
    } else {
      mix = 1
      fu =
        (dog ? 951 : 960) + side * (dog ? 76 : 54) + (x - side * (offset > 94 ? 129 : dog ? 72 : 54)) * 0.78
      fv = clamp(fv, dog ? 752 : 775, dog ? 799 : 822)
      shade = 1.05 - 0.26 * ease(0.55, 1, t)
    }
    return [x, ground - y, z - (dog ? 1433 : 1503), u, v, fu, fv, mix, shade]
  })
}
export function buildCompanion(parent: T.Group) {
  const pet = dog ? group(parent, -0.336, 0.073, 0.011, 0.29) : group(parent, -0.184, 0.045, -0.014, 0.21)
  pet.name = home.pet!
  const size = dog ? 0.000729 : 0.000614
  ao(pet, 0, 0.001, -0.02, 0.463, 0.51, 0.64)
  const trunk = group(pet),
    coat = new Coat()
  trunk.scale.setScalar(size)
  shell(
    coat,
    dog
      ? [
          [177, 1556, 1557, 1],
          [212, 1500, 1626, 91],
          [275, 1469, 1644, 125],
          [394, 1405, 1665, 149],
          [483, 1281, 1649, 164],
          [556, 1213, 1614, 166],
          [651, 1178, 1526, 157],
          [738, 1186, 1456, 134],
          [782, 1249, 1409, 81],
          [790, 1300, 1301, 1],
        ]
      : [
          [135, 1588, 1589, 1],
          [175, 1511, 1674, 91],
          [246, 1480, 1693, 122],
          [332, 1403, 1709, 147],
          [432, 1318, 1676, 149],
          [553, 1269, 1643, 136],
          [677, 1261, 1557, 131],
          [753, 1291, 1518, 122],
          [799, 1318, 1476, 84],
          [810, 1413, 1414, 1],
        ],
    'trunk',
  )
  for (const i of [-1, 1]) {
    shell(
      coat,
      dog
        ? [
            [511, 1312, 1313, 1, 94],
            [578, 1222, 1391, 65, 100],
            [669, 1173, 1434, 78, 107],
            [746, 1192, 1418, 74, 110],
            [786, 1226, 1371, 42, 115],
            [792, 1284, 1285, 1, 117],
          ]
        : [
            [457, 1380, 1381, 1, 104],
            [535, 1283, 1441, 58, 110],
            [674, 1264, 1495, 82, 112],
            [765, 1292, 1481, 60, 118],
            [805, 1332, 1453, 35, 122],
            [810, 1390, 1391, 1, 122],
          ],
      'hip',
      i,
    )
    shell(
      coat,
      dog
        ? [
            [406, 1543, 1544, 1, 80],
            [508, 1484, 1620, 57, 86],
            [604, 1495, 1611, 55, 79],
            [683, 1517, 1599, 44, 74],
            [753, 1531, 1602, 41, 72],
            [771, 1559, 1560, 1, 72],
          ]
        : [
            [345, 1588, 1589, 1, 82],
            [429, 1518, 1647, 57, 82],
            [533, 1526, 1652, 60, 75],
            [622, 1551, 1648, 52, 65],
            [714, 1568, 1646, 43, 56],
            [793, 1599, 1600, 1, 53],
          ],
      'leg',
      i,
    )
    for (const back of [true, false]) {
      const x = back ? 129 : dog ? 72 : 54,
        z = back ? (dog ? 1413 : 1518) : dog ? 1581 : 1615,
        r = back ? 43 : 48,
        y = dog ? 793 : 817
      ao(pet, i * x * size, 0.0015, z * size - size * (dog ? 1433 : 1503), 0.112, 0.114, 0.7)
      shell(
        coat,
        [
          [y - 69, z - 8, z - 7, 1, x],
          [y - 48, z - 56, z + 43, r * 0.87, x],
          [y - 22, z - 53, z + 49, r, x],
          [y - 3, z - 37, z + 41, r * 0.87, x],
          [y, z, z + 1, 1, x],
        ],
        'paw',
        i,
      )
      for (let j = -1; j <= 1; j++) {
        const toe = x + j * 26,
          l = z + (j ? 36 : 44)
        shell(
          coat,
          [
            [y - 38, l, l + 1, 1, toe],
            [y - 18, l - 26, l + 22, 16, toe],
            [y - 3, l - 19, l + 18, 13, toe],
            [y, l, l + 1, 1, toe],
          ],
          'paw',
          i,
        )
      }
    }
  }
  guardHairs(coat.build(trunk, material(true)), 16000, 'body')
  const tail = group(trunk, -78, 64, -189),
    fur = new Coat()
  const path = new T.CatmullRomCurve3(
    dog
      ? [V(), V(-62, 23, -9), V(-123, 69, -9), V(-166, 91, -14)]
      : [V(), V(-101, -1, 57), V(-132, -9, 217), V(-100, -19, 346), V(-35, -22, 388), V(34, -23, 394)],
  )
  fur.grid(23, 52, (s, t) => {
    const p = path.getPoint(t),
      dir = path.getTangent(t),
      r = (dog ? 44 : 48 - 12 * t) * Math.sqrt(1 - ease(dog ? 0.42 : 0.85, 1, t) ** 2)
    const normal = dir
        .clone()
        .cross(V(0, 1, 0))
        .normalize(),
      binormal = normal.clone().cross(dir)
    p.addScaledVector(normal, r * Math.cos(2 * PI * s)).addScaledVector(binormal, r * Math.sin(2 * PI * s))
    return [p.x, p.y, p.z, (dog ? 1250 : 1223) + t * 186, (dog ? 681 : 780) + 18 * Math.sin(2 * PI * s)]
  })
  guardHairs(fur.build(tail, material()), 2250, 'tail')
  const lift = dog ? 0.385 : 0.346
  const neck = group(pet, 0, lift, dog ? 0.069 : 0.053),
    head = group(neck, 0, dog ? 0.048 : 0.053, dog ? 0.033 : 0.023)
  head.scale.setScalar(dog ? 0.000324 : 0.000252)
  const react = skull(head, material(), portrait())
  let prev = 0,
    interest = 0
  return (t: number, pouring: boolean) => {
    interest += ((pouring ? 1 : 0) - interest) * (1 - Math.exp(-clamp(t - prev, 0, 0.1) * 3))
    prev = t
    const breath = Math.sin(t * (dog ? 2.27 : 1.66))
    trunk.scale.y = size * (1 + 0.004 * breath)
    neck.position.y = lift + 0.0015 * breath
    neck.rotation.set(
      -0.23 + 0.036 * Math.cos(t * 1.7) + interest * 0.78,
      0.43 + 0.101 * Math.sin(t * 0.87) + interest * 0.61,
      dog ? 0.16 * Math.cos(t * 1.4) ** 7 : 0.04 * Math.sin(t * 1.6),
      'YXZ',
    )
    tail.rotation.y = dog ? 0.31 * Math.sin(t * 7) : 0.035 * Math.sin(t * 2.1)
    tail.rotation.z = dog ? 0.18 * Math.sin(t * 6) : 0
    react(t)
  }
}
