/**
 * Лёгкий вход фичи — только настройки и акценты, без экранов: им пользуется корень приложения (тема до входа).
 * Полный index тянет за собой экран настроек со стилями и сущностями — гостю на странице входа он не нужен
 */
export { accentVars } from './model/accents'
export { type MotionLevel, useAppearance } from './model/appearanceStore'
