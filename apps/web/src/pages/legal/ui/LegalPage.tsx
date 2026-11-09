import { Link, useParams } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { LegalLinks } from '@/features/privacy/ui/LegalLinks'
import { legalOperator, legalPublicationStatus, legalVersion } from '@/shared/lib/legal/config'
import { findLegalDocument } from '@/shared/lib/legal/documents'
import './LegalPage.css'

export function LegalPage() {
  const { documentId } = useParams({ strict: false }) as { documentId?: string }
  const legalDocument = findLegalDocument(documentId ?? '')
  const scroll = useRef<HTMLElement>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${legalDocument?.title ?? 'Документ не найден'} · AURA`
    scroll.current?.scrollTo({ top: 0 })
    return () => {
      document.title = previousTitle
    }
  }, [legalDocument])

  return (
    <main className="legal-page" ref={scroll}>
      <div className="legal-page__container">
        <header className="legal-page__header">
          <Link to="/" className="legal-page__brand">
            AURA
          </Link>
          <a className="privacy-contact" href={`mailto:${legalOperator.email}`}>
            {legalOperator.email}
          </a>
        </header>
        <LegalLinks />
        {legalDocument ? (
          <>
            <header className="legal-page__intro">
              <p className="legal-page__version">
                {legalPublicationStatus === 'draft' ? 'Проект документа' : 'Действующий документ'} ·{' '}
                <time dateTime={legalVersion}>{legalVersion.split('-').reverse().join('.')}</time>
              </p>
              <h1>{legalDocument.title}</h1>
              <p>{legalDocument.description}</p>
            </header>
            {legalPublicationStatus === 'draft' && (
              <aside className="privacy-draft" aria-label="Статус документа">
                Проект для согласования. Перед утверждением требуется подтвердить цели и основания обработки,
                сроки хранения, поставщиков, расположение данных и порядок удаления. Подтверждение согласий
                при регистрации будет включено после утверждения документов и подключения серверного хранения.
              </aside>
            )}
            <div className="legal-page__layout">
              <nav className="legal-page__toc" aria-label="Содержание документа">
                <h2>Содержание</h2>
                <ol>
                  {legalDocument.sections.map((section) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`}>{section.title}</a>
                    </li>
                  ))}
                </ol>
              </nav>
              <article className="legal-page__body" aria-label={legalDocument.title}>
                {legalDocument.sections.map((section, index) => (
                  <section key={section.id} id={section.id}>
                    <h2>
                      {index + 1}. {section.title}
                    </h2>
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {section.items && (
                      <ul>
                        {section.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </article>
            </div>
          </>
        ) : (
          <section className="legal-page__intro">
            <h1>Документ не найден</h1>
            <p>Доступные документы перечислены в меню выше.</p>
          </section>
        )}
        <footer className="legal-page__footer">
          <p>
            {legalOperator.name} · {legalOperator.country}
          </p>
          <Link to="/login" className="btn btn--secondary btn--md">
            Открыть AURA
          </Link>
        </footer>
      </div>
    </main>
  )
}
