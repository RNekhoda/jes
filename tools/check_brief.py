"""Regression checks for the three paths and the short project intake."""
from build import read, check
import re


def verify_brief(out, skill, version, online, local):
    cards = {p.stem: read(p) for p in (skill/'references').glob('*.md')}
    head = read(skill/'SKILL.md').split('\n---\n',1)[1].strip().split('\n## Библиотека')[0].strip()
    for entry in [online,local]:
        check(entry.startswith(head), "online/local starter mismatch")
        check("плюс минимум две полноценные опции" in entry[:500], "missing 1 + 2 default")
    qs = lambda text: re.findall(r'^[1-3]\. .+$', text, flags=re.MULTILINE)
    start = head.split("## 1. Бриф")[1].split("## 2.")[0]
    check(len(qs(start))==3 and qs(start)==qs(cards['brief']), "starter questions")
    check(all(k in " ".join(qs(start)) for k in ("проекта","возраста","времени","сделают","одну вещь")), "intake")
    check(all(k in start for k in ("навыку","более знающих","уровень","настроение","еврейского содержания","источник","проверяемых")), "missing project detail")
    reject=("Что на предыдущих","Чем они сейчас живут","Какие они?","Где проводим","Сколько ведущих","Кто будет проводить","одну сильную альтернативу","один запасной ход","Предложи яркую альтернативу")
    for fragment in (head,cards['brief'],cards['ideas'],read(out.parent/'README.md')):
        check(not any(question in fragment for question in reject),"obsolete intake or single option")
    for title in ("Бриф","Задачи","Адаптация","Обратная связь","Разгон","Экспертиза"):
        check(f'«{title}»' in head, "missing instruction for "+title)
    check("Опция А." in cards['ideas'] and "Опция Б." in cards['ideas'], "two variants")
    check("1 + 2" in cards['adapt'] and "1 + 2" in cards['review'], "paths not reviewed")
    check(all(x in cards['feedback'] for x in ("самостоятельно","с помощью","вне наблюдения","Вопрос участнику")),"feedback fields")
    check("первой" in cards['goals'] or "первой" in cards['feedback'],"baseline")
    check((out/'team/index.html').is_file(), "missing team example")
    for key in ("brief","ideas","goals","feedback","adapt","review"):
        check(cards[key] in read(out/'v'/version/(key+'.txt')), "stale brief card "+key)
    print("OK inputs, three paths, feedback and review in all distributions")
