import type { EquippedItem, ShopCategory } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { activeShopCategories, categoryNames, ItemArt, rarityNames, shopQueries } from '@/entities/shop'
import { Avatar, Nick, userQueries } from '@/entities/user'
import { Button, Icon, type IconName } from '@/shared/ui'
import './MyLook.css'

const slotNames: Partial<Record<ShopCategory, string>> = {
  theme: 'Тема',
  avatar: 'Аватар',
  avatar_frame: 'Рамка',
  pet: 'Питомец',
}
const slotIcons: Partial<Record<ShopCategory, IconName>> = {
  theme: 'palette',
  avatar: 'user',
  avatar_frame: 'crown',
  pet: 'heart',
}

export function MyLook({
  uid,
  equipped,
  disabled,
  petsEnabled,
  onRemove,
  onChoose,
  onEditProfile,
  onBrowse,
}: {
  uid: string
  equipped: EquippedItem[]
  disabled: boolean
  petsEnabled: boolean
  onRemove: (item: EquippedItem) => void
  onChoose: (category: ShopCategory) => void
  onEditProfile: () => void
  onBrowse: () => void
}) {
  const profile = useQuery(userQueries.me())
  const appearance = useQuery(shopQueries.appearance(uid, uid))
  const me = profile.data?.id === uid ? profile.data : undefined
  const avatar = equipped.find((item) => item.category === 'avatar')
  const source = avatar ? 'Аватар из инвентаря' : me?.avatarUrl ? 'Загруженное фото' : 'Базовый аватар'
  const slots = [...new Set([...activeShopCategories, ...equipped.map((item) => item.category)])]
  const defaults: Partial<Record<ShopCategory, string>> = {
    theme: 'Базовая тема AURA',
    avatar: me ? source : 'Аватар профиля',
    avatar_frame: 'Без рамки',
    pet: 'Питомец не выбран',
  }

  return (
    <section className="my-look" aria-label="Мой образ">
      <div className="my-look__intro">
        <p>Текущий вид и надетые предметы. Другие образы доступны в коллекции ниже.</p>
        <Button size="sm" variant="ghost" icon="chevronDown" onClick={onBrowse}>
          Все мои предметы
        </Button>
      </div>
      <div className="my-look__layout">
        <div
          className="my-look__profile surface-soft"
          aria-busy={profile.isFetching || appearance.isFetching}
        >
          {me && !appearance.isError ? (
            <>
              <div className="my-look__identity">
                {me.bannerUrl && <img className="my-look__banner" src={me.bannerUrl} alt="" />}
                <Avatar user={me} size={64} card={false} />
                <div className="my-look__name">
                  <Nick user={me} wrap />
                  <small>{source}</small>
                </div>
              </div>
              <p className="my-look__note">
                {me.bannerUrl ? 'Загруженный баннер профиля' : 'Стандартная шапка профиля'}
              </p>
            </>
          ) : profile.isPending ? (
            <p className="my-look__note" role="status">
              Загрузка профиля…
            </p>
          ) : (
            <div className="my-look__profile-error" role="alert">
              <p>Не удалось загрузить вид профиля.</p>
              <Button
                size="sm"
                loading={profile.isFetching || appearance.isFetching}
                onClick={() => {
                  void profile.refetch()
                  void appearance.refetch()
                }}
              >
                Повторить
              </Button>
            </div>
          )}
          {me && appearance.isFetching && (
            <p className="my-look__note" role="status">
              Обновление вида…
            </p>
          )}
          <Button size="sm" icon="pencil" onClick={onEditProfile}>
            Аватар и баннер
          </Button>
          <p className="my-look__note">Свои изображения загружаются в данных профиля.</p>
        </div>
        <div className="my-look__slots">
          {slots.map((slot) => {
            const item = equipped.find((entry) => entry.category === slot)
            return (
              <article
                className="my-look__slot surface-soft"
                key={slot}
                data-look-slot={slot}
                aria-label={slotNames[slot] ?? categoryNames[slot]}
              >
                <h3>{slotNames[slot] ?? categoryNames[slot]}</h3>
                <div className="my-look__item">
                  {item ? (
                    <ItemArt item={item} compact />
                  ) : slot === 'avatar' && me ? (
                    <Avatar user={me} size={44} card={false} />
                  ) : (
                    <span className="my-look__default" aria-hidden="true">
                      <Icon name={slotIcons[slot] ?? 'gem'} size={24} />
                    </span>
                  )}
                  <div>
                    <b>{item?.name ?? defaults[slot]}</b>
                    {item && <small>{rarityNames[item.rarity]}</small>}
                  </div>
                </div>
                {slot === 'avatar' && item && (
                  <p className="my-look__note">
                    После снятия {me?.avatarUrl ? 'появится загруженное фото.' : 'появится аватар профиля.'}
                  </p>
                )}
                {slot === 'theme' && item && (
                  <p className="my-look__note">После снятия вернётся базовая тема AURA.</p>
                )}
                {slot === 'pet' && item && !petsEnabled && (
                  <p className="my-look__note">Показ питомца выключен.</p>
                )}
                <div className="my-look__actions">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => (activeShopCategories.includes(slot) ? onChoose(slot) : onBrowse())}
                  >
                    {activeShopCategories.includes(slot) ? (item ? 'Заменить' : 'Выбрать') : 'Коллекция'}
                  </Button>
                  {item && (
                    <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onRemove(item)}>
                      Снять
                    </Button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
