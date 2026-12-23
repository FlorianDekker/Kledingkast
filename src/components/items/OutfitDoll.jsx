import { useEffect, useRef } from 'react'
import { BASE_ID } from '../../db/db'
import { layerOrder } from '../../hooks/useLayers'

// Geladen afbeeldingen per URL; object-URL's zijn uniek per versie.
const cache = new Map()
function load(url) {
  if (!cache.has(url)) {
    if (cache.size > 300) cache.clear()
    cache.set(url, new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    }))
  }
  return cache.get(url)
}

// Elk stuk tekent in een eigen groep, en een wismasker wist alleen binnen de
// eigen groep. Een colbert wist zo een overhemdmouw die ernaast uitsteekt, maar
// nooit een stuk broek; een broek wist een grijze kuit van de basispop, maar
// nooit de manchet van een overhemd bij de heup. Bovenstukken wissen de
// basispop niet: ChatGPT zet de armen telkens anders, dan vreet het de arm aan.
// De riem blijft onder losse bovenstukken en buiten hun wismaskers.
const GROEPEN = ['basis', 'schoenen', 'ingestopt', 'broek', 'riem', 'boven']
function groepVan(item) {
  if (item.categorie === 'riem') return { teken: 'riem', wis: ['riem'] }
  if (item.categorie === 'schoenen') return { teken: 'schoenen', wis: ['schoenen'] }
  if (item.categorie === 'broek') return { teken: 'broek', wis: ['broek', 'basis'] }
  if (layerOrder(item) < layerOrder({ categorie: 'broek' })) return { teken: 'ingestopt', wis: ['ingestopt'] }
  return { teken: 'boven', wis: ['ingestopt', 'boven'] }
}

// Positie van de riem [x, y, breedte, hoogte] en lusjes in pixels van de
// bijgesneden broek. Een andere versie of eigen upload krijgt geen oud masker.
const WAISTS = {
  'levis-pasvorm-1.png': {
    belt: [48, 8, 240, 46],
    loops: [
      [[115, 19], [125, 20], [120, 44], [116, 69], [105, 67], [109, 43]],
      [[205, 20], [215, 19], [220, 43], [224, 68], [212, 70], [209, 44]],
    ],
  },
  'blauwe-linnen-broek-77ed7067.png': {
    belt: [51, 12, 244, 48],
    loops: [
      [[102, 22], [112, 24], [108, 46], [106, 66], [96, 64], [98, 44]],
      [[229, 22], [238, 20], [242, 42], [243, 62], [233, 65], [232, 44]],
    ],
  },
  'grijze-pantalon-pak-vanda-tailors-c23dba30.png': {
    belt: [32, 0, 237, 40],
    loops: [
      [[77, 9], [86, 10], [83, 28], [82, 47], [73, 45], [74, 26]],
      [[213, 11], [222, 10], [225, 45], [217, 47]],
    ],
  },
  'blauwe-pantalon-pak-5fb584af.png': {
    belt: [32, 10, 225, 45],
    loops: [
      [[70, 18], [79, 19], [75, 38], [74, 59], [65, 57], [66, 37]],
      [[208, 20], [217, 19], [221, 57], [213, 59]],
    ],
  },
  'beige-levi-s-bda15e25.png': {
    belt: [39, 18, 234, 45],
    loops: [
      [[95, 27], [105, 29], [101, 51], [98, 75], [88, 73], [91, 49]],
      [[203, 29], [213, 27], [218, 50], [222, 73], [212, 75], [208, 51]],
    ],
  },
}

function waistFor(pants) {
  return WAISTS[pants?.bron?.split(':').pop()]
}

function revealLoops(ctx, pants) {
  const waist = waistFor(pants)
  if (!waist) return
  ctx.save()
  ctx.scale(ctx.canvas.width / pants.width, ctx.canvas.height / pants.height)
  ctx.translate(pants.x, pants.y)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  for (const [start, ...points] of waist.loops) {
    ctx.moveTo(...start)
    for (const point of points) ctx.lineTo(...point)
    ctx.closePath()
  }
  ctx.fill()
  ctx.restore()
}

function fitLayer(item, layer, pants) {
  if (item.categorie !== 'riem' || !pants || !layer.bron?.endsWith(':zwarte-riem-v1.png')) return layer
  const waist = waistFor(pants)
  if (waist) {
    const [x, y, w, h] = waist.belt
    return { ...layer, width: pants.width, height: pants.height, x: pants.x + x, y: pants.y + y, w, h }
  }
  const centre = (pants.x + pants.w / 2) / pants.width
  return {
    ...layer,
    x: Math.round(centre * layer.width - layer.w / 2),
    y: Math.round(pants.y / pants.height * layer.height) + 5,
  }
}

// Alleen voor deze versies van de meegeleverde bovenstukken. Coördinaten
// zijn gemeten op de vaste pop van 1024 × 1536. Eigen uploads houden hun masker.
const TOP_FIT = {
  'olijfgroen-overhemd-studio-1.png': {
    sweaterCollarFile: 'kraag-olijfgroen-1.png',
    hem: 712, collar: true, wideCollar: true, lining: ['#515e40', '#303926'],
  },
  'gestreept-overhemd-studio-1.png': {
    sweaterCollarFile: 'kraag-gestreept-1.png',
    hem: 712, collar: true, wideCollar: true, lining: ['#c5ceda', '#8795ab'],
  },
  'blauwe-polo-studio-1.png': { hem: 724, polo: true, lining: ['#20293e', '#101523'] },
  'grijs-colbert-studio-1.png': { cuff: 791, wideCollar: true, lining: ['#434348', '#27272b'] },
  'wit-overhemd-studio-1.png': { hem: 712, collar: true, lining: ['#e4e6ed', '#9ca0ab'] },
  'blauwe-trui-studio-1.png': { hem: 718, crewNeck: true, lining: ['#171a2a', '#101526'] },
  'blauw-colbert-studio-1.png': { cuff: 791, lining: ['#242a3d', '#0f1323'] },
  'blauwe-jas-pak-10ebf1dc.png': { dx: 4, dy: 17, cuff: 786, neck: [13, 12] },
  'grijs-jas-pak-vanda-tailors-b21176b7.png': { cuff: 800, neck: [11, 12] },
  'groene-blouse-ecfa468c.png': { hem: 718, collar: true, neck: [17, 8] },
  'wit-overhemd-vanda-tailors-3e577125.png': { extend: true, hem: 712, collar: true, neck: [8, 11] },
  'blauwe-ralph-lauren-blouse-60fcaa08.png': { dy: 5, hem: 708, collar: true, neck: [10, 10] },
  'blauwe-uniqlo-sweater-02db8521.png': { hem: 718, crewNeck: true, neck: [9, 12] },
  'blauwe-lange-mouwen-polo-666064e6.png': { hem: 732, neck: [16, 13] },
}

// Pas alleen het gebied rond de hals aan. De twee waarden per stuk geven
// aan hoeveel pixels de linker- en rechterrand naar binnen moeten schuiven.
function fitNeck(pixels, width, height, layer, layered) {
  const src = pixels.slice()
  const fade = t => {
    const u = Math.max(0, Math.min(1, t))
    return u * u * (3 - 2 * u)
  }
  for (let y = 0; y < height; y++) {
    const py = layer.y + y
    for (let x = 0; x < width; x++) {
      const dx = x + layer.x - 512
      const d = Math.abs(dx)
      if (d >= 155) continue
      // Laat de boord van de trui zakken rond de echte overhemdkraag.
      let drop = 0
      if (layered && layer.fit.crewNeck) {
        drop = 30 * fade((110 - d) / 100) * fade((410 - py) / 90)
      } else if (layered) {
        // Het overhemd sluit hoger wanneer de trui eroverheen zit.
        drop = -32 * fade((py - 258) / 58) * fade((410 - py) / 85) * fade((112 - d) / 62)
      }
      const shift = layered && layer.fit.crewNeck
        ? 2 * fade((345 - py) / 70) * fade((125 - d) / 75) * Math.min(1, d / 42)
        : layer.fit.neck[dx < 0 ? 0 : 1] * (0.65 + 0.35 * fade((py - 234) / 21)) *
          fade(((layered ? 341 : 303) - py) / 40) * fade((155 - d) / 95) * fade(d / 39)
      if (!drop && !shift) continue
      const u = x + Math.sign(dx) * shift
      const v = y - drop
      const i = (y * width + x) * 4
      if (v < 0) {
        pixels[i + 3] = 0
        continue
      }
      const a = (Math.floor(v) * width + Math.floor(u)) * 4
      const b = a + width * 4
      const fx = u % 1, fy = v % 1
      for (let c = 0; c < 4; c++) {
        const top = src[a + c] * (1 - fx) + src[a + c + 4] * fx
        const bottom = src[b + c] * (1 - fx) + src[b + c + 4] * fx
        pixels[i + c] = top * (1 - fy) + bottom * fy
      }
    }
  }
}

const fitted = new WeakMap()
function fittedTop(img, layer, layered) {
  if (!layer.fit?.neck) return img
  if (!fitted.has(img)) fitted.set(img, new Map())
  const variants = fitted.get(img)
  if (!variants.has(layered)) {
    const canvas = document.createElement('canvas')
    canvas.width = layer.w
    canvas.height = layer.h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const area = ctx.getImageData(0, 0, layer.w, 412 - layer.y)
    fitNeck(area.data, area.width, area.height, layer, layered)
    ctx.putImageData(area, 0, 0)
    variants.set(layered, canvas)
  }
  return variants.get(layered)
}

// De achterkant van de binnenste kraag ligt achter de hals van de pop.
// Teken deze apart zodat de V aan de voorkant volledig transparant blijft.
function drawLining(ctx, layer, collarY = layer.y) {
  const { fit, width, height } = layer
  const y = collarY
  ctx.save()
  ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height)
  ctx.globalCompositeOperation = 'destination-over'
  const wide = fit.wideCollar || (fit.polo && y !== layer.y)
  const shade = ctx.createLinearGradient(0, y, 0, y + (wide ? 60 : 35))
  shade.addColorStop(0, fit.tuckedCollar ? fit.lining[1] : fit.lining[0])
  shade.addColorStop(1, fit.lining[1])
  ctx.fillStyle = shade
  const edge = fit.tuckedCollar ? 45 : wide ? 54 : fit.crewNeck ? 56 : 50
  const depth = wide ? 60 : 38
  const halfWidth = fit.tuckedCollar ? 50 : wide ? 64 : 58
  ctx.beginPath()
  ctx.moveTo(512 - edge, y + 4)
  ctx.quadraticCurveTo(512, y - 9, 512 + edge, y + 4)
  ctx.lineTo(512 + halfWidth, y + depth)
  ctx.lineTo(512 - halfWidth, y + depth)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function prepareLayer(item, layer, pants) {
  const fit = TOP_FIT[layer.bron?.split(':').pop()]
  const group = groepVan(item)
  if (!fit) return { ...fitLayer(item, layer, pants), ...group }
  return {
    ...layer, ...group, fit, maskUrl: null,
    x: layer.x + (fit.dx ?? 0), y: layer.y + (fit.dy ?? 0),
  }
}

// Laat de onderlaag zien in de halsopening, tussen de revers en bij de
// manchetten. De ruimte tussen mouw en romp blijft vrij van de onderlaag.
// Houd de voering en de uitsparing van het colbert op dezelfde hoogte.
function collarStart(under, over) {
  if (under?.fit?.lining && (under.fit.collar || under.fit.polo) &&
      over?.fit?.lining && over.fit.cuff) return over.y + (over.fit.wideCollar ? 1 : 2)
}

function topLayers(stack) {
  return stack.filter(l => l.teken === 'ingestopt' || l.teken === 'boven')
}

// Onder alleen de ronde hals is van deze blouses uitsluitend de kraag
// zichtbaar. Laat de kraag lager en dichter langs de hals vallen.
function fitUnderSweater(stack, layerBase) {
  const tops = topLayers(stack)
  const [shirt, sweater] = tops
  if (tops.length !== 2 || !shirt.fit?.sweaterCollarFile ||
      !sweater.fit?.crewNeck || !sweater.fit.lining) return stack
  const collar = {
    ...shirt, x: 425, y: 248, w: 174, h: 86,
    url: `${layerBase}${shirt.fit.sweaterCollarFile}`,
    fit: { ...shirt.fit, tuckedCollar: true },
  }
  return stack.map(layer => layer === shirt ? collar : layer)
}

function sweaterCollar(stack) {
  const tops = topLayers(stack)
  const [shirt, sweater, jacket] = tops
  if (tops.length === 3 && sweater.bron?.endsWith(':blauwe-trui-studio-1.png')) {
    return collarStart(shirt, jacket)
  }
}

function trimUnderlayer(ctx, fit, sx, sy, showCuffs, collarY) {
  ctx.save()
  ctx.scale(sx, sy)
  ctx.beginPath()
  ctx.rect(0, 155, 1024, 705)
  if (fit.lining) {
    ctx.moveTo(collarY == null ? 458 : 464, collarY ?? 222)
    ctx.lineTo(collarY == null ? 566 : 560, collarY ?? 222)
    ctx.lineTo(573, 287)
  } else if (fit.cuff) {
    ctx.moveTo(471, 239)
    ctx.lineTo(553, 239)
    ctx.lineTo(566, 285)
  } else {
    ctx.moveTo(475, 220)
    ctx.lineTo(549, 220)
  }
  ctx.lineTo(609, 340)
  ctx.lineTo(621, fit.hem ?? 765)
  ctx.lineTo(403, fit.hem ?? 765)
  ctx.lineTo(415, 340)
  if (fit.lining) ctx.lineTo(451, 287)
  else if (fit.cuff) ctx.lineTo(458, 285)
  ctx.closePath()
  if (fit.cuff && showCuffs) {
    ctx.rect(285, 750, 46, fit.cuff - 750)
    ctx.rect(696, 750, 45, fit.cuff - 750)
  }
  ctx.clip('evenodd')
  ctx.clearRect(0, 155, 1024, 705)
  ctx.restore()
}

// Het witte overhemd eindigt in de bron boven de taille. Verleng alleen
// het midden onder de laatste knoop, zonder de armen mee te rekken.
function drawShirt(ctx, img, layer, sx, sy) {
  const { x, y, w, h } = layer
  const cut = 314
  const left = 106
  const right = 370
  const extra = layer.teken === 'ingestopt' ? 65 : 106
  ctx.save()
  ctx.scale(sx, sy)
  ctx.translate(x, y)
  ctx.drawImage(img, 0, 0, w, cut, 0, 0, w, cut)
  ctx.drawImage(img, 0, cut, left, h - cut, 0, cut, left, h - cut)
  ctx.drawImage(img, right, cut, w - right, h - cut, right, cut, w - right, h - cut)
  const length = 116
  ctx.drawImage(img, left, cut, right - left, length, left, cut, right - left, length + extra)
  ctx.restore()
}

/**
 * De pop met de gekozen stukken aan, van onder naar boven gestapeld op een
 * canvas. Heeft een laag een wismasker, dan wordt eerst gewist wat eronder ligt
 * waar in zijn eigen afbeelding achtergrond was: zo piept een shirt dat op een
 * iets ander lichaam getekend is niet naast het stuk uit. Zie GROEPEN.
 * Stukken zonder laag worden overgeslagen. Rendert niets zonder basispop.
 */
export function OutfitDoll({ items, layers, height = 260, className = '' }) {
  const canvasRef = useRef(null)
  const base = layers?.get(BASE_ID)
  const pants = layers?.get(items.findLast(it => it.categorie === 'broek' && layers.has(it.id))?.id)
  const stack = fitUnderSweater(base
    ? items.filter(it => layers.get(it.id)).sort((a, b) => layerOrder(a) - layerOrder(b))
      .map(it => prepareLayer(it, layers.get(it.id), pants))
    : [], `${import.meta.env.BASE_URL}data/lagen/`)
  const signature = base ? [base.url, ...stack.map(l => `${l.url}|${l.maskUrl ?? ''}|${l.teken}|${l.x}|${l.y}`)].join(',') : ''

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !base) return
    let cancelled = false
    ;(async () => {
      try {
        const [baseImg, ...imgs] = await Promise.all([
          load(base.url),
          ...stack.map(async l => [await load(l.url), l.maskUrl ? await load(l.maskUrl) : null]),
        ])
        if (cancelled) return
        const { width, height } = canvas
        const layerCanvas = () => {
          const c = document.createElement('canvas')
          c.width = width
          c.height = height
          return c
        }
        const active = GROEPEN.filter(g => g === 'basis' || stack.some(l => l.teken === g))
        const groep = Object.fromEntries(active.map(g => [g, layerCanvas().getContext('2d')]))
        groep.basis.drawImage(baseImg, 0, 0, width, height)
        const collarY = sweaterCollar(stack)
        let previousTop
        stack.forEach((l, i) => {
          const sx = width / l.width
          const sy = height / l.height
          const [source, mask] = imgs[i]
          const nextTop = (l.fit?.collar || l.fit?.polo) && stack.slice(i + 1).find(n => n.teken === 'boven' || n.teken === 'ingestopt')
          const layered = Boolean((l.fit?.crewNeck && previousTop?.fit?.collar) || nextTop?.fit?.crewNeck)
          const img = fittedTop(source, l, layered)
          if (!previousTop && l.fit?.lining) drawLining(groep.basis, l, collarY ?? collarStart(l, nextTop))
          if (l.fit) {
            const opening = l.fit.cuff ? collarY ?? collarStart(previousTop, l) : undefined
            for (const g of l.wis) {
              if (groep[g]) trimUnderlayer(groep[g], l.fit, sx, sy, !l.fit.lining || previousTop?.fit?.collar, opening)
            }
          } else if (mask) {
            for (const g of l.wis) {
              if (!groep[g]) continue
              groep[g].globalCompositeOperation = 'destination-out'
              groep[g].drawImage(mask, l.mx * sx, l.my * sy, l.mw * sx, l.mh * sy)
              groep[g].globalCompositeOperation = 'source-over'
            }
          }
          const target = groep[l.teken]
          if (l.fit?.extend) drawShirt(target, img, l, sx, sy)
          else target.drawImage(img, l.x * sx, l.y * sy, l.w * sx, l.h * sy)
          if (l.teken === 'ingestopt' || l.teken === 'boven') previousTop = l
        })
        if (groep.riem) revealLoops(groep.riem, pants)
        const ctx = canvas.getContext('2d')
        ctx.clearRect(0, 0, width, height)
        for (const g of active) ctx.drawImage(groep[g].canvas, 0, 0)
      } catch {
        /* afbeelding niet te laden: laat het canvas zoals het is */
      }
    })()
    return () => { cancelled = true }
    // signature dekt base + stack (URL's en volgorde)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  if (!base) return null
  return (
    <canvas
      ref={canvasRef}
      width={base.width}
      height={base.height}
      className={`shrink-0 ${className}`}
      style={{ height, aspectRatio: `${base.width} / ${base.height}` }}
      aria-label={items.map(it => it.naam).join(', ')}
      role="img"
    />
  )
}
