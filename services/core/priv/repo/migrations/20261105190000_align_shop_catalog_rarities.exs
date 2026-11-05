defmodule Core.Repo.Migrations.AlignShopCatalogRarities do
  use Ecto.Migration

  def up do
    execute("""
    UPDATE shop_items
    SET rarity = 'gold'
    WHERE id IN (
      'theme-aura-polar-aurora',
      'theme-aura-moon-lagoon',
      'theme-aura-firefly-grove',
      'theme-aura-amethyst-dream',
      'theme-aura-stardust'
    )
    """)

    execute("""
    UPDATE shop_items
    SET rarity = 'red'
    WHERE id IN (
      'theme-aura-edo',
      'theme-aura-ink-dragon',
      'theme-aura-neon-cyberpunk',
      'theme-aura-pink-tenderness',
      'theme-aura-apple-maniac'
    )
    """)

    execute("""
    UPDATE shop_items
    SET rarity = 'gold', price = 400
    WHERE category = 'avatar_frame' AND id LIKE '%mythic%'
    """)

    execute("""
    UPDATE shop_items
    SET rarity = 'red', price = 1000
    WHERE category = 'avatar_frame' AND id LIKE '%legendary%'
    """)

    execute("""
    UPDATE shop_items
    SET price = 400
    WHERE category = 'avatar' AND rarity = 'gold'
    """)

    execute("""
    UPDATE shop_items
    SET price = 1000
    WHERE category = 'avatar' AND rarity = 'red'
    """)

    execute("""
    UPDATE shop_items
    SET price = 400, name = REPLACE(name, 'легендарный', 'мифический')
    WHERE id IN (
      'sound_pack-classic-gold',
      'animation_pack-classic-gold',
      'nickname_style-classic-gold'
    )
    """)

    execute("""
    UPDATE shop_items
    SET price = 1000, name = REPLACE(name, 'мифический', 'легендарный')
    WHERE id IN (
      'sound_pack-classic-red',
      'animation_pack-classic-red',
      'nickname_style-classic-red'
    )
    """)

    execute("""
    UPDATE shop_items
    SET price = 2000
    WHERE category = 'pet' AND rarity = 'gold' AND id LIKE 'pet-%' AND id NOT LIKE 'pet-custom-%' AND id NOT LIKE 'pet-draft-%'
    """)

    execute("""
    UPDATE shop_items
    SET price = 5000
    WHERE category = 'pet' AND rarity = 'red' AND id LIKE 'pet-%' AND id NOT LIKE 'pet-custom-%' AND id NOT LIKE 'pet-draft-%'
    """)

    execute(fn -> Core.ReleaseCatalog.install!() end)
  end

  def down do
    :ok
  end
end
