import { useQuery } from '@tanstack/react-query'
import { Button, SettingsGroup, SettingsRow } from '@/shared/ui'
import { desktopDownloadsQuery } from '../api/downloads'

/** Раздел «Приложение»: установщики с того же сайта. Новая сборка в каталоге сервиса появляется здесь сама. */
export function DesktopDownload() {
  const query = useQuery(desktopDownloadsQuery)
  const data = query.data

  return (
    <SettingsGroup
      title="Приложение для компьютера"
      description="AURA для macOS и Windows с автоматической проверкой обновлений."
    >
      <SettingsRow
        label="macOS"
        description={data?.mac ? `Сборка ${data.mac.version}, Apple Silicon` : 'Образ диска .dmg'}
      >
        {data?.mac ? (
          <a className="btn btn--primary btn--sm" href={data.mac.url}>
            <span className="btn__label">
              <span className="btn__text">Скачать для Mac</span>
            </span>
          </a>
        ) : (
          <span className="srow__desc">
            {query.isPending ? 'Загрузка…' : query.isError ? 'Данные недоступны' : 'Сборки для Mac пока нет'}
          </span>
        )}
      </SettingsRow>
      <SettingsRow
        label="Windows"
        description={data?.windows ? `Сборка ${data.windows.version}, 64-bit` : 'Установщик .exe'}
      >
        {data?.windows ? (
          <a className="btn btn--primary btn--sm" href={data.windows.url}>
            <span className="btn__label">
              <span className="btn__text">Скачать для Windows</span>
            </span>
          </a>
        ) : (
          <span className="srow__desc">
            {query.isPending
              ? 'Загрузка…'
              : query.isError
                ? 'Данные недоступны'
                : 'Сборки для Windows пока нет'}
          </span>
        )}
      </SettingsRow>
      {data?.notes ? <SettingsRow label="Что в этой сборке" description={data.notes} /> : null}
      {query.isError ? (
        <SettingsRow label="Не удалось загрузить сборки">
          <Button size="sm" loading={query.isFetching} onClick={() => void query.refetch()}>
            Повторить загрузку
          </Button>
        </SettingsRow>
      ) : null}
    </SettingsGroup>
  )
}
