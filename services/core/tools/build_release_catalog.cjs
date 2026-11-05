const fs = require('node:fs')
function arr(file, name) {
  const s = fs.readFileSync(file, 'utf8'),
    m = s.match(new RegExp(`export const ${name}[^=]*= *`))
  let t = s.slice(m.index + m[0].length),
    end = t.indexOf(' as const')
  if (end < 0) end = t.indexOf('\nexport ')
  return JSON.parse(t.slice(0, end).replace(/;\s*$/, ''))
}
const price = { blue: 40, pink: 150, gold: 400, red: 1000 }
const pets = arr('apps/web/src/entities/shop/lib/collectionManifest.ts', 'collectionSkins'),
  profiles = arr('apps/web/src/shared/ui/aura-profile/catalog.ts', 'profileArt'),
  themes = arr('apps/web/src/shared/themes/aura/catalog.js', 'themes')
const avatars = JSON.parse(fs.readFileSync('services/core/priv/avatar_renderers.json', 'utf8'))
const items = []
for (const p of pets) {
  const base = `/assets/aura/v1/packs/${p.id}/`
  items.push({
    id: `pet-${p.id.replaceAll('/', '-')}`,
    category: 'pet',
    rarity: p.rarity,
    name: p.name,
    price: price[p.rarity] * 5,
    definition: {
      renderer_key: 'pet-collection-v1',
      species: p.species,
      animated: true,
      sound_key: 'pet-collection-voice',
      assets: {
        art: `${base}render.json`,
        portrait: `${base}portrait.png`,
        voice: `${base}audio/pet.wav`,
        jump: `${base}audio/jump.wav`,
        land: `${base}audio/land.wav`,
      },
    },
  })
}
for (const p of profiles) {
  const category = p.kind === 'avatar' ? 'avatar' : 'avatar_frame'
  const assets =
    category === 'avatar'
      ? avatars.find((x) => x.renderer_key === p.rendererKey).assets
      : { art: p.assetUrl, preview: `/assets/aura-profile/v1/posters/${p.id}.png` }
  items.push({
    id: p.id,
    category,
    rarity: p.shopRarity,
    name: p.name,
    price: price[p.shopRarity],
    definition: { renderer_key: p.rendererKey, animated: true, assets },
  })
}
for (const t of themes)
  items.push({
    id: `theme-aura-${t.id}`,
    category: 'theme',
    rarity: t.shopRarity,
    name: t.name,
    price: price[t.shopRarity],
    definition: {
      renderer_key: t.rendererKey,
      animated: t.animated,
      assets: { preview: `/assets/aura-themes/v1/${t.id}.svg` },
    },
  })
for (const category of ['sound_pack', 'animation_pack', 'nickname_style'])
  for (const rarity of Object.keys(price)) {
    const id = `${category}-classic-${rarity}`
    items.push({
      id,
      category,
      rarity,
      name:
        {
          sound_pack: 'Набор звуков',
          animation_pack: 'Набор анимаций',
          nickname_style: 'Оформление никнейма',
        }[category] +
        ' · ' +
        { blue: 'редкий', pink: 'эпический', gold: 'мифический', red: 'легендарный' }[rarity],
      price: price[rarity],
      definition: {
        renderer_key: id,
        animated: category === 'animation_pack',
        species: null,
        sound_key: null,
      },
    })
  }
if (items.length !== 821 || new Set(items.map((x) => x.id)).size !== 821) throw Error('Unexpected catalog')
for (const i of items)
  for (const url of Object.values(i.definition.assets ?? {}))
    if (!fs.existsSync(`apps/web/public${url}`)) throw Error(`Missing actual asset ${url}`)
fs.writeFileSync(
  'services/core/priv/release_catalog_v1.json',
  `${JSON.stringify(
    items.sort((a, b) => a.id.localeCompare(b.id)),
    null,
    2,
  )}\n`,
)
console.log(
  JSON.stringify({
    items: items.length,
    pets: pets.length,
    avatars: 72,
    frames: 72,
    themes: themes.length,
    implementedPacksAndNicknames: 12,
    allAssetFilesExist: true,
  }),
)
