export type PetSpecies = 'kitten' | 'puppy' | 'hamster' | 'fox' | 'piglet' | 'bunny' | 'hippo' | 'dragon'
type Rect = [number, number, number, number]
interface PixelPet {
  layers: { fill: string; d: string }[]
  eyes: [number, number, number]
  collar: Rect
}
const INK = '#292330',
  CREAM = '#fff0d2',
  ROSE = '#e69d9b'

/** Original 32×36 pixel drawings. Merge colour runs so the catalogue needs only a few paths per pet. */
function drawRaw(species: PetSpecies) {
  const cells: (string | undefined)[][] = Array.from({ length: 36 }, () => Array(32))
  const r = ([x, y, w, h]: Rect, color: string) => {
    for (let row = y; row < y + h; row++) {
      const line = cells[row]
      if (!line) continue
      for (let col = x; col < x + w; col++) if (col >= 0 && col < 32) line[col] = color
    }
  }
  let eyes: PixelPet['eyes'] = [11, 15, 9]
  let collar: Rect = [11, 23, 11, 2]
  const body = (coat: string, shade: string, belly = CREAM) => {
    r([10, 21, 13, 11], coat)
    r([10, 25, 3, 7], shade)
    r([14, 24, 6, 7], belly)
    r([9, 31, 6, 3], coat)
    r([18, 31, 6, 3], coat)
    r([9, 33, 6, 1], shade)
    r([18, 33, 6, 1], shade)
  }
  const head = (coat: string, light: string) => {
    r([9, 10, 14, 13], coat)
    r([7, 12, 18, 8], coat)
    r([10, 11, 11, 2], light)
  }
  if (species === 'kitten') {
    const coat = '#b8b4bd',
      shade = '#777785'
    r([24, 24, 4, 8], shade)
    r([26, 20, 3, 6], coat)
    r([25, 18, 3, 3], coat)
    body(coat, shade)
    head(coat, '#d8d5d6')
    r([8, 6, 5, 7], coat)
    r([9, 5, 2, 2], coat)
    r([20, 6, 4, 7], coat)
    r([22, 5, 2, 2], coat)
    r([9, 8, 2, 3], ROSE)
    r([21, 8, 2, 3], ROSE)
    r([14, 11, 2, 3], shade)
    r([18, 11, 2, 3], shade)
    r([10, 18, 12, 4], CREAM)
    r([15, 18, 3, 2], ROSE)
    r([16, 20, 1, 2], INK)
    r([6, 18, 4, 1], shade)
    r([23, 18, 4, 1], shade)
  } else if (species === 'puppy') {
    const coat = '#b77a44',
      shade = '#754a34'
    r([23, 26, 5, 3], coat)
    r([26, 23, 3, 4], coat)
    body(coat, shade)
    head(coat, '#e0a35e')
    r([5, 10, 5, 11], shade)
    r([23, 10, 5, 11], shade)
    r([6, 11, 2, 7], '#946041')
    r([14, 11, 4, 8], CREAM)
    r([10, 18, 13, 5], CREAM)
    r([14, 18, 5, 2], INK)
    r([16, 20, 1, 2], INK)
    r([17, 22, 2, 2], '#dc838b')
  } else if (species === 'hamster') {
    const coat = '#d7a25a',
      shade = '#a86f40'
    r([23, 29, 3, 2], ROSE)
    body(coat, shade)
    r([7, 16, 19, 14], coat)
    r([6, 19, 21, 7], '#e6b979')
    r([8, 10, 5, 6], coat)
    r([21, 10, 4, 6], coat)
    r([9, 11, 3, 3], ROSE)
    r([22, 11, 2, 3], ROSE)
    r([10, 14, 13, 10], coat)
    r([9, 21, 15, 8], CREAM)
    r([15, 21, 3, 2], ROSE)
    r([15, 24, 3, 2], '#fffdfa')
    r([10, 31, 4, 2], ROSE)
    r([19, 31, 4, 2], ROSE)
    eyes = [10, 18, 12]
    collar = [12, 28, 9, 1]
  } else if (species === 'fox') {
    const coat = '#db7037',
      shade = '#9e422c'
    r([23, 24, 6, 9], shade)
    r([25, 20, 5, 10], coat)
    r([27, 17, 3, 7], CREAM)
    body(coat, shade)
    head(coat, '#f29c52')
    r([7, 6, 5, 8], coat)
    r([7, 4, 2, 3], coat)
    r([21, 6, 4, 8], coat)
    r([23, 4, 2, 3], coat)
    r([8, 8, 2, 4], '#623b3b')
    r([22, 8, 2, 4], '#623b3b')
    r([8, 18, 5, 3], CREAM)
    r([20, 18, 5, 3], CREAM)
    r([11, 20, 11, 3], CREAM)
    r([14, 19, 5, 2], INK)
    r([10, 31, 4, 3], '#513337')
    r([19, 31, 4, 3], '#513337')
  } else if (species === 'piglet') {
    const coat = '#eba3ad',
      shade = '#b96787'
    r([23, 25, 5, 2], shade)
    r([27, 23, 2, 4], shade)
    r([25, 23, 3, 1], shade)
    body(coat, shade, '#f7c2bd')
    head(coat, '#ffd3c7')
    r([7, 8, 6, 5], coat)
    r([6, 9, 3, 6], coat)
    r([21, 8, 5, 5], coat)
    r([25, 9, 2, 6], coat)
    r([8, 10, 3, 3], shade)
    r([23, 10, 2, 3], shade)
    r([11, 18, 11, 5], '#d77e98')
    r([13, 19, 2, 2], '#783d62')
    r([18, 19, 2, 2], '#783d62')
    r([10, 32, 4, 2], '#783d62')
    r([19, 32, 4, 2], '#783d62')
  } else if (species === 'bunny') {
    const coat = '#e8dcd3',
      shade = '#b3a3aa'
    r([23, 26, 5, 5], '#fff5e9')
    body(coat, shade, '#fff6e8')
    head(coat, '#fff6e8')
    r([10, 2, 4, 11], coat)
    r([19, 2, 4, 11], coat)
    r([11, 4, 2, 7], ROSE)
    r([20, 4, 2, 7], ROSE)
    r([11, 18, 11, 4], '#fff6e8')
    r([15, 18, 3, 2], ROSE)
    r([16, 20, 1, 2], INK)
    r([14, 22, 2, 2], '#fff')
    r([17, 22, 2, 2], '#fff')
  } else if (species === 'hippo') {
    const coat = '#9697b5',
      shade = '#686984'
    r([23, 26, 4, 2], shade)
    body(coat, shade, '#beb6c8')
    r([7, 11, 19, 12], coat)
    r([8, 8, 5, 5], coat)
    r([21, 8, 5, 5], coat)
    r([9, 9, 2, 2], '#c18fa9')
    r([22, 9, 2, 2], '#c18fa9')
    r([6, 18, 21, 7], '#b5a9c1')
    r([7, 18, 19, 2], '#c9bdd2')
    r([9, 20, 2, 2], shade)
    r([22, 20, 2, 2], shade)
    r([11, 25, 2, 2], CREAM)
    r([21, 25, 2, 2], CREAM)
    eyes = [11, 14, 10]
    collar = [11, 27, 11, 1]
  } else {
    const coat = '#579878',
      shade = '#35655d'
    r([4, 19, 7, 9], shade)
    r([2, 17, 3, 9], shade)
    r([4, 20, 5, 3], '#a4c1a3')
    r([23, 19, 6, 9], shade)
    r([28, 17, 3, 9], shade)
    r([25, 20, 4, 3], '#a4c1a3')
    r([23, 30, 6, 3], shade)
    r([27, 27, 3, 5], coat)
    r([28, 25, 3, 2], '#d9bc76')
    body(coat, shade, '#d9bc76')
    head(coat, '#8bc6a2')
    r([8, 6, 3, 6], '#e9d49d')
    r([22, 6, 3, 6], '#e9d49d')
    r([14, 7, 4, 3], '#d9bc76')
    r([9, 18, 15, 5], '#80b58d')
    r([12, 18, 2, 1], shade)
    r([20, 18, 2, 1], shade)
    r([11, 22, 2, 2], CREAM)
    r([21, 22, 2, 2], CREAM)
  }
  const outlined = cells.map((row) => [...row])
  for (let y = 0; y < 36; y++)
    for (let x = 0; x < 32; x++)
      if (cells[y]?.[x]) {
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as const) {
          const row = outlined[y + dy]
          if (row && x + dx >= 0 && x + dx < 32 && !cells[y + dy]?.[x + dx]) row[x + dx] = INK
        }
      }
  return { outlined, eyes, collar }
}

export function getSpeciesGrid(species: PetSpecies): (string | null)[][] {
  const { outlined, eyes, collar } = drawRaw(species)
  const grid = outlined.map((row) => Array.from(row, (cell) => cell ?? null))
  for (let y = collar[1]; y < collar[1] + collar[3]; y++)
    for (let x = collar[0]; x < collar[0] + collar[2]; x++) {
      const row = grid[y]
      if (row) row[x] = '#4f7cff'
    }
  for (const x of [eyes[0], eyes[0] + eyes[2]]) {
    for (let y = eyes[1]; y < eyes[1] + 3; y++)
      for (let at = x; at < x + 2; at++) {
        const row = grid[y]
        if (row) row[at] = INK
      }
    const row = grid[eyes[1]]
    if (row) row[x] = '#fff9eb'
  }
  return grid
}

function draw(species: PetSpecies): PixelPet {
  const { outlined, eyes, collar } = drawRaw(species)
  const paths = new Map<string, string>()
  for (let y = 0; y < 36; y++)
    for (let x = 0; x < 32; ) {
      const color = outlined[y]?.[x],
        begin = x++
      if (!color) continue
      while (x < 32 && outlined[y]?.[x] === color) x++
      paths.set(color, `${paths.get(color) ?? ''}M${begin} ${y}h${x - begin}v1H${begin}z`)
    }
  return { layers: [...paths].map(([fill, d]) => ({ fill, d })), eyes, collar }
}
export const petPixels = Object.fromEntries(
  (['kitten', 'puppy', 'hamster', 'fox', 'piglet', 'bunny', 'hippo', 'dragon'] as const).map((s) => [
    s,
    draw(s),
  ]),
) as Record<PetSpecies, PixelPet>
