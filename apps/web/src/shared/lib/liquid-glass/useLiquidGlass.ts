import { type RefObject, useEffect, useId } from 'react'
import { TOUCH_QUERY } from '../useMediaQuery'
import { createDisplacementMap } from './displacementMap'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Преломление через url() в backdrop-filter поддерживают только Chromium-браузеры. */
const supportsRefraction = () =>
  typeof navigator !== 'undefined' &&
  // @ts-expect-error — userAgentData пока не во всех типах DOM
  !!navigator.userAgentData?.brands?.some((b: { brand: string }) => /Chromium/.test(b.brand))

let defsRoot: SVGSVGElement | null = null
const getDefsRoot = () => {
  if (!defsRoot) {
    defsRoot = document.createElementNS(SVG_NS, 'svg')
    defsRoot.setAttribute('width', '0')
    defsRoot.setAttribute('height', '0')
    defsRoot.setAttribute('aria-hidden', 'true')
    defsRoot.style.position = 'absolute'
    document.body.appendChild(defsRoot)
  }
  return defsRoot
}

export interface LiquidGlassOptions {
  /** CSS-переменная с силой матирования: --glass-frost или --glass-frost-dense */
  frostVar?: string
  /** Сила преломления; 0 — только матовое стекло */
  refraction?: number
  /** Ширина «линзы» у кромки, px */
  bezel?: number
  enabled?: boolean
}

/**
 * Подключает Liquid Glass к элементу: на Chromium — с преломлением, иначе — матовое стекло из CSS.
 * Пересчитывает карту при изменении размера элемента.
 */
export function useLiquidGlass<T extends HTMLElement>(
  ref: RefObject<T | null>,
  options: LiquidGlassOptions = {},
) {
  const { frostVar = '--glass-frost', refraction = 72, bezel = 26, enabled = true } = options
  const id = `lg-${useId().replace(/:/g, '')}`

  useEffect(() => {
    const el = ref.current
    if (!el || !enabled || refraction === 0 || !supportsRefraction()) return
    if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return
    // Телефоны и планшеты — только матовое стекло: карта преломления считается на процессоре при каждом
    // появлении панели (шторка открывалась рывком, кадр до 184 мс), а на маленьком экране преломления не видно
    if (window.matchMedia(TOUCH_QUERY).matches) return

    const filter = document.createElementNS(SVG_NS, 'filter')
    filter.setAttribute('id', id)
    filter.setAttribute('filterUnits', 'userSpaceOnUse')
    filter.setAttribute('color-interpolation-filters', 'sRGB')
    getDefsRoot().appendChild(filter)

    // Карта считается попиксельно на процессоре (панель 1366×700 — миллион точек), поэтому пересчитываем её
    // только при настоящей смене размера и один раз, когда размер устоялся: пока панель плавно меняет высоту
    // (выезд HUD, сцена звонка), старая карта чуть растягивается — глазу не видно, а кадры не теряются
    let last = ''
    let timer = 0
    const render = () => {
      if (
        document.documentElement.dataset.solid === 'true' ||
        document.documentElement.dataset.auraGlass === 'off'
      ) {
        el.style.backdropFilter = ''
        last = ''
        return
      }
      const { width, height } = el.getBoundingClientRect()
      const w = Math.round(width)
      const h = Math.round(height)
      if (!w || !h) return
      const radius = Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
      const key = `${w}x${h}r${radius}t${document.documentElement.dataset.theme}c${document.documentElement.dataset.auraTheme}g${document.documentElement.dataset.auraGlass}`
      if (key === last) return
      last = key
      filter.setAttribute('x', '0')
      filter.setAttribute('y', '0')
      filter.setAttribute('width', String(w))
      filter.setAttribute('height', String(h))
      filter.innerHTML = `<feImage href="${createDisplacementMap(w, h, radius, bezel)}" x="0" y="0" width="${w}" height="${h}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${refraction}" xChannelSelector="R" yChannelSelector="G"/>`
      const frost = getComputedStyle(el).getPropertyValue(frostVar).trim() || '2px'
      el.style.backdropFilter = `url(#${id}) blur(${frost}) saturate(170%)`
    }

    render()
    const later = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(render, 160)
    }
    const ro = new ResizeObserver(later)
    ro.observe(el)
    const mo = new MutationObserver(render)
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-solid', 'data-theme', 'data-aura-glass', 'data-aura-theme'],
    })
    return () => {
      window.clearTimeout(timer)
      ro.disconnect()
      mo.disconnect()
      filter.remove()
      el.style.backdropFilter = ''
    }
  }, [ref, id, frostVar, refraction, bezel, enabled])
}
