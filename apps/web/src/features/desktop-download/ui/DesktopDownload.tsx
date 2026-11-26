import { useQuery } from '@tanstack/react-query'
import { Button, SettingsGroup, SettingsRow } from '@/shared/ui'
import { desktopDownloadsQuery } from '../api/downloads'
import { appPlatforms } from '../lib/platform'

/** Раздел «Приложение»: установщики с того же сайта. Новая сборка в каталоге сервиса появляется здесь сама. */
export function DesktopDownload() {
  const query = useQuery(desktopDownloadsQuery)
  const data = query.data

  return (
    <SettingsGroup title="Приложения AURA" description="Установщики для Windows, macOS и Android.">
      {appPlatforms.map(({ id, name, requirements, format, download }) => {
        const file = data?.[id]
        const description = [file?.url ? `Сборка ${file.version}` : `Установщик ${format}`, requirements]
          .filter(Boolean)
          .join(' · ')
        return (
          <SettingsRow key={id} label={name} description={description}>
            {file?.url ? (
              <a className="btn btn--primary btn--sm" href={file.url}>
                <span className="btn__label">
                  <span className="btn__text">{download}</span>
                </span>
              </a>
            ) : (
              <span className="srow__desc">
                {query.isPending ? 'Загрузка…' : query.isError ? 'Данные недоступны' : 'Сборки пока нет'}
              </span>
            )}
          </SettingsRow>
        )
      })}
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
