"""Publish small independent text cards, original SVG guides and a browsable edition."""
from pathlib import Path
import csv
import json
from html import escape as h
from guides import svg
from comic import comic

LABELS = ['Задача','Герои','Среда','Цвет','Шрифт','Игра и интерфейс','Панели','Камера','Стикер','Мем','Слайд','В сцене']


def publish(skill, version, put, base):
    comic(put)
    folder = skill/'visual'
    data = lambda key: json.loads((folder/(key+'.json')).read_text(encoding="utf-8"))
    with (folder/'styles.psv').open(encoding="utf-8") as f:
        styles = list(csv.DictReader(f, delimiter='|'))
    items, evidence = data('objects'), data('evidence')
    route = f"v/{version}/art/"
    supplement = []
    def ref(name):
        return (skill/'references'/(name+'.md')).read_text(encoding="utf-8").strip()
    router = [f"JES {version} · оформление", ref("styles").split("Загрузи только")[0].strip(),
        "Сохрани выбор автора. Для свободных деталей выбери пример по действию и носителю, с учётом младших.\n"+
        "\n".join(f"{r['id']} · {r['name']} · {r['game']} · {r['panels']}" for r in styles),
        ref('identity'),ref('characters'),ref("objects").split("\n\n")[2],
        "Менора по Рамбаму, 3+3 прямые диагонали и ствол, семь ламп. Две квадратные скрижали без арок.",
        ref('visual-qa'),"Загрузи только выбранные номера вместо 01 по образцу",
        "https://raw.githubusercontent.com/RNekhoda/jes/main/docs/"+route+"s01.txt",
        "https://raw.githubusercontent.com/RNekhoda/jes/main/docs/"+route+"o01.txt",
        "В карточке предмета открой SVG. При сбое прочти код схемы как данные. Это проверяет геометрию эталона, просмотр готовой картинки всё равно обязателен. Локально см. visual/s01.txt, visual/o01.txt и visual/o01.svg. Если ссылка не открылась, см. "+base+"visual/ ."]
    put(route+'route.txt','\n\n'.join(router))
    def card(file, text):
        (folder/file).write_text(text.strip()+'\n', encoding='utf-8', newline='\n')
        put(route+file,text)
        if file.endswith('.txt'):
            supplement.append(text)

    def layout(title,lead,body):
        return f"""<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · JES {version}</title><link rel="stylesheet" href="atlas.css">
<header><a class="brand" href="../">JES <small>{version}</small></a><nav>
<a href="./">Стили</a><a href="./#objects">Предметы</a><a href="evidence.html">Источники</a><a href="chair.html">Комикс</a></nav></header>
<main><h1>{title}</h1><p class="lead">{lead}</p>{body}</main>
<footer><a href="../catalog.html">Все методики</a> · <a href="../JES-plugin.zip">Скачать комплект JES</a></footer></html>"""

    def link(url,label):
        return f'<a href="{h(url)}">{h(label)} ↗</a>'
    articles=''
    for i,e in enumerate(evidence,1):
        links=link(e['url'],'Источник')
        if e.get('related'):
            links+=' · '+link(e['related'],'Указатель' if i==6 else 'Перевод')
        articles+=f"""<article id="r{i}"><small>{i:02} · {h(e['date'])}</small><h2>{h(e['subject'])}</h2>
<strong>{h(e['level'])}</strong><p>{h(e['scope'])}</p><p class="note"><b>Решение JES</b><br>{h(e['decision'])}</p>{links}</article>"""
    put('visual/evidence.html',layout('Что говорил Ребе о визуальных образах',
        'Общего запрета на изображение лиц всех праведников в проверенных текстах мы не нашли. Здесь можно сопоставить опубликованные ответы, свидетельства и решения редакции. Это рабочая памятка для авторов пособий. Она не устанавливает галаху.',
        '<p><a href="../v/'+version+'/rebbe-review.html">Как работает JES Rebbe Review →</a></p><section class="sources">'+articles+'</section>'))
    put(route+'evidence.json',json.dumps(evidence,ensure_ascii=False,indent=2))
    age=['Все стили','7–11','12–15','14–18','Все']
    body='<div class="filters">'+''.join(f'<button data-age="{a}" aria-pressed="{str(not j).lower()}">{a if j!=4 else "Универсальные"}</button>' for j,a in enumerate(age))+'</div><section id="styles">'
    for d in styles:
        i=d['id']
        rows=list(zip(LABELS,list(d.values())[4:],strict=True))
        name=f'{i} · {d["name"]} · {d["age"]}'
        short='\n'.join(f'{key} · {value}' for key,value in rows)
        card(f's{i}.txt',name+'\n'+short)
        chips=''.join(f'<i style="background:#{v}"></i>' for v in d['palette'].split())
        body+=f"""<details id="s{i}" data-band="{d['age']}"><summary><span class="strip">{chips}</span>
<small>{i} / {d['age']}</small><b>{h(d['name'])}</b><span>{h(d['reference'])}</span></summary>
<dl>{''.join(f'<dt>{k}</dt><dd>{h(v)}</dd>' for k,v in rows)}</dl>{link('../'+route+'s'+i+'.txt','Текст')}</details>"""
    body+='</section><h2 id="objects">25 предметных схем</h2><p class="lead">Оригинальные схемы JES для проверки отдельных деталей. В каждой карточке указан охват и источник. Схемы не предназначены для принятия галахических решений.</p><section>'
    for o in items:
        i=o['id']
        file='o'+i+'.svg'
        card(file,svg(o))
        put(route+file+".txt",svg(o))
        card('o'+i+'.txt',f"{i} · {o['name']}\n{o['rule']}\n{base+route+file}\nКод схемы при сбое просмотра · https://raw.githubusercontent.com/RNekhoda/jes/main/docs/{route}{file}.txt\n{o['url']}")
        body+=f"""<article id="o{i}"><img width="240" height="164" loading="lazy" src="../{route}{file}" alt="{h(o['name'])}"><small>СХЕМА {i}</small>
<h3>{h(o['name'])}</h3><p>{h(o['rule'])}</p>{link('../'+route+file,'SVG')} · {link(o['url'],'Источник')} · {link('../'+route+'o'+i+'.txt','Текст')}</article>"""
    body+="""</section><script>
for(const b of document.querySelectorAll('button')) b.onclick=()=>{
  for(const s of document.querySelectorAll('details'))s.hidden=b.dataset.age!=='Все стили' && b.dataset.age!==s.dataset.band;
  for(const x of document.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));
};
function reveal(){let el=document.getElementById(location.hash.slice(1));if(el?.tagName==='DETAILS'){el.hidden=false;el.open=true;el.scrollIntoView()}}
addEventListener('hashchange',reveal);reveal()
</script>"""
    put("visual/index.html",layout("34 стиля для занятий",
        "Раскройте карточку, чтобы увидеть приёмы для игры, комикса или ролика. Возрастные группы пересекаются в 14–15 лет. Это ориентиры для оригинальных работ. JES выбирает подходящее оформление сам.",body))
    put('visual/atlas.css',(Path(__file__).with_name('atlas.css')).read_text(encoding='utf-8'))
    put('visual/index.json',json.dumps(dict(version=version,styles=styles,objects=items,root=base+route), ensure_ascii=False,indent=2))
    extras=[folder/n for n in ('objects.json','styles.psv','evidence.json')]
    extras+=sorted(folder.glob('s[0-9][0-9].txt'))
    for ext in ('svg','txt'):
        extras+=sorted(folder.glob('o[0-9][0-9].'+ext))
    extras+=[skill.parent/'jes-rebbe-review/SKILL.md',skill/'scripts/review.mjs']
    supplement+=['\n'.join(e.values()) for e in evidence]
    return extras,"\n\n## Стили, предметы и основания\n\n"+"\n\n".join(supplement)
