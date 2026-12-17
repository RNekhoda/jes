from collections import Counter
import json
import re
import xml.etree.ElementTree as ET


def verify_art(out, skill, version, online, local):
    atlas=out/'visual'
    data=json.loads((atlas/'index.json').read_text(encoding="utf-8"))
    folder=out/'v'/version/'art'
    read=lambda p:p.read_text(encoding='utf-8').strip()
    styles, objects=data['styles'],data['objects']
    assert data['version']==version
    assert Counter(row['age'] for row in styles)=={'7–11':8,'12–15':8,'14–18':11,'Все':7}
    assert sorted(int(row['id']) for row in styles)==list(range(1,35))
    assert len({row['reference'] for row in styles})==34
    assert [int(o['id']) for o in objects]==list(range(1,26))
    source=read(atlas/'index.html')
    route=read(folder/'route.txt')
    assert 'Пожелания автора важнее предпочтений JES' in online and 'применяй молча' in online
    assert 'Явный выбор автора имеет приоритет' in route
    assert 'служебные пояснения' in read(folder.parent/'review.txt')
    for path in [out/'index.html',out/'JES-offline.txt',atlas/'evidence.html',out/'screen/guide.txt',
                 *[p for p in (out/'v').rglob('*') if p.name in ('identity.txt','identity.html','characters.txt','characters.html','route.txt','evidence.json','images.txt','images.html')]]:
        body=read(path)
        assert not any(term in body for term in ('Без израильской','сионистской символики','Перечисли важные запреты','90% при создании героини','90% — редакционная настройка')),path
    assert folder.name+'/route.txt' in online
    for key in ['visual-qa','characters','identity']:
        assert read(skill/'references'/(key+'.md')) in route
    for item in styles+objects:
        obj='url' in item
        name=('o' if obj else 's')+item['id']
        assert f'id="{name}"' in source and all(item.values())
        assert len(item)==(4 if obj else 16)
        card=read(folder/(name+'.txt'))
        assert card==read(skill/'visual'/(name+'.txt')) and card in local
        if not obj:
            assert item['reference'] in source and re.fullmatch('[A-F0-9]{6}( [A-F0-9]{6}){2}',item['palette'])
            assert all(v in card for v in list(item.values())[4:])
            continue
        assert item['url'].startswith('https://') and item['url'] in card
        drawing=read(folder/(name+'.svg'))
        assert drawing==read(skill/'visual'/(name+'.svg'))==read(folder/(name+'.svg.txt'))
        assert name+'.svg.txt' in card
        svg=ET.fromstring(drawing)
        assert not any(e.tag.endswith('script') for e in svg.iter())
        if name in ['o01','o02']:
            branches=svg.findall(".//*[@class='branch']")
            lamps=svg.findall(".//*[@class='lamp']")
            n=3 if name=='o01' else 4
            assert len(branches)==2*n and len(lamps)==2*n+1
            coords=[re.fullmatch(r'M120 (\d+) L(\d+) (\d+)',b.attrib['d']).groups() for b in branches]
            assert sum(int(x)<120 for _,x,_ in coords)==n
            assert all(int(y)>int(ey) and int(x)!=120 for y,x,ey in coords)
            heights=Counter(int(l.attrib['d'].split()[1].split('h')[0]) for l in lamps)
            assert heights==({36:7} if n==3 else {36:8,24:1})
            if n==4:
                assert any(e.get('x')=='117' and e.get('y')=='31' and int(e.get('height'))>=12 for e in svg.iter())
        if name=='o09':
            squares=svg.findall(".//*[@class='tablet']")
            assert len(squares)==2 and all(e.get('rx')=='0' and e.get('width')==e.get('height') for e in squares)
    evidence=json.loads(read(folder/'evidence.json'))
    assert len(evidence)>=14 and all(e['date'] and e['scope'] and e['level'] and e['decision'] and e['url'] in local for e in evidence)
    comic=read(atlas/'chair.html')
    assert comic.count('<figure')==comic.count('<svg')==8 and comic.count('data-choice=')==2
    assert 'Ноам' in comic and 'Шаббат' in comic and '@END@' not in comic
    print('OK 34 styles, 25 SVG guides, geometry, evidence, compact route, eight panels')
