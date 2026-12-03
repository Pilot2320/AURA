export type ThemeId = 'graphite-still' | 'polar-porcelain' | 'tea-leaf' | 'warm-sand' | 'lavender-hour' | 'sea-salt' | 'blueberry-evening' | 'terracotta-light' | 'pistachio-cream' | 'cherry-velvet' | 'copper-sunset' | 'tropical-silk' | 'northern-opal' | 'plum-nectar' | 'petrol-pearl' | 'polar-aurora' | 'moon-lagoon' | 'firefly-grove' | 'amethyst-dream' | 'stardust' | 'edo' | 'ink-dragon' | 'neon-cyberpunk' | 'pink-tenderness' | 'apple-maniac' | 'winter-express';
export interface ThemeDefinition { id: ThemeId; name: string; english: string; rarity: 'rare' | 'epic' | 'mythic' | 'legendary'; rarityLabel: string; defaultGlass: 'on'|'off'; shopRarity: 'blue' | 'pink' | 'gold' | 'red'; mode: 'dark' | 'light'; description: string; features: string[]; animated: boolean; rendererKey: string; tokens: Record<string,string>; number: string; }
export interface ThemeItem { category: string; rarity?: string; definition?: { renderer_key?: string }; }
export const themes: ThemeDefinition[];
export const themeById: Map<string,ThemeDefinition>;
export function resolveTheme(item: ThemeItem | null | undefined): ThemeDefinition | null;
export function applyTheme(id: ThemeId | null, options?: { motion?: 'auto'|'on'|'off'; quality?: 'auto'|'low'|'high'; glass?: 'auto'|'on'|'off'; onWinterTrain?: () => void; onWinterPause?: () => void }): { theme: ThemeDefinition; dispose(): void } | null;
