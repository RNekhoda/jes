"""Parametric guides. Coordinates use a 240 by 164 orthographic drawing area."""
from html import escape
from math import hypot

ink, gold, clay, mint, leaf, white = "#1a3444","#ffc557","#ef8558","#a0d6ce","#328779","#fff9ed"

def p(d,fill="none",width=3,attr=""):
    return f'<path d="{d}" fill="{fill}" stroke-width="{width}" {attr}/>'

def rect(x,y,w,h,fill=white,r=2,attr=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" {attr}/>'

def oval(x,y,a,b,fill):
    return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{fill}"/>'

def label(x,y,t,size=13,c=ink):
    return f'<text x="{x}" y="{y}" text-anchor="middle" fill="{c}" font-family="Arial,sans-serif" font-weight="700" font-size="{size}" stroke="none">{escape(t)}</text>'

def flame(x,y):
    return p(f'M{x} {y} q-15 -4 0 -21 q14 16 0 21Z',gold,2)

def stem(n):
    temple=n==1
    s=rect(81,138,78,9,gold)+rect(100,130,40,8,gold)+rect(115,43,10,87,gold)
    if not temple: s+=rect(117,31,6,13,gold)
    for k in range(-3 if temple else -4,4 if temple else 5):
        x=120+k*(31 if temple else 24)
        y=41 if temple or k else 29
        if k:
            d=f"M120 {47+abs(k)*(25 if temple else 18)} L{x} {y+5}"
            s+=p(d,"none",10,'class="branch"')+f'<path d="{d}" stroke="{gold}" stroke-width="5"/>'
        s+=rect(x-3,y,6,9,gold)+p(f'M{x-10} {y-5}h20l-5 10h-10Z',clay,2,'class="lamp"')
        s+=flame(x,y-6)
    return s

def fringe(x,y):
    return p(f'M{x} {y}v8m-3 -3h6m-6 3h6m-3 0l-4 12m4 -12v12m0 -12l4 12',width=1.6)

def guides(n):
    if n in [1,2]:return stem(n)
    if n==3:
        return (oval(65,86,38,51,white)+p("M28 75Q65 53 102 75V51Q64 18 28 51Z",mint)
            +p("M30 50H100M33 53L20 137M98 53L110 137",width=5)
            +rect(54,24,22,22,ink)+rect(50,46,30,6,ink)
            +p("M143 145V53Q143 24 171 24Q200 25 197 61L189 102L208 134L179 149L153 110",white)
            +p("M145 60L196 69M140 80L191 88M161 112L190 102M167 121L194 112M174 131L200 121M181 141L205 131",width=5)
            +rect(132,58,25,25,ink)+rect(128,83,34,6,ink))
    if n==4:
        return rect(34,24,172,99)+''.join(rect(x,25,w,97,ink,0) for x,w in [(48,3),(57,8),(70,2),(168,2),(175,8),(189,3)])+''.join(fringe(x,y) for x in (34,206) for y in (24,123))
    if n==5:
        return (p("M35 145V16H166V145H143V34H52V145Z",mint)
            +p("M143 34L166 16M143 145L166 127M52 34L35 16")
            +p("M151 62l7-21l5 4l-7 21Z",clay)
            +p("M170 58h30M170 101h30",width=1)+label(196,42,"⅓",18)
            +p("M68 137L116 85M95 88L116 85L115 106",width=5)+label(90,155,"ВХОД",11))
    if n in (6,20):
        s=rect(50,35,135,94,"#ffebc1")+''.join(rect(x,44,28,75,"#efd7a7",0,'stroke="none"') for x in (65,103,141))
        for x in ([47,185] if n==6 else [185]):
            s+=rect(x-4,9,8,146,gold)+rect(x-10,32,20,100,white,8)+rect(x-16,26,32,7,clay)+rect(x-16,132,32,7,clay)
        return s
    if n==7:
        s=p("M34 128L27 50L34 11L41 50Z",mint)+p("M34 125V30",width=2)
        for x in [65,84,103,130,151]:
            s+=p(f"M{x} 128V53",width=2)
            for y in (62,80,98):
                for a in [-1,1]:
                    dx=8*a
                    s+=p(f"M{x} {y}q{dx} 0 {dx} -{13 if x<112 else 24}q{-dx} 4 {-dx} {13 if x<112 else 24}Z",leaf if x<112 else mint,1.3)
        return s+p("M196 128C164 126 176 78 189 73L193 62H200L202 73C221 84 225 128 196 128Z",gold)+''.join(label(x,149,t) for x,t in [(34,'1'),(84,'3'),(141,'2'),(196,'1')])
    if n==8:
        s=oval(120,82,109,78,gold)+oval(120,82,104,72,white)
        for x,y,t,c in [(76,39,'Яйцо',white),(164,39,'Зроа',clay),(120,72,'Марор',mint),(65,102,'Карпас',mint),(175,102,'Харосет',clay),(120,131,'Хазерет',mint)]:
            s+=oval(x,y,34,15,c)+label(x,y+4,t,12)
        return s
    if n==9:return ''.join(rect(x,35,94,94,mint,0,'class="tablet"') for x in [23,123])
    if n==10:return p("M36 102C40 10 200 10 204 102Q120 139 36 102Z",mint)+p("M77 114Q72 58 120 34Q168 58 163 114M36 95Q120 131 204 95",width=2)
    if n==11:
        return rect(62,23,116,100)+oval(120,73,17,25,mint)+''.join(fringe(x,y) for x in [62,178] for y in [23,123])
    if n==12:return rect(72,28,96,116,white,6)+rect(72,20,96,115,leaf,5)+p("M155 21V134")+label(115,83,"סידור",24,white)
    if n==13:
        return ''.join(rect(x,40,29,100,c)+rect(x+4,58,21,6,gold) for x,c in zip(range(42,200,32),[leaf,mint,clay,leaf,mint]))+label(120,29,"חומש",22)
    if n==14:return ''.join(rect(x-8,43,16,51)+flame(x,43)+p(f'M{x-15} 94h30l-12 12v23l20 9h-46l20-9v-23Z',gold) for x in (80,160))
    if n==15:
        return (oval(120,102,100,40,clay)+p("M24 105L50 48Q118 15 190 48L216 105Q130 153 24 105Z",white)+p("M37 99Q123 140 203 99",mint)
                +''.join(f'<ellipse cx="{x}" cy="75" rx="34" ry="23" stroke-dasharray="4 5" fill="none" stroke-width="1.5"/>' for x in (81,159)))
    if n==16:return oval(120,136,68,10,mint)+p("M79 34H161Q162 84 124 90V124L146 133H94L116 124V90Q78 84 79 34Z",gold)+oval(120,34,41,9,"#983b46")
    if n==17:return rect(67,61,106,82,mint)+p("M67 61L82 44H158L173 61Z",gold)+p("M94 54H146",width=4)+oval(119,28,13,16,gold)+label(120,111,"צדקה",23)
    if n==18:
        return ''.join(rect(x,y,98,87,c)+label(x+49,y+26,t,18)+p(f"M{x+12} {y+34}h74m-74 17h74m-74 17h74",width=1) for x,y,t,c in [(114,4,'Сиван',gold),(72,39,'Ияр',mint),(30,74,'Нисан',white)])
    if n==19:return p("M38 43Q60 131 114 87L177 24L210 84Q103 167 57 118Q31 93 30 47Z",gold)+oval(193,54,18,35,clay).replace('<ellipse','<ellipse transform="rotate(-28 193 54)"')+p("M87 98L93 131M110 91L125 126M133 69L155 117",width=2)
    if n==21:return rect(115,10,10,29,gold)+p("M82 34H158V87L120 117L82 87Z",mint)+label(120,72,"נ",35)+''.join(rect(56+32*i,125,32,30)+label(72+32*i,147,c,22) for i,c in enumerate("נגהש"))
    if n==22:
        return p("M35 141V44L69 23H200V126L173 141L148 126H62Z",mint)+p("M62 126V45M148 126V35M35 44H173M173 141V44L200 23M148 126L173 141")+''.join(p(f'M{x} 50l29 -31',width=6).replace('<path','<path stroke="#328779"') for x in range(28,182,8))
    if n==23:
        return p("M38 76Q44 8 122 12Q198 13 202 78Q200 149 121 152Q36 149 38 76Z",gold)+''.join(oval(x,y,1,1,ink) for x in range(56,188,12) for y in range(30,145,13) if hypot(x-120,y-82)<62)
    if n==24:return flame(120,33)+p("M112 48L118 32M128 48L122 32")+''.join(p(f"M99 {y}q11-10 42 13q1 23-42-1Z",c) for y,c in zip(range(47,136,11),[mint,white,clay]*3))
    if n==25:return rect(77,67,86,68,mint,12)+p("M74 67Q120 13 166 67Z",gold)+oval(120,36,7,7,clay)+''.join(oval(x,y,2,2,ink) for x in (97,120,143) for y in (87,109))+p("M180 137L206 104M181 99L209 139",width=5)+oval(206,104,6,5,clay)+oval(181,99,6,5,clay)
    raise ValueError(n)


def svg(o):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 164" role="img">'
            f'<title>{escape(o["name"])}</title><desc>{escape(o["rule"])}</desc>'
            f'<g stroke="{ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'
            + guides(int(o["id"]))+'</g></svg>')
