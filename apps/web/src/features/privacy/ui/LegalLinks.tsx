import { legalLinks } from '@/shared/lib/legal/config'
import './privacy.css'

export function LegalLinks() {
  return (
    <nav className="legal-links" aria-label="Документы AURA">
      {legalLinks.map((document) => (
        <a key={document.id} href={`/legal/${document.id}`} target="_blank" rel="noopener noreferrer">
          {document.label}
        </a>
      ))}
    </nav>
  )
}
