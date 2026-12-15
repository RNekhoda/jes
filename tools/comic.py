"""Original vector panels, composed from a single cast and a fixed set."""
from html import escape
from pathlib import Path

def box(x,y,w,h,c):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'

def path(d,c):
    return f'<path d="{d}" fill="{c}"/>'

def group(items,x,y,scale=1):
    return f'<g transform="translate({x} {y}) scale({scale})">{items}</g>'

night,cream,red,sun,green,wood='#193B47','#fff2ce','#e77943','#fad875','#227f75','#a74d3c'

def block(x,y,w,h,d,face,side,top):
    return group(box(0,0,w,h,face)+path(f'M0 0l{d} -{d}h{w}L{w} 0Z',top)+path(f'M{w} 0l{d} -{d}v{h}l-{d} {d}Z',side),x,y)

def chair(x,y,z=1):
    v=block(5,42,7,32,5,red,wood,sun)+block(45,42,7,32,5,red,wood,sun)
    v+=block(17,28,7,34,4,wood,night,red)+block(55,28,7,34,4,wood,night,red)
    v+=block(14,0,49,33,5,red,wood,sun)+box(20,7,36,6,sun)+box(20,15,36,4,wood)
    v+=block(0,39,52,9,16,sun,wood,'#ffeeb1')
    return group(v,x,y,z)

def kid(name,x,y,z=1,face='happy',wave=False):
    a,b,c,hair,skin,cap = {
        'Y':(red,'#b54331',sun,'#693934','#f6ae75',green),
        'N':(green,'#165764','#85d2a7','#352837','#cd805b',sun),
        'L':('#853862','#522d51','#ec8b80','#733c32','#f2ac75',None)
    }[name]
    v=box(-3,136,68,5,'#793e3c')
    for i in (8,36):
        v+=block(i,93,13,35,5,night,'#282d46',a)+block(i-3,127,21,9,6,c,b,cream)+box(i-3,134,21,3,cream)
    if not cap:
        v+=block(-2,17,60,67,6,hair,'#502532','#a85539')+block(2,84,53,35,6,b,'#462849',c)+box(2,113,53,3,c)
    v+=block(6,54,46,43 if cap else 35,7,a,b,c)+box(7,58,43,5,b)
    v+=path("M12 58L27 74L45 58H38L27 67L19 58Z",c)+box(18,81,20,5,b)
    for i in (-5,50):
        if wave and i==50:
            v+=block(51,66,21,11,4,a,b,c)+block(64,46,11,28,4,a,b,c)+block(64,36,11,11,4,skin,hair,cream)
        else:
            v+=block(i,61,11,31,4,a,b,c)+block(i,91,11,10,4,skin,hair,cream)
    if cap:
        for i in (9,46):
            v+=box(i,93,4,6,cream)+box(i,98,1.8,15,cream)+box(i+3,98,1.8,12,cream)
    v+=block(2,8,51,45,7,skin,'#a95943','#ffd68c')+box(1,17,7,23,hair)+box(48,15,6,21,hair)
    v+=block(0,7,54,10,7,hair,'#432939','#995138')+box(6,15,14,6,hair)+box(19,13,7,5,hair)
    if cap:
        v+=block(13,0,31,6,4,cap,b,c)+box(18,-5,22,3,cap)
    else:v+=box(40,11,12,5,sun)+box(2,33,5,27,hair)+box(51,32,5,31,hair)
    for i in (14,36):
        v+=box(i,27,6,8,night)+box(i+1,27,2,2,cream)+box(i-2,37,8,3,'#da7252')
        if face!='happy':v+=box(i,23,7,2,hair)
    if face=='happy':v+=path("M22 40h3v3h7v-3h3v5h-3v2h-7v-2h-3Z",night)
    elif face=='oops':v+=box(26,41,5,6,night)
    else:v+=box(24,43,8,2,night)
    return group(v,x,y,z)

def room():
    v=box(0,0,400,240,'#ffc471')+box(0,0,400,24,'#ed9354')+box(0,147,400,93,'#ad5441')
    for i in range(-20,480,55):v+=path(f'M{i} 148h47l-90 92h-47Z','#c66845')
    v+=box(0,140,400,9,wood)+box(22,22,143,99,wood)+box(30,29,127,86,'#e47862')
    v+=box(30,45,127,46,'#ffb45c')+box(69,50,29,29,sun)+box(74,46,19,37,sun)
    for i in range(7):
        hh=[30,21,37,18,24,33,41][i]
        v+=box(30+18*i,115-hh,19,hh,night)+box(34+18*i,119-hh,6,5,sun)
    v+=box(92,27,6,89,wood)+box(16,119,155,8,red)
    v+=box(296,12,98,140,wood)+box(305,20,80,132,night)+box(310,26,70,126,'#28636a')+box(305,148,80,6,'#efaa5a')
    v+=path('M385 65l3-12 5 1-3 12Z',sun)
    v+=path('M23 127H166L290 240H115Z','#ffd773')
    v+=box(181,67,88,7,wood)
    for i,c in enumerate([night,cream,red,green,wood]):
        v+=box(191+i*13,36+i*3,11,31-i*3,c)+box(191+i*13,42+i*3,11,3,sun)
    return v

def table(x,y,z,places=2):
    v=block(15,18,15,46,6,wood,night,red)+block(171,18,15,46,6,wood,night,red)
    v+=block(0,0,200,26,27,'#f9d690','#d69357',cream)+box(0,15,200,5,red)
    v+=block(65,-6,82,5,14,wood,night,red)
    v+=path('M66 -9L77 -24L93 -27H132L143 -23L149 -9L130 -5H86Z','#fffbed')+box(78,-12,63,3,green)
    v+=box(29,-15,26,9,'#ffd18a')+box(164,-13,23,8,'#ffd18a')
    if places>=3: v+=box(92,-5,24,5,red)
    if places==4: v+=box(55,-7,14,4,red)
    return group(v,x,y,z)

def tower(x,y,z):
    return group(block(0,0,40,9,6,green,night,cream)+block(0,-20,11,20,6,red,wood,sun)+block(29,-20,11,20,6,red,wood,sun)+block(0,-27,40,7,6,sun,red,cream)+block(15,-38,11,11,6,green,night,cream),x,y,z)

def comic(put):
    back=room()
    close=box(0,0,400,240,night)+''.join(path(f'M200 120L{x} 0h38Z','#28616a')+path(f'M200 120L{x} 240h38Z','#28616a') for x in range(-100,560,76))
    scenes=[
        (back+kid('L',39,78,.94)+kid('Y',240,76,1)+chair(105,115,.8)+chair(158,115,.8)+table(48,162,1.03)+chair(307,161,.92)+tower(315,185,.88),'Место занято?','До Шаббата полчаса. У Йоси и Леи свой стол. А на третьем стуле вырос целый город.'),
        (back+kid('N',317,46,.78,'quiet')+kid('Y',58,88,2.1,'oops')+table(196,200,.55),'Тук-тук!','— Это Ноам из соседней квартиры! Мама пригласила его на ужин.'),
        (close+kid('N',141,47,2,'quiet')+box(104,63,8,33,sun)+box(82,96,23,8,sun),'Ноам остался в дверях.','— У вас тут уже всё занято. Я могу сесть у окна.'),
        (close+chair(108,96,1.95)+tower(124,144,1.85)+kid('Y',17,119,1,'oops')+kid('L',309,106,1.1,'quiet'),'Подождите-ка…','Лея посмотрела на башню. — А если мы перенесём его на подоконник?'),
        (back+chair(62,122,1)+kid('L',173,65,1,'quiet')+kid('N',315,49,.78,'quiet')+table(192,190,.78)+tower(87,112,.74),'Стул освободился.','Теперь у Ноама есть стул. Достаточно ли этого, чтобы он почувствовал себя своим?'),
        (back+tower(87,112,.74)+chair(168,146,1)+kid('Y',17,79,1, wave=True)+kid('N',285,61,1.1,'happy'),'Йоси подвинул свой стул.','— Ноам, хочешь рядом со мной или с Леей? — С тобой! Я оттуда ваш город увижу.'),
        (back+tower(87,112,.74)+kid('L',13,63,1)+kid('Y',141,57,1.05)+kid('N',263,57,1.05)+table(28,154,1.36,3),'— Знаете, чего в городе не хватает?','Ноам взял кубик. Лея прищурилась. — Ещё одной башни?'),
        (close+tower(55,169,2.55)+chair(217,107,1.1)+chair(274,107,1.1)+chair(158,107,1.1)+table(143,163,1.02,4)+chair(244,181,.74),'— Ещё одного стула!','— Вдруг и к ним кто-нибудь заглянет?')]
    panels=[]
    for i,(drawing,title,desc) in enumerate(scenes,1):
        art=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" role="img"><title>{escape(title)}</title><desc>{escape(desc)}</desc>{drawing}</svg>'
        panels.append(f'<figure id="p{i}">{art}<figcaption><small>{i:02}</small><b>{escape(title)}</b><p>{escape(desc)}</p></figcaption></figure>')
    layout=(Path(__file__).with_name('chair.html')).read_text(encoding="utf-8")
    put('visual/chair.html',layout.replace('@START@',''.join(panels[:5])).replace('@END@',''.join(panels[5:])))
