from pathlib import Path
import json,hashlib
root=Path(__file__).resolve().parents[2]
p=root/'AURA Profile'
manifest=json.loads((p/'manifest.json').read_text())
rarities={'rare':'blue','epic':'pink','mythic':'gold','legendary':'red'}
items=[]
for x in manifest:
 items.append({**x,'id':f"aura-{x['kind']}-{x['theme']}-{x['rarity']}",'rendererKey':f"{x['kind']}-aura-{x['theme']}-{x['rarity']}-v1",'shopRarity':rarities[x['rarity']],'shopCategory':'avatar_frame' if x['kind']=='frame' else None,'assetUrl':'/aura-profile/'+x['file'],'previews':{bg:f"previews/{x['theme']}/{x['rarity']}-{x['kind']}-{bg}.png" for bg in ['dark','light']}})
(p/'catalog.json').write_text(json.dumps(items,ensure_ascii=False,indent=2)+'\n')
(p/'integration').mkdir(exist_ok=True)
# Stable allowlist independent of server URLs.
(p/'integration/catalog.ts').write_text('export const profileArt = '+json.dumps([{k:x[k] for k in ['id','kind','rendererKey','shopRarity','assetUrl','name']} for x in items],ensure_ascii=False,indent=2)+' as const;\n')
themes=json.loads((root/'AURA Themes/theme-pack/catalog.json').read_text())
lines=['# AURA · дизайн для фронтендера','','**25 тем интерфейса · 72 рамки · 72 аватара. Питомцев в поставке нет.**','','![Обзор 25 тем](handoff/overview-themes.jpg)','','![Примеры рамок и аватаров](handoff/overview-profile.jpg)','','1. Прочитайте [пошаговую инструкцию](handoff/FRONTEND-HANDOFF.md).','2. Посмотрите [25 тем со скриншотами](AURA%20Themes/PREVIEWS.md).','3. Посмотрите [72 рамки и 72 аватара с превью](AURA%20Profile/PREVIEWS.md).','4. Проверьте [состав и контрольные суммы](handoff/VALIDATION.md).','','## Что передать разработчику','','Можно передать ссылку на эту ветку целиком либо скачать ZIP через **Code → Download ZIP**. Для подключения дизайна не требуется копировать серверы из этой ветки. Исходные файлы приложения сохранены как контекст; работа ведётся в актуальной ветке frontend.','','| Папка | Назначение |','|---|---|','| `AURA Themes/theme-pack` | Готовый модуль 25 тем |','| `AURA Themes/integration` | Патч подключения к frontend и исторический патч |','| `AURA Themes/gallery`, `vendor`, `index.html` | Демонстрационная галерея тем |','| `AURA Themes/previews/themes` | 50 скриншотов: desktop и mobile для каждой темы |','| `AURA Profile/<серия>/<редкость>` | 144 оригинальных анимированных SVG |','| `AURA Profile/integration` | Пример React-компонента, стили и allowlist |','| `AURA Profile/previews` | 288 изображений: тёмный и светлый фон для каждого SVG |','| `handoff` | Инструкция, проверки и инструменты воспроизведения |','','## Быстрый просмотр','','Из корня поставки: `python3 -m http.server 8080 --bind 127.0.0.1`. Откройте http://127.0.0.1:8080/handoff/index.html. GitHub показывает PNG и Markdown, но не исполняет интерактивную галерею.','','Скриншоты тем сняты в демонстрационной оболочке, это не подтверждение работы production-приложения. SVG сохраняют анимацию; PNG служат только превью. Серверное владение, экипировка и экономика подключаются разработчиками по инструкции.']
(root/'README.md').write_text('\n'.join(lines)+'\n')
lines=['# 25 тем AURA','','Для каждой темы — desktop 1440 × 1000 и mobile 390 × 844. Скриншоты демонстрационной оболочки; анимацию смотрите в галерее.','','[Инструкция](../handoff/FRONTEND-HANDOFF.md) · [Галерея](index.html)','']
for t in themes:
 lines += [f"## {t['number']}. {t['name']}",'',f"{t['rarityLabel']} · {'Анимированная' if t['animated'] else 'Статичная'} · `{t['rendererKey']}`",'',t['description'],'',f"![{t['name']} — desktop](previews/themes/{t['id']}-desktop.png)",'',f"![{t['name']} — mobile](previews/themes/{t['id']}-mobile.png)",'']
(root/'AURA Themes/PREVIEWS.md').write_text('\n'.join(lines))
lines=['# Рамки и аватары AURA','','18 серий × 4 редкости × 2 вида = 144 SVG. Для каждого файла — два PNG на разных фонах. Рамки показаны с тестовым аватаром A, который не входит в SVG.','','[Инструкция](../handoff/FRONTEND-HANDOFF.md) · [Оригинальная галерея](index.html)','']
for theme in dict.fromkeys(x['theme'] for x in items):
 group=[x for x in items if x['theme']==theme]
 lines += [f"## {group[0]['themeLabel']} · `{theme}`",'']
 for rarity in rarities:
  pair=[x for x in group if x['rarity']==rarity]
  lines += [f"### {pair[0]['rarityLabel']} · {pair[0]['name']}",'']
  for x in pair:
   label='Аватар' if x['kind']=='avatar' else 'Рамка'
   lines += [f"**{label}** · [SVG]({x['file']}) · `{x['rendererKey']}`",'',f"![{label}: тёмный фон]({x['previews']['dark']})",'',f"![{label}: светлый фон]({x['previews']['light']})",'']
(p/'PREVIEWS.md').write_text('\n'.join(lines))
(root/'handoff/index.html').write_text('''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AURA · Frontend handoff</title><style>body{background:#111722;color:#edf2fa;font:18px/1.7 system-ui;max-width:900px;padding:40px;margin:auto}a{color:#a9caff}li{margin:22px 0}small{color:#a2adbf}</style><h1>AURA / FRONTEND HANDOFF</h1><p>25 тем · 72 рамки · 72 аватара</p><ul><li><a href="../AURA%20Themes/index.html">Интерактивная галерея тем</a></li><li><a href="../AURA%20Profile/index.html">Интерактивная галерея рамок и аватаров</a></li></ul><p>Подключение: FRONTEND-HANDOFF.md рядом с этим файлом.</p><small>Галереи — демонстрация дизайна. Серверные покупки и экипировка здесь не выполняются.</small></html>''')
print('Catalogues and preview documentation generated:',len(themes),len(items))
