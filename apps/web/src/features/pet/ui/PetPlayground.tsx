import type { EquippedItem, ShopItem } from '@aura/contracts'
import { ItemArt, PetArt } from '@/entities/shop'
import { Button } from '@/shared/ui'
import { usePetInteraction } from '../model/usePetInteraction'
import './pet.css'

export function PetPlayground({
  item,
}: {
  item: Pick<ShopItem | EquippedItem, 'name' | 'category' | 'rarity' | 'definition'>
}) {
  const pet = usePetInteraction(item)
  if (!pet.renderer?.species)
    return (
      <div className="pet-playground">
        <ItemArt item={item} />
        <p>Интерактивный предпросмотр этого питомца пока недоступен.</p>
      </div>
    )
  return (
    <div className="pet-playground">
      <button
        type="button"
        className="pet-playground__animal"
        aria-label={`Погладить: ${item.name}`}
        onClick={pet.click}
        onPointerMove={pet.gaze}
        onPointerLeave={pet.resetGaze}
        data-mood={pet.mood}
      >
        <PetArt
          species={pet.renderer.species}
          rarity={item.rarity}
          mood={pet.mood}
          animate={pet.animate}
          eyesRef={pet.eyesRef}
        />
      </button>
      <p>Коснись, чтобы погладить. Двойное нажатие — голос.</p>
      <div className="shop-actions">
        <Button onClick={pet.pet} icon="heart">
          Погладить
        </Button>
        <Button onClick={pet.voice} icon="headphones" disabled={!!pet.blocked} loading={pet.loadingVoice}>
          Голос
        </Button>
      </div>
      <p role="status">
        {pet.notice ||
          pet.blocked ||
          (pet.renderer.species === 'dragon'
            ? 'Негромкий сказочный рык — только по нажатию.'
            : 'Короткий звук настоящего животного — только по нажатию.')}
      </p>
    </div>
  )
}
