"""Draw the 수선 art set: flat fills, warm-dark outline, one pink accent (the laundry tag).

Usage: python3 scripts/generate-suseon-art.py public/game-list/suseon/assets
"""
import math, os, random, sys

OUT = sys.argv[1]
INK = '#22201d'
SW = 4

def svg(w, h, body, defs=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<defs>{defs}</defs>{body}</svg>\n')

def save(rel, text):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w').write(text)

def P(d, fill, stroke=INK, sw=SW, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{s} {extra}/>'

def R(x, y, w, h, fill, stroke=INK, sw=SW, rx=0, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{s} {extra}/>'

def C(x, y, r, fill, stroke=INK, sw=SW, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"{s} {extra}/>'

def E(x, y, rx, ry, fill, stroke=INK, sw=SW, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}"{s} {extra}/>'

def L(x1, y1, x2, y2, stroke=INK, sw=SW, extra=''):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" {extra}/>'

def T(x, y, text, size, fill, weight=700, anchor='middle', extra=''):
    return (f'<text x="{x}" y="{y}" font-family="\'Noto Sans KR\', \'Apple SD Gothic Neo\', sans-serif" '
            f'font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{text}</text>')

def hatch(id_, color, gap=14, width=2, angle=35, opacity=0.18):
    return (f'<pattern id="{id_}" width="{gap}" height="{gap}" patternUnits="userSpaceOnUse" patternTransform="rotate({angle})">'
            f'<line x1="0" y1="0" x2="0" y2="{gap}" stroke="{color}" stroke-width="{width}" opacity="{opacity}"/></pattern>')

# ---------------------------------------------------------------- characters

SKIN = {'jio': '#efd2b4', 'baek': '#d9b08a', 'miran': '#ecc9a6', 'kang': '#e6c3a0', 'dain': '#f3d8bd', 'grandma': '#dcb491'}

def eyes(cx, cy, mood, gap=62):
    out = []
    for side in (-1, 1):
        x = cx + side * gap
        if mood == 'shock':
            out.append(E(x, cy, 15, 17, '#fffaf2', INK, 3))
            out.append(C(x, cy + 1, 6, INK, None))
        elif mood in ('think', 'cold'):
            out.append(P(f'M{x-18} {cy+2} Q{x} {cy-8} {x+18} {cy+2}', 'none', INK, 4))
            out.append(C(x + (8 if mood == 'think' else 0), cy + 1, 5, INK, None))
        elif mood in ('pain', 'tears', 'scared', 'worried'):
            out.append(P(f'M{x-17} {cy} Q{x} {cy-10} {x+17} {cy}', 'none', INK, 4))
            out.append(C(x, cy + 3, 5, INK, None))
        elif mood == 'soft':
            out.append(P(f'M{x-17} {cy+2} Q{x} {cy-9} {x+17} {cy+2}', 'none', INK, 4))
        else:
            out.append(P(f'M{x-17} {cy+1} Q{x} {cy-9} {x+17} {cy+1}', 'none', INK, 4))
            out.append(C(x, cy + 2, 6, INK, None))
    return ''.join(out)

def brows(cx, cy, mood, color, gap=62, thick=7):
    out = []
    for side in (-1, 1):
        x = cx + side * gap
        inner, outer = x - side * 20, x + side * 20
        if mood in ('resolve', 'cold'):
            yi, yo = cy + 8, cy - 4
        elif mood in ('worried', 'pain', 'tears', 'scared', 'shock'):
            yi, yo = cy - 8, cy + 4
        elif mood == 'think':
            yi, yo = (cy - 6, cy - 2) if side < 0 else (cy + 2, cy - 4)
        else:
            yi, yo = cy, cy - 3
        out.append(L(inner, yi, outer, yo, color, thick))
    return ''.join(out)

def mouth(cx, cy, mood):
    if mood == 'shock':
        return E(cx, cy + 4, 12, 15, '#7a3b33', INK, 3)
    if mood in ('soft',):
        return P(f'M{cx-22} {cy} Q{cx} {cy+16} {cx+22} {cy}', 'none', INK, 4)
    if mood == 'base_smile':
        return P(f'M{cx-26} {cy-2} Q{cx} {cy+18} {cx+26} {cy-2}', '#f6efe6', INK, 3)
    if mood in ('pain', 'worried', 'scared', 'tears'):
        return P(f'M{cx-18} {cy+6} Q{cx} {cy-6} {cx+18} {cy+6}', 'none', INK, 4)
    if mood in ('resolve', 'cold'):
        return L(cx - 18, cy + 2, cx + 18, cy + 2, INK, 4)
    if mood == 'think':
        return P(f'M{cx-14} {cy+3} Q{cx+4} {cy-2} {cx+20} {cy+5}', 'none', INK, 4)
    return P(f'M{cx-16} {cy} Q{cx} {cy+7} {cx+16} {cy}', 'none', INK, 4)

def face(cx, cy, skin, mood, *, brow='#2b2420', wrinkles=0, spots=False, tears=False, blush=False, face_w=150, face_h=185, smile=False):
    out = []
    out.append(P(f'M{cx-face_w} {cy-40} Q{cx-face_w} {cy+face_h-30} {cx} {cy+face_h} Q{cx+face_w} {cy+face_h-30} {cx+face_w} {cy-40} '
                 f'Q{cx+face_w-6} {cy-face_h+20} {cx} {cy-face_h+10} Q{cx-face_w+6} {cy-face_h+20} {cx-face_w} {cy-40} Z', skin))
    # ears
    for side in (-1, 1):
        out.append(E(cx + side * (face_w + 4), cy + 10, 18, 32, skin, INK, 3))
    out.append(eyes(cx, cy + 10, mood))
    out.append(brows(cx, cy - 30, mood, brow))
    out.append(P(f'M{cx+2} {cy+30} Q{cx-12} {cy+62} {cx+6} {cy+70}', 'none', INK, 3))
    out.append(mouth(cx, cy + 108, 'base_smile' if smile and mood == 'base' else mood))
    if blush or mood in ('tears', 'scared'):
        out.append(E(cx - 92, cy + 72, 22, 10, '#e79b8b', None, 0, 'opacity="0.55"'))
        out.append(E(cx + 92, cy + 72, 22, 10, '#e79b8b', None, 0, 'opacity="0.55"'))
    for i in range(wrinkles):
        y = cy - 70 + i * 12
        out.append(P(f'M{cx-60} {y} Q{cx} {y-8} {cx+60} {y}', 'none', '#8d6d55', 2.5))
    if wrinkles:
        for side in (-1, 1):
            out.append(P(f'M{cx+side*96} {cy+2} l{side*16} -6 M{cx+side*96} {cy+14} l{side*18} 0', 'none', '#8d6d55', 2.5))
            out.append(P(f'M{cx+side*42} {cy+86} Q{cx+side*58} {cy+110} {cx+side*44} {cy+130}', 'none', '#8d6d55', 2.5))
    if spots:
        for (dx, dy, r) in ((-100, -20, 7), (88, 40, 5), (-70, 60, 4), (110, -50, 6)):
            out.append(C(cx + dx, cy + dy, r, '#a77d5c', None, 0, 'opacity="0.6"'))
    if tears:
        for side in (-1, 1):
            out.append(P(f'M{cx+side*62} {cy+22} q{side*4} 26 {side*-2} 44', 'none', '#8fc3dc', 5))
    return ''.join(out)

def torso(cx, top, color, *, shade=None, collar=None):
    shade = shade or color
    d = f'M{cx-300} 1000 L{cx-290} {top+150} Q{cx-280} {top+40} {cx-150} {top+10} L{cx+150} {top+10} Q{cx+280} {top+40} {cx+290} {top+150} L{cx+300} 1000 Z'
    return P(d, color) + P(f'M{cx-150} {top+10} Q{cx-210} {top+300} {cx-230} 1000', 'none', shade, 6)

def neck(cx, top, skin):
    return R(cx - 52, top - 90, 104, 120, skin, INK, 3)

PINK = '#e58fa0'
PAPER = '#f6efe2'

# ---------------------------------------------------------------- characters

def hair_short(cx, cy, color):
    return P(f'M{cx-158} {cy-20} Q{cx-176} {cy-200} {cx} {cy-214} Q{cx+176} {cy-200} {cx+158} {cy-20} '
             f'Q{cx+120} {cy-120} {cx+20} {cy-128} Q{cx-90} {cy-124} {cx-158} {cy-20} Z', color)

def hair_perm(cx, cy, color):
    out = [P(f'M{cx-170} {cy+10} Q{cx-200} {cy-190} {cx} {cy-226} Q{cx+200} {cy-190} {cx+170} {cy+10} '
             f'Q{cx+140} {cy-110} {cx} {cy-120} Q{cx-140} {cy-110} {cx-170} {cy+10} Z', color)]
    for i in range(9):
        a = math.pi * (0.08 + i * 0.105)
        out.append(C(cx - math.cos(a) * 172, cy - 60 - math.sin(a) * 150, 34, color))
    return ''.join(out)

def hair_bob(cx, cy, color):
    return (P(f'M{cx-172} {cy+120} Q{cx-200} {cy-200} {cx} {cy-216} Q{cx+200} {cy-200} {cx+172} {cy+120} '
              f'L{cx+140} {cy+120} Q{cx+150} {cy-70} {cx+40} {cy-118} Q{cx-80} {cy-70} {cx-150} {cy-60} L{cx-140} {cy+120} Z', color))

def hair_thin(cx, cy, color):
    return (P(f'M{cx-156} {cy-30} Q{cx-150} {cy-110} {cx-110} {cy-150} Q{cx-128} {cy-80} {cx-140} {cy-20} Z', color, INK, 3)
            + P(f'M{cx+156} {cy-30} Q{cx+150} {cy-110} {cx+110} {cy-150} Q{cx+128} {cy-80} {cx+140} {cy-20} Z', color, INK, 3))

def glasses(cx, cy):
    return (R(cx - 100, cy - 14, 76, 52, 'none', INK, 5, 12) + R(cx + 24, cy - 14, 76, 52, 'none', INK, 5, 12)
            + L(cx - 24, cy + 8, cx + 24, cy + 8, INK, 5))

CAST = {
    # key: (skin, hair fn, hair color, brow, top color, shade, extras)
    'gichan': ('#efd2b4', hair_short, '#2b2622', '#2b2622', '#5e7f93', '#4b6778'),
    'hyeonsu': ('#e3c19f', hair_short, '#3a332d', '#3a332d', '#6d6a63', '#57544e'),
    'malsun': ('#e8c4a2', hair_perm, '#4a3a33', '#4a3a33', '#b56a7a', '#96525f'),
    'dongcheol': ('#d9ac84', hair_short, '#2f2925', '#2f2925', '#3f7d5f', '#30634a'),
    'yuna': ('#f1d6bb', hair_bob, '#2a2421', '#2a2421', '#dfe9ec', '#b9c9cf'),
    'manbok': ('#dcb693', hair_thin, '#d9d5cc', '#b9b4aa', '#c9d6dc', '#a8b8c0'),
}

MOODS = {
    'gichan': {'': 'base', '-sulk': 'cold', '-soft': 'soft'},
    'hyeonsu': {'': 'base', '-tired': 'worried'},
    'malsun': {'': 'base', '-cry': 'tears', '-laugh': 'soft'},
    'dongcheol': {'': 'base', '-panic': 'shock'},
    'yuna': {'': 'base', '-laugh': 'soft'},
    'manbok': {'': 'think', '-clear': 'base'},
}

def character(key, mood):
    cx, cy = 400, 360
    skin, hair, hair_color, brow, top, shade = CAST[key]
    out = []
    if key in ('malsun', 'yuna'):
        out.append(hair(cx, cy, hair_color))
    out.append(torso(cx, 590, top, shade=shade))
    out.append(neck(cx, 600, skin))
    if key == 'gichan':      # work apron over a hoodie
        out.append(P(f'M{cx-150} 720 L{cx-150} 1000 L{cx+150} 1000 L{cx+150} 720 Q{cx} 760 {cx-150} 720 Z', '#f3ead9'))
        out.append(L(cx - 150, 720, cx - 70, 602, '#f3ead9', 14) + L(cx + 150, 720, cx + 70, 602, '#f3ead9', 14))
        out.append(R(cx - 26, 800, 52, 34, PINK, INK, 3, 4))
    if key == 'hyeonsu':     # shirt, tie, lanyard
        out.append(P(f'M{cx-70} 602 L{cx} 700 L{cx+70} 602 L{cx+40} 596 L{cx} 640 L{cx-40} 596 Z', '#f4f1ea'))
        out.append(P(f'M{cx-16} 650 L{cx+16} 650 L{cx+24} 860 L{cx} 900 L{cx-24} 860 Z', '#4d5a6b'))
    if key == 'malsun':      # cardigan over a pink jeogori collar
        out.append(P(f'M{cx-60} 600 L{cx+10} 720 L{cx+70} 600 L{cx+50} 596 L{cx+8} 672 L{cx-40} 596 Z', '#f3c9d0'))
        out.append(L(cx + 10, 720, cx + 10, 1000, shade, 6))
    if key == 'dongcheol':   # football bib with a 9
        out.append(P(f'M{cx-170} 640 L{cx-150} 1000 L{cx+150} 1000 L{cx+170} 640 Q{cx} 720 {cx-170} 640 Z', '#f0c64a'))
        out.append(T(cx, 900, '9', 150, INK, 800))
    if key == 'yuna':        # nurse tunic, name badge
        out.append(P(f'M{cx-60} 602 L{cx} 690 L{cx+60} 602', 'none', INK, 4))
        out.append(R(cx + 110, 770, 90, 50, '#fffaf2', INK, 3, 6) + L(cx + 124, 795, cx + 186, 795, INK, 3))
    if key == 'manbok':      # hospital gown buttoned to the top
        for y in (640, 720, 800, 880):
            out.append(C(cx, y, 9, '#fffaf2', INK, 3))
        out.append(L(cx, 610, cx, 1000, shade, 5))
    old = key in ('manbok', 'malsun')
    out.append(face(cx, cy, skin, mood, brow=brow, wrinkles=3 if key == 'manbok' else (1 if key == 'malsun' else 0),
                    spots=key == 'manbok', tears=mood == 'tears', blush=key in ('yuna', 'malsun') or mood == 'soft',
                    smile=key in ('dongcheol',)))
    if key not in ('malsun', 'yuna'):
        out.append(hair(cx, cy, hair_color))
    else:
        out.append(P(f'M{cx-150} {cy-60} Q{cx-60} {cy-150} {cx+40} {cy-120} Q{cx+120} {cy-110} {cx+150} {cy-60} '
                     f'Q{cx+130} {cy-190} {cx} {cy-196} Q{cx-130} {cy-190} {cx-150} {cy-60} Z', hair_color))
    if key == 'hyeonsu':
        out.append(glasses(cx, cy))
    if key == 'manbok' and mood == 'think':   # unfocused: half-closed lids
        out.append(L(cx - 84, cy + 4, cx - 40, cy + 4, INK, 5) + L(cx + 40, cy + 4, cx + 84, cy + 4, INK, 5))
    if key == 'dongcheol' and mood == 'shock':
        out.append(P(f'M{cx+170} {cy-120} q14 26 0 44 q-14 -18 0 -44 Z', '#8fc3dc', INK, 3))
    return svg(800, 1000, ''.join(out))

# ---------------------------------------------------------------- items

def tag(lines, *, envelope=None, crossed=0, back=False):
    out = [P('M70 60 L330 60 L330 300 L200 360 L70 300 Z', PINK), C(200, 96, 14, PAPER)]
    out.append(P('M200 82 Q196 30 228 8', 'none', '#8a7f72', 4))
    if not back:
        y = 150
        for i, (text, size) in enumerate(lines):
            out.append(T(200, y, text, size, INK, 700))
            if i < crossed:
                out.append(L(110, y - size * 0.35, 290, y - size * 0.35, INK, 3))
            y += size + 12
    if envelope:
        out.append(P('M214 250 L372 232 L384 330 L226 348 Z', PAPER))
        out.append(P('M214 250 L300 296 L372 232', 'none', INK, 3))
        out.append(T(300, 328, envelope, 17, INK, 500, extra='transform="rotate(-6 300 328)"'))
        out.append(L(232, 258, 250, 256, '#8a8f96', 5) + L(336, 246, 354, 244, '#8a8f96', 5))
    return svg(400, 400, ''.join(out))

def paper(lines, *, tone='#efe2b8', size=24, title=None, tape=True):
    out = [P('M56 40 L344 48 L338 364 L50 356 Z', tone)]
    if tape:
        out.append(R(160, 28, 80, 26, '#d8ceb0', INK, 2, 2, 'opacity="0.9"'))
    y = 96
    if title:
        out.append(T(200, y, title, size + 4, INK, 800)); y += size + 26
    for text in lines:
        out.append(T(74, y, text, size, INK, 700, 'start')); y += size + 18
    return svg(400, 400, ''.join(out))

def garment(kind):
    hook = P('M200 70 Q200 34 226 34 Q246 34 246 52', 'none', '#8a7f72', 5) + P('M90 110 L200 70 L310 110', 'none', '#8a7f72', 5)
    if kind == 'jacket':
        body = P('M110 100 L60 160 L88 350 L312 350 L340 160 L290 100 L230 96 L200 150 L170 96 Z', '#c9cdd3')
        body += ''.join(C(90 + (i * 53) % 220, 130 + (i * 37) % 200, 5, '#fffaf2', None) for i in range(26))
        body += L(200, 150, 200, 350)
    elif kind == 'hanbok':
        body = P('M130 100 L70 190 L110 210 L150 170 L250 170 L290 210 L330 190 L270 100 L200 140 Z', '#f3c9d0')
        body += P('M140 170 L70 370 L330 370 L260 170 Z', '#f6dbe0') + P('M200 140 L236 260 L252 252', 'none', '#b56a7a', 7)
    elif kind == 'skirt':
        body = R(120, 104, 160, 26, '#2f3d5c') + P('M120 130 L70 340 L330 340 L280 130 Z', '#3a4b70')
        body += ''.join(L(120 + i * 27, 130, 80 + i * 40, 340, '#2a3552', 3) for i in range(1, 6))
    elif kind in ('suit', 'navy_suit'):
        col = '#2c2b2e' if kind == 'suit' else '#2f3f66'
        body = P('M112 100 L66 170 L92 360 L308 360 L334 170 L288 100 L232 96 L200 190 L168 96 Z', col)
        body += P('M168 96 L200 190 L232 96 L214 92 L200 130 L186 92 Z', '#f4f1ea') + L(200, 190, 200, 360, '#111', 3)
    else:  # coat
        body = P('M112 96 L60 180 L84 378 L316 378 L340 180 L288 96 L236 92 L200 160 L164 92 Z', '#c69a63')
        body += L(200, 160, 200, 378) + C(186, 220, 6, '#6e5334') + C(186, 280, 6, '#6e5334') + C(186, 340, 6, '#6e5334')
    bag = P('M56 92 L344 92 L352 388 L48 388 Z', '#ffffff', '#b9c2c6', 2, 'opacity="0.22"')
    return svg(400, 400, hook + body + bag + R(292, 108, 44, 60, PINK, INK, 3, 3))

def items():
    save('items/tag_a.svg', tag([('약국 뒤', 26), ('키 큰 총각', 30), ('지가 온다 함', 20), ('09.10', 20)], envelope='사진 1, 쪽지 1'))
    save('items/tag_b.svg', tag([('목련빌라', 26), ('3층 새댁', 30), ('올 때까지 둔다', 20), ('작년 11', 20)], envelope='옷핀 2'))
    save('items/tag_c.svg', tag([('치마 줄여', 26), ('달라는 학생', 28), ('2센치만 줄임', 20), ('08.5', 20)], envelope='빵 쿠폰 1, 쪽지 1'))
    save('items/tag_d.svg', tag([('과일 트럭', 32), ('영정 사진', 22), ('돈 안 받음', 20), ('작년 10', 20)], envelope='예약증 1'))
    save('items/tag_e.svg', tag([('방앗간 영감', 30), ('추워지면', 22), ('찾아간다 함', 22), ('작년 9', 20)], envelope='수첩 1'))
    save('items/tag_me.svg', tag([('23.3', 24), ('24.3', 24), ('25.3', 30), ('본인이 입어 봐야 함', 17)], envelope='면접 안내문 1', crossed=2))
    save('items/envelope.svg', svg(400, 400, P('M60 120 L340 100 L356 280 L76 300 Z', PAPER) + P('M60 120 L206 214 L340 100', 'none', INK, 3)
                                   + L(92, 134, 122, 131, '#8a8f96', 7) + L(280, 116, 310, 113, '#8a8f96', 7)))
    save('items/rules.svg', paper(['하나. 주머니 것은', '    안 본다.', '둘. 외상은 적는다.', '    달라고는 안 한다.', '셋. 안 찾아가도', '    안 버린다.'], size=24))
    save('items/rule4.svg', paper(['넷. 문 닫을 때', '    다리미 코드', '    뽑았나 본다.'], size=30, tone='#f3e7bf'))
    save('items/bill.svg', paper(['보증금        500', '미납 임대료  -150', '원상복구     -200', '간판 철거     -30', '세탁물 예치  -120', '반환액           0'],
                                 tone='#fbf8f1', size=22, title='정 산 서', tape=False))
    led = [P('M40 90 L200 70 L360 90 L360 340 L200 320 L40 340 Z', '#fbf5e6'), L(200, 70, 200, 320, INK, 3)]
    for i in range(7):
        y = 124 + i * 28
        led.append(L(64, y + i * 0, 180, y - 10, '#b9ad98', 2) + L(220, y - 10, 336, y, '#b9ad98', 2))
    led += [C(84, 142, 9, 'none', '#c0453a', 3), C(84, 198, 9, 'none', '#c0453a', 3), P('M236 250 l10 -18 l10 18 Z', 'none', '#c0453a', 3),
            T(300, 150, '방 25', 22, '#c0453a', 800), P('M246 190 l5 12 l13 0 l-10 8 l4 13 l-12 -8 l-11 8 l4 -13 l-10 -8 l13 0 Z', 'none', '#c0453a', 3)]
    save('items/ledger.svg', svg(400, 400, ''.join(led)))
    save('items/pocketbook.svg', svg(400, 400, R(100, 50, 200, 300, '#3f6f58', INK, 4, 10) + R(116, 70, 168, 264, '#fbf5e6', INK, 3, 4)
                                     + T(200, 120, '세탁소 세 50', 22, INK, 700) + T(200, 160, '25는 돈으로', 20, INK, 600) + T(200, 196, '25는 빨래로', 20, INK, 600)
                                     + T(200, 240, '96년부터', 20, INK, 600) + T(200, 290, '말로 한 약속', 20, '#c0453a', 700)))
    for kind in ('jacket', 'hanbok', 'skirt', 'suit', 'coat', 'navy_suit'):
        save(f'items/{kind}.svg', garment(kind))
    save('items/notice.svg', paper(['喪 中', '맡기신 옷', '찾아가세요.', '일요일까지 엽니다.'], tone='#fbf8f1', size=28))
    hem = [R(40, 60, 320, 280, '#2f3f66', INK, 4, 6), L(40, 250, 360, 250, '#5a6da0', 3, 'stroke-dasharray="14 10"'),
           L(40, 196, 360, 196, '#5a6da0', 3, 'stroke-dasharray="14 10"'), T(200, 232, '3센치 · 접었다 편 자국', 20, PAPER, 600),
           P('M40 304 L360 304', 'none', PAPER, 3, 'stroke-dasharray="6 8"')]
    save('items/hem.svg', svg(400, 400, ''.join(hem)))
    save('char/me.svg', svg(800, 1000, f'<g transform="translate(200 300) scale(1)">' + P('M70 60 L330 60 L330 300 L200 360 L70 300 Z', PINK) + C(200, 96, 14, PAPER) + '</g>'))

# ---------------------------------------------------------------- backgrounds

def hung(x, y, color, w=120, h=250, tag_color=PINK, cover=False):
    out = [P(f'M{x} {y-40} Q{x} {y-62} {x+14} {y-62}', 'none', '#8a7f72', 4)]
    out.append(P(f'M{x-w/2} {y} L{x-w/2-10} {y+h} L{x+w/2+10} {y+h} L{x+w/2} {y} L{x+16} {y-18} L{x} {y+8} L{x-16} {y-18} Z', color))
    if cover:
        out.append(L(x, y - 10, x, y + h, '#1b2440', 4))
    else:
        out.append(P(f'M{x-w/2-12} {y-12} L{x+w/2+12} {y-12} L{x+w/2+20} {y+h+16} L{x-w/2-20} {y+h+16} Z', '#ffffff', '#c9d2d6', 2, 'opacity="0.2"'))
    out.append(R(x + w / 2 - 34, y + 20, 28, 40, tag_color, INK, 3, 2))
    return ''.join(out)

PAL = {
    'day':   dict(sky='#bcd3dc', wall='#e9e1d0', wall2='#d8cfbb', sign='#a9c7d6', glass='#dcebee', road='#b8b2a6', lamp='#f6efe2', dark=0),
    'dusk':  dict(sky='#e2b99a', wall='#d6c3ab', wall2='#bfab93', sign='#8fa9b6', glass='#f6dfae', road='#9c9186', lamp='#ffe9b0', dark=0.12),
    'night': dict(sky='#2b2a33', wall='#4a4750', wall2='#3b3941', sign='#5c6f7a', glass='#f1d896', road='#2f2d33', lamp='#ffe9b0', dark=0.3),
}

def lead_from_behind(cx):
    """The lead has no face in this story: a figure seen from behind, back after ten years, tag in hand."""
    coat, dark = '#2c2a33', '#1d1b22'
    out = [E(cx, 806, 120, 12, '#15131a', None, 0, 'opacity="0.5"')]
    out.append(R(cx + 62, 668, 78, 128, '#6b4a3a', INK, 4, 8) + R(cx + 86, 640, 30, 30, 'none', INK, 5, 6) + L(cx + 62, 716, cx + 140, 716, INK, 3))
    out.append(R(cx - 34, 700, 28, 100, dark) + R(cx + 6, 700, 28, 100, dark))
    out.append(P(f'M{cx-42} 800 L{cx-4} 800 L{cx-4} 788 L{cx-36} 788 Z', '#15131a', INK, 3) + P(f'M{cx+4} 800 L{cx+42} 800 L{cx+36} 788 L{cx+4} 788 Z', '#15131a', INK, 3))
    out.append(P(f'M{cx-66} 520 Q{cx-74} 500 {cx-40} 492 L{cx+40} 492 Q{cx+74} 500 {cx+66} 520 L{cx+74} 728 L{cx-74} 728 Z', coat))
    out.append(L(cx, 560, cx, 728, dark, 4))
    out.append(P(f'M{cx-66} 520 L{cx-88} 650 L{cx-70} 656 L{cx-52} 560 Z', coat) + P(f'M{cx+66} 520 L{cx+90} 668 L{cx+72} 672 L{cx+52} 560 Z', coat))
    out.append(R(cx - 16, 470, 32, 30, '#d9b08c', INK, 3))
    out.append(E(cx, 444, 42, 46, '#231f24'))
    out.append(P(f'M{cx-58} 496 Q{cx} 520 {cx+58} 496 L{cx+50} 520 Q{cx} 540 {cx-50} 520 Z', '#8a3f4a'))
    out.append(C(cx - 79, 660, 11, '#d9b08c', INK, 3))
    out.append(f'<g transform="translate({cx-104} 664) rotate(12)">' + P('M0 0 L34 0 L34 40 L17 52 L0 40 Z', PINK, INK, 3) + C(17, 9, 4, PAPER, INK, 2) + '</g>')
    # stand closer than the shop: larger, cut off at the shins, clear of the title text above
    return f'<g transform="translate({cx} 508) scale(1.15) translate({-cx} -398)">' + ''.join(out) + '</g>'

def shop_front(p, title=False):
    out = [R(0, 0, 1600, 900, p['sky'], None)]
    out.append(R(0, 80, 360, 640, p['wall2']) + R(60, 130, 240, 80, '#4f8f6a') + T(180, 186, '홍 약 국', 44, PAPER, 800))
    out.append(R(110, 300, 140, 420, p['glass']))
    out.append(R(360, 40, 1000, 680, p['wall']))
    for x in (470, 760, 1050):
        out.append(R(x, 80, 190, 130, p['glass']) + L(x + 95, 80, x + 95, 210, INK, 3))
    out.append(R(440, 270, 840, 110, p['sign']))
    out.append(T(700, 348, '세탁', 76, '#f4f8f9', 800) + T(1000, 346, '세탁·수선', 40, '#f4f8f9', 700))
    out.append(T(540, 348, '○○', 76, '#c4d6de', 800, extra='opacity="0.45"'))
    out.append(R(440, 400, 840, 40, '#8a8f96') + ''.join(L(440, 400 + i * 8, 1280, 400 + i * 8, '#6f747b', 2) for i in range(1, 5)))
    out.append(R(440, 440, 840, 280, p['glass']))
    out.append(R(800, 440, 160, 280, p['glass']) + L(880, 440, 880, 720, INK, 3))
    for i, col in enumerate(('#c9cdd3', '#f3c9d0', '#3a4b70', '#2c2b2e', '#c69a63', '#2f3f66')):
        if 800 <= 480 + i * 130 <= 900:
            continue
        out.append(f'<g transform="translate({500 + i * 132} 500) scale(0.62)">{hung(0, 0, col, cover=i == 5)}</g>')
    out.append(L(450, 470, 1270, 470, '#8a7f72', 5))
    out.append(R(1360, 120, 240, 600, p['wall2']) + R(1400, 180, 160, 60, '#c0453a') + T(1480, 222, '분 식', 36, PAPER, 800))
    out.append(R(0, 720, 1600, 180, p['road'], None) + L(0, 720, 1600, 720))
    out.append(R(1500, 380, 14, 340, '#5c5a57') + R(1460, 360, 96, 26, '#5c5a57'))
    if p['dark']:
        out.append(R(0, 0, 1600, 900, '#1a1820', None, 0, 0, f'opacity="{p["dark"]}"'))
        out.append(R(440, 440, 840, 280, p['lamp'], None, 0, 0, 'opacity="0.35"'))
    if title:
        out.append(R(0, 0, 1600, 900, '#1a1820', None, 0, 0, 'opacity="0.38"'))
        out.append(R(440, 440, 840, 280, '#ffe9b0', None, 0, 0, 'opacity="0.3"'))
        out.append(lead_from_behind(1010))
    return svg(1600, 900, ''.join(out))

def shop_inside(night=False):
    wall, floor = ('#e9e1d0', '#b9ab95') if not night else ('#cdbf9f', '#8c7f6c')
    out = [R(0, 0, 1600, 900, wall, None), R(0, 660, 1600, 240, floor, None), L(0, 660, 1600, 660)]
    out.append(L(380, 150, 1560, 150, '#8a7f72', 8))
    for i, col in enumerate(('#c9cdd3', '#f3c9d0', '#3a4b70', '#2c2b2e', '#c69a63', '#2f3f66')):
        out.append(f'<g transform="translate({640 + i * 150} 230) scale(0.9)">{hung(0, 0, col, cover=i == 5)}</g>')
    # wall: rules paper and calendar
    out.append(f'<g transform="rotate(-2 208 270)">{R(120, 170, 176, 200, "#efe2b8", INK, 3)}'
               + ''.join(L(140, 210 + i * 26, 276, 210 + i * 26, '#6b6254', 4) for i in range(6)) + '</g>')
    out.append(R(330, 170, 150, 200, '#fbf8f1', INK, 3) + R(330, 170, 150, 46, '#4f8f6a', INK, 3) + T(405, 204, '2월', 28, PAPER, 800)
               + ''.join(C(352 + (i % 5) * 26, 244 + (i // 5) * 28, 4, '#8a7f72', None) for i in range(25)))
    # counter with ledger
    out.append(R(360, 560, 520, 240, '#a98a63') + R(340, 536, 560, 34, '#c2a37a'))
    out.append(P('M500 520 L576 508 L652 520 L652 548 L576 538 L500 548 Z', '#fbf5e6') + L(576, 508, 576, 538, INK, 3))
    out.append(R(760, 470, 70, 70, '#3a3f46') + R(750, 520, 90, 20, '#2a2e33'))
    # ironing board, iron, mat
    out.append(P('M1100 560 L1500 560 L1470 592 L1130 592 Z', '#dfe6e8') + L(1180, 592, 1260, 790) + L(1420, 592, 1340, 790))
    out.append(P('M1230 520 L1340 520 Q1362 520 1356 548 L1220 548 Z', '#8a8f96') + P('M1250 520 Q1290 482 1330 520', 'none', INK, 6))
    out.append(P('M1356 536 Q1420 600 1392 680 Q1380 720 1420 730', 'none', '#3a3f46', 4))
    out.append(E(1290, 812, 96, 22, PINK, INK, 3, 'opacity="0.8"'))
    # sewing machine and back-room door
    out.append(R(60, 520, 220, 26, '#c2a37a') + L(90, 546, 90, 760) + L(250, 546, 250, 760)
               + P('M90 520 L90 430 L230 430 Q250 430 250 456 L250 470 L200 470 L200 520 Z', '#3a3f46') + C(240, 450, 16, '#8a8f96'))
    out.append(R(20, 100, 60, 120, '#a98a63'))
    if night:
        out.append(R(0, 0, 1600, 900, '#1a1820', None, 0, 0, 'opacity="0.34"'))
        out.append(P('M860 0 L1060 0 L1260 660 L660 660 Z', '#ffe9b0', None, 0, 'opacity="0.16"'))
    return svg(1600, 900, ''.join(out))

def rack():
    out = [R(0, 0, 1600, 900, '#e4dccb', None), L(0, 150, 1600, 150, '#8a7f72', 10)]
    for i, col in enumerate(('#c9cdd3', '#f3c9d0', '#3a4b70', '#2c2b2e', '#c69a63', '#2f3f66')):
        x = 160 + i * 256
        out.append(L(x, 150, x, 210, '#8a7f72', 4))
        out.append(f'<g transform="translate({x} 260) scale(1.5)">{hung(0, 0, col, 110, 300, cover=i == 5)}</g>')
        if i == 0:
            out.append(''.join(C(x - 60 + (k * 31) % 120, 300 + (k * 53) % 380, 5, '#fffaf2', None) for k in range(30)))
    out.append(R(0, 800, 1600, 100, '#b9ab95', None) + L(0, 800, 1600, 800))
    return svg(1600, 900, ''.join(out))

def back_room():
    out = [R(0, 0, 1600, 900, '#3a3941', None), R(0, 620, 1600, 280, '#57504a', None), L(0, 620, 1600, 620)]
    out.append(R(1040, 120, 360, 300, '#2b2a33') + L(1220, 120, 1220, 420) + L(1040, 270, 1400, 270) + C(1300, 200, 26, '#f1e6c4', None))
    out.append(P('M160 700 Q500 640 900 690 L940 830 L140 840 Z', '#c97f8d') + P('M160 700 Q300 640 420 690 L420 720 Q300 690 180 730 Z', '#f3ead9'))
    out.append(R(200, 180, 150, 400, '#8a8f96') + R(214, 194, 122, 372, '#56606a'))
    out.append(R(520, 520, 110, 90, '#a98a63') + P('M540 520 L560 440 L590 440 L610 520 Z', '#ffe9b0') + E(575, 610, 240, 60, '#ffe9b0', None, 0, 'opacity="0.14"'))
    out.append(P('M660 600 L760 588 L860 600 L860 632 L760 620 L660 632 Z', '#fbf5e6') + L(760, 588, 760, 620, INK, 3))
    return svg(1600, 900, ''.join(out))

def villa_door():
    out = [R(0, 0, 1600, 900, '#cfc6b4', None), R(0, 740, 1600, 160, '#9c9186', None), L(0, 740, 1600, 740)]
    out.append(R(560, 120, 440, 620, '#5e7f73') + R(600, 170, 360, 240, '#557367', INK, 3) + R(600, 450, 360, 250, '#557367', INK, 3))
    out.append(C(940, 440, 16, '#d9c58a') + R(740, 200, 80, 44, PAPER, INK, 3) + T(780, 232, '301', 28, INK, 800))
    out.append(R(1040, 330, 50, 70, '#e9e1d0') + C(1065, 365, 12, '#8a8f96'))
    for i, x in enumerate((200, 300, 400)):
        out.append(P(f'M{x-36} 660 L{x+36} 660 L{x+28} 740 L{x-28} 740 Z', '#b0704f') + P(f'M{x} 660 Q{x-20} 610 {x-8} 580 M{x} 660 Q{x+18} 620 {x+12} 596', 'none', '#8d7a55', 4))
    out.append(R(1180, 560, 70, 180, '#6d6a63') + L(1215, 560, 1215, 420, '#8a5a3a', 8) + P('M1215 420 Q1215 396 1240 396', 'none', '#8a5a3a', 8))
    out.append(L(1320, 0, 1320, 740, '#b3a994', 6) + P('M1320 740 L1600 600', 'none', '#b3a994', 6))
    return svg(1600, 900, ''.join(out))

def field():
    out = [R(0, 0, 1600, 900, '#bcd3dc', None), R(0, 300, 1600, 150, '#d8cfbb') ]
    out += [R(140 + i * 150, 330, 90, 70, '#dcebee', INK, 3) for i in range(9)]
    out.append(R(0, 450, 1600, 450, '#c9a877', None) + L(0, 450, 1600, 450))
    out.append(E(800, 760, 520, 120, 'none', '#f6efe2', 6) + L(800, 520, 800, 900, '#f6efe2', 6))
    out.append(R(110, 400, 12, 150, '#f6efe2') + R(360, 400, 12, 150, '#f6efe2') + R(110, 400, 262, 12, '#f6efe2'))
    out.append(R(1080, 400, 380, 130, '#8a8f96') + R(1060, 530, 420, 24, '#6d6a63'))
    out.append(R(1100, 300, 340, 70, '#fbf8f1', INK, 3) + T(1270, 330, '달못동 조기축구회', 26, INK, 800) + T(1270, 358, '창립 25주년', 22, '#c0453a', 800))
    out.append(L(1100, 300, 1100, 400) + L(1440, 300, 1440, 400))
    out.append(C(640, 700, 22, '#fbf8f1') + P('M628 692 l12 -6 l12 8 l-4 14 l-14 0 Z', INK, None))
    return svg(1600, 900, ''.join(out))

def hospital(room=False):
    out = [R(0, 0, 1600, 900, '#e3ebe8', None), R(0, 660, 1600, 240, '#b9c7c2', None), L(0, 660, 1600, 660)]
    out.append(R(0, 420, 1600, 40, '#c9a877', None) + L(0, 420, 1600, 420, INK, 3) + L(0, 460, 1600, 460, INK, 3))
    if not room:
        for i, x in enumerate((180, 620, 1060)):
            out.append(R(x, 150, 220, 510, '#cfdad6') + R(x + 60, 200, 100, 120, '#dcebee', INK, 3) + R(x + 74, 100, 72, 36, PAPER, INK, 3)
                       + T(x + 110, 127, f'30{i + 1}', 22, INK, 800))
        out.append(R(1340, 300, 260, 360, '#fbf8f1') + R(1340, 300, 260, 30, '#8fb3a8', INK, 3) + T(1470, 290, '간호사실', 26, INK, 800))
    else:
        out.append(R(980, 110, 460, 300, '#bcd3dc') + L(1210, 110, 1210, 410) + R(1010, 320, 110, 60, '#8a8f96', INK, 3) + C(1040, 384, 14, '#3a3f46') + C(1094, 384, 14, '#3a3f46'))
        out.append(R(960, 100, 30, 330, '#d9e3df', INK, 3) + R(1430, 100, 30, 330, '#d9e3df', INK, 3))
        out.append(R(300, 520, 760, 60, '#fbf8f1') + R(300, 580, 760, 110, '#cfdad6') + R(260, 440, 50, 300, '#8a8f96') + R(1050, 500, 40, 240, '#8a8f96'))
        out.append(P('M340 520 Q420 470 520 520 Z', '#fbf8f1') + P('M560 520 Q800 480 1040 520 L1040 560 L560 560 Z', '#c69a63'))
        out.append(R(120, 520, 120, 170, '#a98a63') + C(180, 500, 26, '#f0a24a') + C(214, 506, 22, '#f0a24a'))
        out.append(R(1140, 120, 60, 36, PAPER, INK, 3) + T(1170, 146, '302', 20, INK, 800))
    return svg(1600, 900, ''.join(out))

def main():
    for key in CAST:
        for suffix, mood in MOODS[key].items():
            save(f'char/{key}{suffix}.svg', character(key, mood))
    items()
    save('bg/title.svg', shop_front(PAL['dusk'], title=True))
    save('bg/shop_front.svg', shop_front(PAL['day']))
    save('bg/shop_dusk.svg', shop_front(PAL['dusk']))
    save('bg/shop_inside.svg', shop_inside())
    save('bg/shop_night.svg', shop_inside(True))
    save('bg/rack.svg', rack())
    save('bg/back_room.svg', back_room())
    save('bg/villa_door.svg', villa_door())
    save('bg/field.svg', field())
    save('bg/hospital_hall.svg', hospital())
    save('bg/hospital_room.svg', hospital(True))

if __name__ == '__main__':
    main()
