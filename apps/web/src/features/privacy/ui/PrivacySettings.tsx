import { legalOperator, legalPublicationStatus, legalVersion } from '@/shared/lib/legal/config'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button, SettingsGroup, SettingsRow } from '@/shared/ui'
import { useCookieNotice } from '../model/cookieNotice'
import { LegalLinks } from './LegalLinks'
import './privacy.css'

export function PrivacySettings() {
  const nav = useSettingsNav()
  return (
    <div className="privacy-settings">
      <SettingsGroup title="Документы и оператор">
        {legalPublicationStatus === 'draft' && (
          <p className="privacy-draft">
            Проекты документов от {legalVersion}. Сроки хранения, поставщики и порядок обработки уточняются
            перед утверждением.
          </p>
        )}
        <LegalLinks />
        <SettingsRow label={legalOperator.name} description={`${legalOperator.country} · Оператор AURA`}>
          <a className="privacy-contact" href={`mailto:${legalOperator.email}`}>
            {legalOperator.email}
          </a>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Cookies и локальные данные">
        <SettingsRow
          label="Вход, настройки и черновики"
          description="Cookies поддерживают сеанс. Настройки и некоторые черновики хранятся на этом устройстве. При очистке данных сайта локальные проекты могут быть потеряны."
          stack
        >
          <Button
            size="sm"
            onClick={() => {
              useCookieNotice.getState().show()
              nav.close()
            }}
          >
            Показать уведомление
          </Button>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Микрофон, камера и сообщения">
        <SettingsRow
          label="Разрешения устройства"
          description="Доступ к микрофону и камере управляется в настройках браузера или системы. Запись запускается действием в чате. При достижении лимита она отправляется автоматически — 5 минут для голосового и 1 минута для кружка. Отправленный материал доступен получателям переписки."
        />
        <SettingsRow
          label="Профиль и Steam"
          description="В настройках профиля доступны аватар, баннер и другие поля. Видимость связанной статистики Steam управляется в разделе Steam."
        />
      </SettingsGroup>
      <SettingsGroup title="Обращения по данным">
        <SettingsRow
          label="Доступ, исправление и отзыв согласия"
          description="В письме достаточно указать аккаунт и суть обращения. Пароль и коды входа отправлять не требуется."
          stack
        >
          <a className="btn btn--secondary btn--sm" href={`mailto:${legalOperator.email}`}>
            Написать оператору
          </a>
        </SettingsRow>
        <SettingsRow
          label="Удаление аккаунта"
          description="Действие подтверждается паролем. Капитану клана сначала требуется передать капитанство. Сроки очистки связанных материалов уточняются в политике."
        >
          <Button size="sm" onClick={() => nav.switchTo({ settings: 'account' })}>
            К удалению аккаунта
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </div>
  )
}
