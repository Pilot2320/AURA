import type { ShopCategory, ShopRarity } from '@aura/contracts'

/** Hand-drawn product plates; tint comes from the known rarity, never from executable catalogue data. */
export function CosmeticArt({
  category,
  rarity,
  animated = false,
}: {
  category: ShopCategory
  rarity: ShopRarity
  animated?: boolean
}) {
  return (
    <svg
      className="item-art__illustration"
      viewBox="0 0 160 128"
      aria-hidden="true"
      data-product-art={category}
    >
      {category === 'avatar_frame' ? (
        <>
          <path
            d="m46 19 68 0 19 23v43l-24 25H51L27 85V42z"
            fill="#151524"
            stroke="var(--item-b)"
            strokeWidth="4"
          />
          <path
            d="m51 29 56 0 16 18v33l-19 20H56L37 80V47z"
            fill="#343148"
            stroke="var(--item-a)"
            strokeWidth="2"
          />
          <path d="M55 46h50v35H55z" fill="#655b79" />
          <path d="M64 38h32v8H64zM47 54h8v19h-8zm58 0h8v19h-8z" fill="#ada5b6" />
          <path d="M63 55h34v7H63zM61 75h38v6H61z" fill="#d4cad6" />
          <path d="M64 55h11v4H64zm21 0h11v4H85z" fill="var(--item-a)" />
          <path
            d="m22 38 20-22 9 9-21 23zm97-22 19 22-8 10-20-23zM24 87l23 23 8-9-22-22zm110-8-22 22 9 9 21-23z"
            fill="var(--item-b)"
            stroke="var(--item-a)"
            strokeWidth="2"
          />
          {rarity === 'gold' && <path d="m62 16 6 5 12-13 12 13 7-5-5 17H67z" fill="var(--item-a)" />}
          {animated && (
            <path
              d="m19 20 3-7 3 7 7 3-7 3-3 7-3-7-7-3zm117 72 3-7 3 7 7 3-7 3-3 7-3-7-7-3z"
              fill="var(--item-a)"
            />
          )}
        </>
      ) : category === 'sound_pack' ? (
        <>
          <path d="M40 68V52a40 40 0 0 1 80 0v16" fill="none" stroke="#181723" strokeWidth="17" />
          <path d="M40 62V52a40 40 0 0 1 80 0v10" fill="none" stroke="var(--item-b)" strokeWidth="9" />
          <path d="M29 62h22v37H29zm80 0h22v37h-22z" fill="#242236" stroke="var(--item-a)" strokeWidth="3" />
          <path d="M35 69h8v23h-8zm82 0h8v23h-8z" fill="var(--item-b)" />
          <path d="M61 72v15m8-24v33m9-40v47m9-35v25m9-19v13" stroke="var(--item-a)" strokeWidth="4" />
          <path d="M116 101v7H91" fill="none" stroke="var(--item-b)" strokeWidth="4" />
          <rect x="80" y="104" width="16" height="7" rx="3" fill="var(--item-a)" />
        </>
      ) : category === 'animation_pack' && rarity === 'blue' ? (
        <>
          <ellipse cx="80" cy="67" rx="48" ry="33" fill="none" stroke="var(--item-b)" strokeWidth="8" />
          <ellipse cx="80" cy="67" rx="34" ry="23" fill="none" stroke="var(--item-a)" strokeWidth="3" />
          <path d="m80 38 21 29-21 29-21-29z" fill="var(--item-b)" />
          <path d="m80 47 14 20-14 20zM29 36l4-8 4 8-4 8zm95 53 4-8 4 8-4 8z" fill="var(--item-a)" />
        </>
      ) : category === 'animation_pack' && rarity === 'pink' ? (
        <>
          <path d="m80 15 46 39-18 47-48 12-26-48z" fill="none" stroke="var(--item-b)" strokeWidth="3" />
          <path d="m80 30 31 30-31 43-31-43z" fill="var(--item-b)" />
          <path d="m80 30 31 30-31 43z" fill="var(--item-a)" />
          <path d="M49 60h62M80 30v73" stroke="#fff" opacity=".55" strokeWidth="2" />
        </>
      ) : category === 'animation_pack' && rarity === 'gold' ? (
        <>
          <ellipse cx="80" cy="79" rx="55" ry="23" fill="none" stroke="var(--item-b)" strokeWidth="6" />
          <ellipse cx="80" cy="79" rx="42" ry="14" fill="none" stroke="var(--item-a)" strokeWidth="2" />
          <path d="m80 20 22 44-22 26-22-26z" fill="var(--item-a)" />
          <path d="m80 20 22 44-22 26z" fill="var(--item-b)" />
          <path d="m30 36 4-8 4 8-4 8zm94-9 4-8 4 8-4 8z" fill="var(--item-a)" />
        </>
      ) : category === 'animation_pack' ? (
        <>
          <path
            d="m24 87 38-35M21 70l31-28m-11 66 30-28"
            stroke="var(--item-b)"
            strokeWidth="7"
            opacity=".45"
          />
          <path d="m53 82 39-64 19 20-39 61z" fill="var(--item-a)" />
          <path d="m72 99 39-61-5 38-22 24z" fill="var(--item-b)" />
          <path d="m54 79-13 23 15 10 16-23" fill="#61566d" stroke="var(--item-a)" strokeWidth="2" />
          <path d="m101 83 8 7 14-16-10-8zM122 34l7-12 7 12-7 12zM31 36l5-8 6 8-6 8z" fill="var(--item-a)" />
          <path d="m42 116 65-7 27-20" fill="none" stroke="var(--item-b)" strokeWidth="3" />
        </>
      ) : (
        <>
          <path d="m19 28 111-10 16 81-111 12z" fill="#1c192a" stroke="var(--item-b)" strokeWidth="3" />
          <path d="m24 32 13 75 16-2-13-75z" fill="var(--item-b)" />
          <path d="m46 33 79-7 3 17-79 7z" fill="#43395b" />
          <path d="m51 60 42-4 4 36-40 4z" fill="var(--item-b)" opacity=".7" />
          <path d="m102 56 28-3 6 35-28 3z" fill="#373348" />
          <path
            d="m58 65 26-2m-24 10 22-2m-20 10 20-2m-18 10 15-2m32-25 13-1m-12 9 13-1m-12 9 13-1"
            stroke="var(--item-a)"
            strokeWidth="3"
          />
          <path d="m29 39 5-1m-2 13 5-1m-2 13 5-1" stroke="var(--item-a)" strokeWidth="5" />
        </>
      )}
    </svg>
  )
}
