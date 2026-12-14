// Draw an original silk fold wallpaper in desktop pixel coordinates.
// Every strip is interpolated between two cubic splines, with a separate
// cross-section for the highlight and the shadow of the next fold.
type Rail = [number, number, number, number, number, number, number, number]
export function bloom() {
  const photo = document.createElement('canvas')
  photo.width = 1600
  photo.height = 900
  const g = photo.getContext('2d')!
  const field = g.createLinearGradient(200, 0, 1380, 900)
  field.addColorStop(0, '#dceeff')
  field.addColorStop(0.55, '#b6d7ff')
  field.addColorStop(1, '#ecf5ff')
  g.fillStyle = field
  g.fillRect(0, 0, 1600, 900)
  g.save()
  g.translate(810, 759)
  g.scale(1, 0.16)
  const base = g.createRadialGradient(0, 0, 5, 0, 0, 547)
  base.addColorStop(0, '#142e8abe')
  base.addColorStop(1, '#346abe00')
  g.fillStyle = base
  g.fillRect(-630, -630, 1260, 1260)
  g.restore()
  const cloud = ['#81ddff', '#2488ff', '#0855fd', '#063aca', '#071469', '#020c5d']
  const light = ['#bcffff', '#48c8ff', '#118bff', '#0262fe', '#151fc0', '#041075']
  const shade = ['#289cff', '#0b54fd', '#0730db', '#0920a2', '#00126d', '#000b40']
  const fold = (a: Rail, b: Rail, ramp = cloud) => {
    const hue = ramp.map((h) => parseInt(h.slice(1), 16))
    const steps = 340
    const row = (n: number) => {
      const r = a.map((v, i) => v + (b[i] - v) * n)
      for (const start of [0, 6]) {
        const out = start === 0 ? 2 : 4
        const dx = r[start] - r[out],
          dy = r[start + 1] - r[out + 1]
        const width = Math.min(215, Math.hypot(a[start] - b[start], a[start + 1] - b[start + 1]))
        const d = (width * 0.58 * Math.sqrt(n * (1 - n))) / (Math.hypot(dx, dy) || 1)
        r[start] += dx * d
        r[start + 1] += dy * d
      }
      return r
    }
    let p = row(0)
    for (let j = 1; j <= steps; j++) {
      const t = j / steps,
        r = row(t),
        f = (hue.length - 1) * Math.pow(t, 0.85),
        i = Math.min(hue.length - 2, Math.floor(f))
      const u = f - i
      const intensity = 0.96 + 0.014 * Math.sin(t * 85) + 0.02 * Math.sin(t * 171) + 0.007 * Math.sin(t * 325)
      const channel = (k: number) =>
        Math.min(
          255,
          Math.round(
            (((hue[i] >> k) & 255) * (1 - u) + ((hue[i + 1] >> k) & 255) * u) * intensity +
              78 * Math.exp(-t * 70) +
              18 * Math.exp((t - 1) * 44),
          ),
        )
      const c = 'rgb(' + channel(16) + ',' + channel(8) + ',' + channel(0) + ')'
      g.fillStyle = g.strokeStyle = c
      g.lineWidth = 1.22
      g.beginPath()
      g.moveTo(p[0], p[1])
      g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7])
      g.lineTo(r[6], r[7])
      g.bezierCurveTo(r[4], r[5], r[2], r[3], r[0], r[1])
      g.closePath()
      g.fill()
      g.stroke()
      p = r
    }
  }
  // Back fan, left and right lobes, then the tightly rolled centre.
  fold([644, 682, 296, 354, 407, 50, 839, 78], [781, 710, 705, 633, 913, 465, 1054, 302])
  fold([554, 351, 452, 71, 1093, -131, 1186, 320], [680, 602, 667, 276, 865, 491, 990, 624], light)
  fold([545, 281, 696, 25, 1122, 43, 1186, 320], [624, 497, 757, 202, 887, 605, 1123, 480])
  fold([841, 101, 1031, -5, 1324, 372, 1221, 525], [738, 384, 935, 141, 997, 647, 1040, 660], shade)
  fold([824, 139, 1175, 163, 1136, 755, 776, 738], [750, 327, 954, 208, 741, 635, 601, 654], light)
  fold([760, 212, 896, 119, 1022, 358, 887, 637], [598, 375, 770, 468, 703, 644, 689, 728], shade)
  fold([525, 185, 789, 62, 891, 333, 648, 635], [481, 345, 714, 279, 555, 493, 448, 553], light)
  fold([551, 140, 306, 265, 286, 599, 547, 643], [777, 191, 474, 371, 651, 604, 798, 729])
  fold([454, 220, 270, 379, 376, 681, 694, 745], [550, 443, 529, 511, 745, 574, 941, 667], shade)
  fold([386, 396, 505, 549, 796, 472, 768, 729], [460, 656, 713, 767, 827, 778, 1000, 707], light)
  fold([459, 259, 464, 445, 673, 426, 642, 659], [665, 187, 756, 314, 857, 528, 757, 717])
  fold([477, 276, 507, 143, 766, 101, 793, 441], [645, 605, 639, 328, 780, 427, 743, 655], light)
  fold([591, 190, 502, 313, 808, 409, 678, 664], [753, 241, 700, 301, 884, 395, 843, 557], shade)
  fold([673, 223, 789, 181, 921, 416, 775, 693], [675, 306, 809, 417, 663, 600, 592, 709], light)
  fold([753, 486, 787, 138, 1182, 96, 1273, 355], [613, 727, 814, 435, 1069, 593, 1218, 607])
  fold([776, 434, 893, 120, 1358, 146, 1274, 473], [1047, 627, 873, 427, 1104, 257, 1206, 626], light)
  fold([873, 352, 1176, 183, 1358, 504, 1122, 730], [827, 656, 1047, 306, 914, 664, 718, 743], shade)
  fold([956, 332, 1216, 244, 1323, 629, 1077, 707], [796, 453, 1098, 473, 864, 646, 698, 687], cloud)
  fold([1176, 368, 1343, 543, 1204, 730, 890, 737], [965, 316, 1097, 595, 974, 551, 667, 580], light)
  fold([1183, 556, 1182, 716, 798, 803, 659, 657], [1082, 362, 773, 508, 588, 421, 494, 448], shade)
  fold([414, 407, 599, 541, 945, 314, 1124, 520], [439, 639, 634, 864, 871, 631, 943, 744], cloud)
  fold([390, 523, 655, 648, 1054, 252, 1168, 563], [526, 680, 741, 936, 938, 527, 1025, 739], light)
  fold([500, 626, 665, 810, 1052, 280, 1166, 578], [641, 753, 832, 894, 1093, 677, 1120, 671], shade)
  fold([1159, 518, 1229, 738, 765, 861, 612, 687], [901, 434, 954, 706, 679, 563, 491, 483])
  fold([1021, 479, 1066, 743, 716, 804, 580, 676], [920, 438, 965, 603, 709, 562, 603, 499], light)
  fold([929, 578, 949, 716, 653, 775, 552, 633], [841, 508, 865, 616, 732, 544, 673, 461], shade)
  fold([547, 539, 561, 747, 940, 762, 896, 526], [666, 444, 638, 584, 797, 642, 804, 486], light)
  fold([669, 347, 502, 491, 873, 528, 795, 680], [768, 352, 754, 416, 915, 414, 869, 619])
  fold([850, 456, 858, 689, 509, 699, 538, 466], [808, 360, 801, 486, 588, 414, 491, 369], shade)
  fold([493, 341, 562, 525, 836, 344, 881, 584], [590, 535, 745, 763, 864, 481, 895, 621], light)
  fold([561, 518, 642, 603, 896, 269, 931, 520], [721, 700, 941, 794, 1098, 425, 985, 335], cloud)
  const haze = g.createLinearGradient(790, 128, 1100, 730)
  haze.addColorStop(0, '#88aefa22')
  haze.addColorStop(1, '#2b46be0a')
  g.fillStyle = haze
  g.fillRect(0, 0, 1600, 900)
  return photo
}
