#!/usr/bin/env python3
"""Собирает папку publish/ — только то, что уходит на сервер.

В site/img лежат черновики отбора фото: 90 с лишним снимков детей, которых нет
на сайте. Файл, доступный по прямой ссылке, считается опубликованным, поэтому
копируем строго то, на что ссылается разметка и стили.
"""
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC  = os.path.join(ROOT, 'site')
DST  = os.path.join(ROOT, 'publish')
PAGES = ['index.html', 'politika.html', 'soglasie.html']
EXTRA = ['.htaccess', '404.html', 'sitemap.xml', 'form.php', 'css/styles.css', 'js/main.js', 'data/.htaccess', 'data/config.php', 'robots.txt', 'yandex_b873958d80d90342.html']

SITE = 'https://malyshevsport.ru'


def refs(text):
    """все пути вида img/… и fonts/… из разметки и стилей"""
    out = set()
    for m in re.finditer(r'(?:src|href)="([^"]+)"', text):
        out.add(m.group(1))
    # og:image и микроразметка кладут путь в content=/"image":
    for m in re.finditer(r'content="([^"]+)"', text):
        out.add(m.group(1))
    for m in re.finditer(r'"(?:image|logo)":\s*"([^"]+)"', text):
        out.add(m.group(1))
    for m in re.finditer(r'url\(([^)]+)\)', text):
        out.add(m.group(1).strip('\'"'))
    # в стилях пути относительны css/, в разметке — корня
    out = {p[3:] if p.startswith('../') else p for p in out}
    # og:image и микроразметка ссылаются полным адресом — он тоже наш файл
    out = {p[len(SITE) + 1:] if p.startswith(SITE + '/') else p for p in out}
    return {p for p in out if p.startswith(('img/', 'fonts/'))}

assets = set()
for p in PAGES:
    assets |= refs(open(os.path.join(SRC, p), encoding='utf-8').read())
assets |= refs(open(os.path.join(SRC, 'css/styles.css'), encoding='utf-8').read())

if os.path.isdir(DST):
    shutil.rmtree(DST)

missing, total = [], 0
for rel in sorted(set(PAGES) | set(EXTRA) | assets):
    s = os.path.join(SRC, rel)
    if not os.path.exists(s):
        missing.append(rel); continue
    d = os.path.join(DST, rel)
    os.makedirs(os.path.dirname(d), exist_ok=True)
    shutil.copy2(s, d)
    total += os.path.getsize(s)
    print('  %-42s %6d КБ' % (rel, os.path.getsize(s) // 1024))

print('\nфайлов: %d, всего %d КБ' % (sum(len(f) for _, _, f in os.walk(DST)), total // 1024))
if missing:
    print('НЕ НАЙДЕНО:', ', '.join(missing))

# Политика должна совпадать с тем, подключена аналитика или нет.
# В разметке оба варианта лежат в комментариях METRIKA / NO-METRIKA,
# здесь остаётся нужный — забыть обновить документ невозможно.
metrika = re.search(r'data-metrika="([^"]*)"', open(os.path.join(DST, 'index.html'), encoding='utf-8').read())
metrika = (metrika.group(1).strip() if metrika else '')
pol = os.path.join(DST, 'politika.html')
t = open(pol, encoding='utf-8').read()
keep, drop = ('METRIKA', 'NO-METRIKA') if metrika else ('NO-METRIKA', 'METRIKA')
t = re.sub(r'<!--%s\s(.*?)\s/%s-->' % (keep, keep), r'\1', t, flags=re.S)
t = re.sub(r'<!--%s\s.*?\s/%s-->\n?' % (drop, drop), '', t, flags=re.S)
open(pol, 'w', encoding='utf-8').write(t)
print('\nаналитика: %s; в политике оставлен вариант «%s»' % (
    ('счётчик ' + metrika) if metrika else 'не подключена', keep))

# проверяем, что в собранной папке ничего не битое
broken = []
for page in PAGES:
    t = open(os.path.join(DST, page), encoding='utf-8').read()
    for m in re.finditer(r'(?:src|href)="([^"]+)"', t):
        u = m.group(1)
        if u.startswith(SITE + '/'):
            u = u[len(SITE) + 1:]
        elif u.startswith(('http', '#', 'tel:', 'mailto:', 'data:', '/')) or not u:
            continue
        if not os.path.exists(os.path.join(DST, u)):
            broken.append('%s → %s' % (page, u))
print('битых ссылок в собранной папке: %d' % len(broken))
for b in broken:
    print('  ' + b)

# предупреждения о незаполненном
warn = []
for p in PAGES:
    t = open(os.path.join(SRC, p), encoding='utf-8').read()
    # в разметке квадратных скобок больше нет ни для чего, кроме заглушек
    for ph in sorted(set(re.findall(r'\[[^\]\n]{2,60}\]', t))):
        warn.append('%s: %s' % (p, ph))
    # заглушки бывают и без скобок: «20___ г.». Ищем в видимом тексте,
    # иначе срабатывает на именах классов вроде header__in.
    visible = re.sub(r'<(script|style)[^>]*>.*?</\1>', '', t, flags=re.S)
    visible = re.sub(r'<[^>]+>', ' ', visible)
    if re.search(r'_{2,}', visible):
        warn.append('%s: в тексте остались подчёркивания вместо значения' % p)
cfg = os.path.join(SRC, 'data', 'config.php')
if not os.path.exists(cfg):
    warn.append('data/config.php: нет файла — форма не отправит ни письмо, ни сообщение в Telegram')
else:
    c = open(cfg, encoding='utf-8').read()
    if re.search(r"'mail_to'\s*=>\s*''", c):
        warn.append("data/config.php: mail_to пустой — письма с заявками не отправляются")
    if re.search(r"'tg_token'\s*=>\s*''", c):
        warn.append("data/config.php: tg_token пустой — уведомления в Telegram выключены")
if warn:
    print('\nОСТАЛИСЬ ЗАГЛУШКИ — заполнить до заливки:')
    for w in sorted(warn): print('  ' + w)
