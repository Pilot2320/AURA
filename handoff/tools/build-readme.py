from pathlib import Path
import json
root=Path(__file__).resolve().parents[2]
themes=json.loads((root/'AURA Themes/theme-pack/catalog.json').read_text())
items=json.loads((root/'AURA Profile/catalog.json').read_text())
original=(root/'handoff/templates/project-readme.md').read_text()
lines=['# AURA','','Мессенджер для игроков: кланы, каналы, голосовые лобби, стримы и турниры.','','В этом README объединены документация основного проекта и каталог дизайна для фронтендера. В поставке **25 тем интерфейса, 72 рамки, 72 аватара и 640 персонажей из первоначальной коллекции**.','','## Оглавление','','- [Документация основного проекта](#project-documentation)','- [Как передать и подключить дизайн](#frontend-handoff)','- [640 персонажей из первого README](#original-characters)','- [25 тем интерфейса](#interface-themes)']
for t in themes:lines += [f"  - [{t['number']}. {t['name']}](#theme-{t['id']})"]
lines += ['- [18 серий рамок и аватаров](#profile-series)']
for key in dict.fromkeys(x['theme'] for x in items):
 group=[x for x in items if x['theme']==key]
 lines += [f"  - [{group[0]['themeLabel']}](#profile-{key})"]
lines += ['','<a id="project-documentation"></a>','## Документация основного проекта','','Ниже сохранён прежний раздел документации AURA: описание, быстрый старт, запуск сервисов, структура репозитория и ссылки. Он относится к основному приложению; дизайн подключается по отдельной инструкции ниже.','','<details>','<summary>Открыть прежнюю документацию проекта целиком</summary>','',original.rstrip(),'','</details>','','<a id="frontend-handoff"></a>','## Как передать и подключить дизайн','','Передайте фронтендеру эту ветку или скачайте её через **Code → Download ZIP**. Начать работу следует с [подробной инструкции](handoff/FRONTEND-HANDOFF.md). Она описывает точные пути копирования, патч тем, SVG-геометрию, экипировку, серверные доработки и проверки.','','| Материалы | Где находятся |','|---|---|','| Модуль 25 тем | [AURA Themes/theme-pack](AURA%20Themes/theme-pack) |','| Патч к frontend v2.23.0 | [frontend-integration.patch](AURA%20Themes/integration/frontend-integration.patch) |','| Каталог тем | [catalog.json](AURA%20Themes/theme-pack/catalog.json) |','| Оригиналы 72 рамок и 72 аватаров | [AURA Profile](AURA%20Profile) |','| Каталог профильных предметов | [catalog.json](AURA%20Profile/catalog.json) |','| Пример React-компонента и allowlist | [AURA Profile/integration](AURA%20Profile/integration) |','| Проверки и контрольные суммы | [VALIDATION.md](handoff/VALIDATION.md) |','','Для живого просмотра выполните из корня `python3 -m http.server 8080 --bind 127.0.0.1` и откройте [галерею](http://127.0.0.1:8080/handoff/index.html). Скриншоты ниже показывают демонстрационную оболочку, а SVG сохраняют оригинальную анимацию.','','Патч тем проверен на frontend-коммите `af048b8` (v2.23.0). В магазине рамки используют категорию `avatar_frame`; отдельного слота покупного аватара пока нет. Порядок согласования серверного слота описан в инструкции.','','<a id="interface-themes"></a>','## 25 тем интерфейса','','Темы меняют оформление всего интерфейса. У каждой — собственная палитра и renderer key. 10 редких и 5 эпических тем статичны; 5 мифических и 5 легендарных анимированы. У всех стекло включено по умолчанию с учётом предпочтений пользователя.']
for t in themes:
 tok=t['tokens'];art=f"AURA%20Themes/theme-pack/assets/{t['id']}.svg"
 lines += ['',f'<a id="theme-{t["id"]}"></a>',f"### {t['number']}. {t['name']}",'',t['description'],'',f"**Детали оформления:** {'; '.join(t['features'])}.",'','| Параметр | Значение |','|---|---|',f"| Редкость | {t['rarityLabel']} · `{t['shopRarity']}` |",f"| Режим | {'Светлый' if t['mode']=='light' else 'Тёмный'} |",f"| Фон / акцент / основной текст | `{tok['--bg']}` / `{tok['--accent']}` / `{tok['--text']}` |",f"| Движение | {'Анимированная сцена; отключается по настройкам движения' if t['animated'] else 'Статичный фон; отдельный анимационный canvas не создаётся'} |",f"| Renderer key | `{t['rendererKey']}` |",f"| Исходный рисунок | [assets/{t['id']}.svg]({art}) |",'']
 if t['id']=='ink-dragon':lines += ['Для движущегося дракона дополнительно используется [локальная PNG-текстура](AURA%20Themes/theme-pack/assets/ink-dragon-minimal.png) и `warp.js`. [Описание художественного решения](AURA%20Themes/docs/ART-DIRECTION.md).','']
 if t['id']=='neon-cyberpunk':lines += ['В OLED-версии фон остаётся чёрным `#000000`; не заменяйте его серой подложкой при подключении. [Заметки по неоновой теме](AURA%20Themes/docs/NEON-REDESIGN.md).','']
 lines += [f"**Скриншоты: {t['name']}**",'','| Desktop · 1440 × 1000 | Mobile · 390 × 844 |','|---|---|',f"| ![{t['name']} — desktop](AURA%20Themes/previews/themes/{t['id']}-desktop.png) | ![{t['name']} — mobile](AURA%20Themes/previews/themes/{t['id']}-mobile.png) |",'',f"**Подключение:** используйте ключ `{t['rendererKey']}` и редкость `{t['shopRarity']}` из серверной экипировки. [Общая инструкция для тем](handoff/FRONTEND-HANDOFF.md#4-подключить-темы).",'','[↑ К списку тем](#interface-themes)']
lines += ['','<a id="profile-series"></a>','## 18 серий рамок и аватаров','','Это профильная графика, отдельная от 25 тем интерфейса. В каждой серии четыре редкости: редкая, эпическая, мифическая и легендарная. На каждую редкость приходятся один аватар и одна рамка. Всего 72 аватара и 72 рамки.','','Все оригиналы — анимированные SVG с `viewBox="0 0 256 256"`. Рамки имеют прозрачный центр; буква A на превью — тестовая заглушка. Для каждого предмета есть отдельные тёмное и светлое превью, а также [статичный прозрачный постер](AURA%20Profile/posters) для режима без движения.','','[Инструкция подключения профильной графики](handoff/FRONTEND-HANDOFF.md#5-подключить-аватары-и-рамки).']
for i,key in enumerate(dict.fromkeys(x['theme'] for x in items),1):
 group=[x for x in items if x['theme']==key];label=group[0]['themeLabel']
 lines += ['',f'<a id="profile-{key}"></a>',f'### {i:02d}. {label}','',f"Серия **«{label}»** содержит четыре варианта оформления: "+'; '.join(next(x for x in group if x['rarity']==r)['name'] for r in ['rare','epic','mythic','legendary'])+'. Для каждого варианта подготовлены самостоятельные аватар и рамка.','',f"Оригиналы находятся в [`AURA Profile/{key}`](AURA%20Profile/{key}). В серии **4 аватара и 4 рамки**.",'','| Редкость | Вариант | Аватар | Рамка |','|---|---|---|---|']
 for rarity in ['rare','epic','mythic','legendary']:
  a=next(x for x in group if x['rarity']==rarity and x['kind']=='avatar');f=next(x for x in group if x['rarity']==rarity and x['kind']=='frame')
  lines += [f"| {a['rarityLabel']} · `{a['shopRarity']}` | {a['name']} | [Оригинальный SVG](AURA%20Profile/{a['file']}) | [Оригинальный SVG](AURA%20Profile/{f['file']}) |"]
 lines += ['',f"**Ключи рендеринга:** `avatar-aura-{key}-<rarity>-v1` и `frame-aura-{key}-<rarity>-v1`, где `<rarity>` — `rare`, `epic`, `mythic` или `legendary`. Точные записи и SHA-256 перечислены в [каталоге](AURA%20Profile/catalog.json).",'',f'**Превью аватаров и рамок серии «{label}»**','']
 for rarity in ['rare','epic','mythic','legendary']:
  pair=[x for x in group if x['rarity']==rarity]
  lines += [f"#### {pair[0]['rarityLabel']} · {pair[0]['name']}",'','| Предмет | Тёмный фон | Светлый фон |','|---|---|---|']
  for x in pair:
   kind='Аватар' if x['kind']=='avatar' else 'Рамка'
   lines += [f"| {kind} | ![{kind}, тёмный фон](AURA%20Profile/{x['previews']['dark']}) | ![{kind}, светлый фон](AURA%20Profile/{x['previews']['light']}) |"]
  lines += ['']
 lines += ['','[↑ К сериям рамок и аватаров](#profile-series)']
characters=(root/'handoff/templates/characters-readme.md').read_text()
# Keep all original character portraits visible, rather than hiding them in details.
import re
characters=re.sub(r'</?details>\n?', '', characters)
characters=re.sub(r'<summary>.*?</summary>\n?', '', characters)
lines += ['', '<a id="original-characters"></a>', '## 640 персонажей из первого README', '', characters.rstrip()]
(root/'README.md').write_text('\n'.join(lines)+'\n')
print('README: original project documentation +',len(themes),'individual themes +',len({x['theme'] for x in items}),'profile series')
