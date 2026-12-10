"""Draw the 막차 art set: flat fills, warm-dark outline, one orange accent.

Usage: python3 scripts/generate-makcha-art.py public/game-list/makcha/assets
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

def build_character(key, mood):
    cx, cy = 400, 360
    skin = SKIN[key]
    parts, defs = [], ''
    if key == 'jio':
        defs = hatch('h', '#ffffff', 16, 3, 40, 0.07)
        parts.append(P('M220 230 Q200 470 250 560 L550 560 Q600 470 580 230 Z', '#1c1a1d'))  # back hair
        parts.append(neck(cx, 600, skin))
        parts.append(torso(cx, 600, '#1f2b3d', shade='#2d3c52'))
        parts.append(R(0, 0, 800, 1000, 'url(#h)', None))
        parts.append(P('M300 610 L400 760 L500 610', '#f4f1ea', INK, 3))  # shirt
        # orange scarf
        parts.append(P('M318 612 Q400 690 482 612 L470 660 Q400 720 330 660 Z', '#e07a3f'))
        parts.append(P('M420 680 L470 800 L430 810 L405 700 Z', '#c9642c'))
        parts.append(P('M300 610 L250 1000 M500 610 L550 1000', 'none', '#121a26', 5))  # lapels
        parts.append(R(530, 760, 70, 16, '#c9c2b0', INK, 2))  # name bar
        parts.append(face(cx, cy, skin, mood, brow='#1c1a1d', blush=mood == 'shock'))
        parts.append(P('M248 300 Q240 150 400 140 Q560 150 552 300 Q500 220 430 230 Q380 190 300 250 Q270 270 248 300 Z', '#1c1a1d'))  # bangs
        parts.append(P('M250 300 Q232 400 262 470 L282 470 Q262 380 280 300 Z', '#1c1a1d'))
        parts.append(P('M550 300 Q568 400 538 470 L518 470 Q538 380 520 300 Z', '#1c1a1d'))
    elif key == 'baek':
        defs = hatch('h', '#000000', 14, 2, 30, 0.08)
        parts.append(neck(cx, 600, skin))
        parts.append(torso(cx, 600, '#7d7f7a', shade='#666862'))
        parts.append(R(0, 600, 800, 400, 'url(#h)', None))
        parts.append(P('M330 612 L400 700 L470 612', '#d9d4c6', INK, 3))
        parts.append(L(400, 700, 400, 1000, INK, 4))  # zipper
        for y in (760, 860, 960):
            parts.append(P(f'M110 {y} Q400 {y+30} 690 {y}', 'none', '#5a5c57', 4))  # quilting
        parts.append(face(cx, cy, skin, mood, brow='#8d8b85', wrinkles=3, spots=True, face_w=148))
        parts.append(P('M262 250 Q270 165 400 160 Q530 165 538 250 Q520 205 470 200 Q400 190 330 205 Q285 215 262 250 Z', '#b7b5ae'))
        parts.append(P('M256 260 Q246 300 256 330 L270 300 Z M544 260 Q554 300 544 330 L530 300 Z', '#b7b5ae'))
    elif key == 'miran':
        defs = hatch('h', '#ffffff', 16, 3, 40, 0.08)
        parts.append(P('M240 210 Q210 420 260 470 L540 470 Q590 420 560 210 Z', '#3a2a25'))
        parts.append(neck(cx, 600, skin))
        parts.append(torso(cx, 600, '#7b3340', shade='#62282f'))
        parts.append(R(0, 600, 800, 400, 'url(#h)', None))
        parts.append(P('M310 640 L490 640 L520 1000 L280 1000 Z', '#e9e1d2', INK, 3))  # apron
        parts.append(P('M310 640 Q400 600 490 640', 'none', INK, 3))
        parts.append(R(350, 760, 100, 70, '#d8cfbe', INK, 3))  # apron pocket
        parts.append(face(cx, cy, skin, mood, brow='#3a2a25', wrinkles=1, tears=mood == 'tears', face_w=148))
        # permed hair as bumps
        bumps = ''.join(C(400 + 150 * math.cos(a), 250 + 95 * math.sin(a) - 30, 46, '#3a2a25') for a in [math.pi + i * math.pi / 6 for i in range(7)])
        parts.append(bumps)
        parts.append(C(400, 130, 52, '#3a2a25'))  # bun
    elif key == 'kang':
        defs = hatch('h', '#ffffff', 10, 1.5, 0, 0.06)
        parts.append(neck(cx, 600, skin))
        parts.append(torso(cx, 600, '#23262c', shade='#33373f'))
        parts.append(R(0, 600, 800, 400, 'url(#h)', None))
        parts.append(P('M318 612 L400 740 L482 612', '#f3f3f0', INK, 3))
        parts.append(P('M382 640 L418 640 L430 700 L400 900 L370 700 Z', '#2f3e63'))  # tie
        for y in (680, 740, 800, 860):
            parts.append(L(372, y, 428, y - 30, '#8a2f35', 5))
        parts.append(P('M318 612 L260 1000 M482 612 L540 1000', 'none', '#15171b', 5))
        parts.append(face(cx, cy, skin, mood, brow='#1e1b19', face_w=145, smile=True))
        parts.append(P('M255 280 Q250 160 400 150 Q555 160 545 280 Q520 220 440 214 L380 205 Q300 210 270 250 Z', '#1e1b19'))  # side part
        parts.append(L(372, 160, 352, 214, '#3a3632', 3))
    elif key == 'dain':
        defs = hatch('h', '#ffffff', 18, 3, 45, 0.07)
        parts.append(P('M230 220 Q200 520 240 700 L560 700 Q600 520 570 220 Z', '#151414'))  # long hair back
        parts.append(neck(cx, 600, skin))
        parts.append(torso(cx, 600, '#8a8d93', shade='#73767c'))
        parts.append(R(0, 600, 800, 400, 'url(#h)', None))
        parts.append(P('M300 620 Q400 700 500 620', 'none', INK, 4))  # hood edge
        parts.append(P('M350 650 L345 820 M450 650 L455 820', 'none', '#f2f2f2', 4))  # drawstrings
        parts.append(face(cx, cy, skin, mood, brow='#151414', face_w=140, blush=True))
        parts.append(P('M255 300 Q250 160 400 150 Q550 160 545 300 L520 260 L470 240 L420 262 L370 238 L320 262 L280 250 Z', '#151414'))
        parts.append(P('M552 400 Q600 470 590 560', 'none', '#f5f5f5', 4))  # earbud wire
        parts.append(C(548, 392, 10, '#f5f5f5', INK, 2))
    elif key == 'grandma':
        defs = '<pattern id="flower" width="60" height="60" patternUnits="userSpaceOnUse">' \
               '<circle cx="15" cy="15" r="7" fill="#e7a0a8"/><circle cx="45" cy="45" r="6" fill="#f2d27a"/></pattern>'
        parts.append(neck(cx, 600, skin))
        parts.append(torso(cx, 600, '#5f7a5a', shade='#4d6449'))
        parts.append(P('M200 640 L330 620 L360 1000 L180 1000 Z M600 640 L470 620 L440 1000 L620 1000 Z', '#8c3b48'))  # quilted vest
        parts.append(P('M200 640 L330 620 L360 1000 L180 1000 Z M600 640 L470 620 L440 1000 L620 1000 Z', 'url(#flower)', None))
        parts.append(face(cx, cy, skin, mood, brow='#9b958d', wrinkles=4, spots=True, face_w=146))
        bumps = ''.join(C(400 + 148 * math.cos(a), 240 + 90 * math.sin(a) - 20, 40, '#c7c3bb') for a in [math.pi + i * math.pi / 7 for i in range(8)])
        parts.append(bumps)
    return svg(800, 1000, ''.join(parts), defs)

CHARS = {
    'jio': ['base', 'think', 'shock', 'resolve'],
    'baek': ['base', 'soft', 'pain'],
    'miran': ['base', 'worried', 'tears'],
    'kang': ['base', 'cold'],
    'dain': ['base', 'scared'],
    'grandma': ['base'],
}
for key, moods in CHARS.items():
    for mood in moods:
        name = f'char/{key}.svg' if mood == 'base' else f'char/{key}-{mood}.svg'
        save(name, build_character(key, mood))

# ---------------------------------------------------------------- backgrounds

W, H = 1600, 900
NIGHT = '#0d1317'
TUBE = '#e9f1df'

def tubes(count_on=7, y=78, x0=330, x1=1270):
    out = []
    for i in range(7):
        x = x0 + i * (x1 - x0) / 6
        on = i < count_on
        out.append(R(x - 46, y - 8, 92, 16, TUBE if on else '#3a3f3c', INK, 3, 6))
        if on:
            out.append(E(x, y + 30, 120, 40, '#f4f8e9', None, 0, 'opacity="0.08"'))
    return ''.join(out)

def car_interior(seat, wall, floor, tube_count=7, accent=None):
    out = [R(0, 0, W, H, wall, None)]
    # ceiling
    out.append(P(f'M0 0 L{W} 0 L1180 230 L420 230 Z', '#d5d8cc'))
    out.append(tubes(tube_count, 52))
    # windows left/right (perspective)
    for side in (-1, 1):
        for i in range(4):
            t0, t1 = i / 4, (i + 0.72) / 4
            def X(t): return (420 - 420 * (1 - t)) if side < 0 else (1180 + 420 * (1 - t))
            def Yt(t): return 230 - 230 * (1 - t)
            x0, x1 = X(1 - t0), X(1 - t1)
            y0, y1 = 250 - 150 * (1 - t0), 250 - 150 * (1 - t1)
            yb0, yb1 = 520 + 140 * (1 - t0), 520 + 140 * (1 - t1)
            out.append(P(f'M{x0} {y0} L{x1} {y1} L{x1} {yb1} L{x0} {yb0} Z', NIGHT, INK, 3))
    # far wall with door
    out.append(R(420, 230, 760, 430, wall, INK, 3))
    out.append(R(700, 260, 200, 400, '#9aa39b', INK, 4))
    out.append(R(735, 300, 130, 150, NIGHT, INK, 3))
    # floor
    out.append(P(f'M0 {H} L420 660 L1180 660 L{W} {H} Z', floor))
    out.append(P(f'M640 660 L560 {H} L1040 {H} L960 660 Z', '#5b5148', None))
    # seats rows
    for side in (-1, 1):
        for i in range(5):
            t = i / 5
            sx = 800 + side * (330 + 380 * t)
            sw = 150 + 220 * t
            top = 470 + 120 * t
            h = 150 + 200 * t
            x = sx - (sw if side > 0 else 0) if side < 0 else sx
            x = sx - sw if side < 0 else sx
            out.append(R(x, top, sw, h, seat, INK, 3, 14))
            out.append(R(x + sw * 0.1, top - 0.35 * h, sw * 0.8, 0.45 * h, seat, INK, 3, 18))
            out.append(R(x + sw * 0.25, top - 0.33 * h, sw * 0.5, 0.12 * h, '#ece7da', INK, 2, 6))
    # luggage racks
    out.append(P('M0 160 L420 230 L420 244 L0 182 Z M1600 160 L1180 230 L1180 244 L1600 182 Z', '#8d918b'))
    if accent:
        out.append(accent)
    return ''.join(out)

def bg_car4():
    return svg(W, H, car_interior('#2f5a5c', '#c9cbbe', '#6b6157'))

def bg_car3():
    return svg(W, H, car_interior('#5a4a3d', '#c6c2b4', '#665b50'))

def bg_crew_room():
    b = [R(0, 0, W, H, '#b9bdb2', None), R(0, 0, W, 90, '#9ea398', None), R(700, 30, 300, 26, TUBE, INK, 3, 8)]
    b.append(R(980, 150, 470, 330, NIGHT, INK, 6, 20))  # window
    b.append(R(990, 160, 450, 310, 'none', '#2a343a', 2, 16))
    b.append(R(120, 520, 760, 40, '#8a7a66', INK, 4))  # desk
    b.append(R(140, 560, 30, 340, '#6f6252', INK, 3))
    b.append(R(830, 560, 30, 340, '#6f6252', INK, 3))
    b.append(P('M240 520 L300 460 L520 460 L470 520 Z', '#efe8d6'))  # open logbook
    b.append(L(380, 462, 360, 520, INK, 3))
    b.append(R(620, 430, 80, 90, '#2b2f33', INK, 4, 10))  # radio
    b.append(R(640, 450, 40, 22, '#86c79d', INK, 2, 4))
    b.append(P('M660 430 L660 360', 'none', INK, 5))
    b.append(R(1020, 560, 330, 200, '#6c7a76', INK, 4, 16))  # fold seat
    b.append(R(1040, 520, 290, 50, '#5d6a67', INK, 4, 12))
    b.append(R(110, 120, 220, 300, '#9ba197', INK, 4))  # locker
    b.append(C(300, 270, 10, '#d8b35a', INK, 3))
    b.append(L(130, 200, 310, 200, '#7d8379', 3))
    b.append(R(0, 840, W, 60, '#5b544b', None))
    return svg(W, H, ''.join(b))

def bg_cafe():
    b = [R(0, 0, W, H, '#c2b6a2', None), R(0, 0, W, 110, '#d5d1c4', None)]
    for x in (300, 620, 940, 1260):
        b.append(R(x, 40, 110, 18, TUBE, INK, 3, 8))
    b.append(R(0, 520, W, 380, '#6a4f3e', None))
    b.append(R(100, 430, 1400, 110, '#8b6a52', INK, 5))  # counter
    b.append(R(100, 420, 1400, 24, '#d9cbb4', INK, 4))
    b.append(R(220, 250, 200, 180, '#2d2f33', INK, 5, 12))  # coffee machine
    b.append(R(250, 280, 140, 40, '#5f6468', INK, 3, 6))
    b.append(R(300, 350, 40, 60, '#1a1c1f', INK, 3))
    for i in range(6):
        b.append(P(f'M{520+i*34} 420 L{526+i*34} 360 L{550+i*34} 360 L{556+i*34} 420 Z', '#f4efe4', INK, 2))  # cups
    b.append(R(700, 150, 420, 200, '#1f2a24', INK, 6, 6))  # menu board
    for i, (name, price) in enumerate((('아메리카노', '2,500'), ('캔커피', '1,800'), ('호두과자', '3,000'))):
        b.append(T(740, 205 + i * 50, name, 30, '#e8e2cf', 600, 'start'))
        b.append(T(1080, 205 + i * 50, price, 30, '#e07a3f', 700, 'end'))
    b.append(R(1220, 300, 180, 120, '#3b3d40', INK, 4, 8))  # card reader / receipt tub
    b.append(R(1250, 260, 60, 50, '#f3eee2', INK, 3))
    for x in (300, 600, 900, 1200):  # stools
        b.append(E(x, 720, 70, 20, '#2f3a3a', INK, 4))
        b.append(R(x - 8, 720, 16, 180, '#2a2a2a', INK, 3))
    return svg(W, H, ''.join(b))

def bg_gangway():
    b = [R(0, 0, W, H, '#5f6566', None)]
    for i in range(12):  # bellows folds
        x = 260 + i * 25
        b.append(R(x, 80, 14, 760, '#3d4243', None))
        b.append(R(W - x - 14, 80, 14, 760, '#3d4243', None))
    b.append(R(560, 90, 480, 720, '#8f9692', INK, 5))  # door
    b.append(R(640, 150, 320, 280, NIGHT, INK, 4, 12))
    b.append(R(400, 260, 50, 130, '#b8312f', INK, 4, 6))  # emergency lever
    b.append(T(425, 430, '비상', 26, '#f3d3c8', 800))
    b.append(P(f'M0 {H} L300 760 L1300 760 L{W} {H} Z', '#3b3a37'))
    for i in range(9):
        b.append(L(340 + i * 115, 770, 320 + i * 125, 890, '#55524c', 4))
    b.append(R(700, 40, 200, 20, TUBE, INK, 3, 8))
    return svg(W, H, ''.join(b))

def bg_baggage():
    b = [R(0, 0, W, H, '#4c4f4c', None), R(0, 0, W, 70, '#3e403e', None), R(720, 28, 160, 16, '#cfd6c5', INK, 3, 6)]
    for y in (260, 520):
        b.append(R(60, y, 1480, 22, '#8a8e87', INK, 4))
    # bicycles
    for bx in (220, 470):
        b.append(C(bx, 720, 90, 'none', INK, 10))
        b.append(C(bx + 180, 720, 90, 'none', INK, 10))
        b.append(P(f'M{bx} 720 L{bx+80} 620 L{bx+180} 720 L{bx+60} 720 L{bx+80} 620 L{bx+150} 620', 'none', '#2a6b8f', 9))
    b.append(R(860, 600, 260, 200, '#e8e4da', INK, 5, 16))  # cooler
    b.append(R(860, 600, 260, 50, '#2f6f86', INK, 5, 16))
    # golf bag
    b.append(R(1240, 380, 150, 440, '#26302c', INK, 6, 40))
    b.append(R(1240, 540, 150, 60, '#a33b36', INK, 4))
    for i, x in enumerate((1265, 1300, 1340, 1370)):
        b.append(L(x, 380, x - 10 + i * 6, 290, '#c9ccc4', 7))
        b.append(R(x - 22 + i * 6, 270, 36, 26, '#3c3f3d', INK, 3, 8))
    b.append(R(0, 840, W, 60, '#2e2f2d', None))
    return svg(W, H, ''.join(b))

def mountains(color, base, seed=3, peaks=7, amp=160):
    rnd = random.Random(seed)
    pts = [(0, base)]
    for i in range(peaks + 1):
        x = i * W / peaks
        pts.append((x, base - rnd.uniform(0.4, 1) * amp))
    d = f'M0 {H} L' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in pts) + f' L{W} {H} Z'
    return P(d, color, None)

def bg_solje():
    b = [R(0, 0, W, H, '#0b1016', None)]
    b.append(mountains('#141c22', 460, 5, 6, 220))
    b.append(R(0, 600, W, 300, '#2a2d2f', None))  # platform
    b.append(R(0, 600, W, 14, '#d9c46a', None))  # yellow line
    b.append(R(1140, 260, 16, 340, '#3a3f44', INK, 3))  # lamp post
    b.append(P('M1110 260 L1186 260 L1170 290 L1126 290 Z', '#3a3f44'))
    b.append(E(1148, 420, 260, 220, '#f2e6b4', None, 0, 'opacity="0.10"'))
    b.append(C(1148, 300, 14, '#f6edc2', INK, 2))
    b.append(R(300, 380, 360, 110, '#e9ecef', INK, 6, 8))  # station sign
    b.append(T(480, 455, '솔재', 64, '#1c2a3a', 800))
    b.append(L(330, 490, 330, 600, INK, 6))
    b.append(L(630, 490, 630, 600, INK, 6))
    b.append(R(780, 610, 140, 40, '#3b3f42', INK, 3, 6))  # bench
    return svg(W, H, ''.join(b))

def bg_tunnel():
    b = [R(0, 0, W, H, '#c9cbbe', None)]
    b.append(R(160, 110, 1280, 640, '#05080a', INK, 10, 40))  # window
    b.append(mountains('#10161a', 520, 9, 5, 260).replace('<path', '<path clip-path="url(#win)"'))
    b.append(E(800, 520, 300, 260, '#000000', '#1d2427', 30))  # tunnel mouth
    b.append(E(800, 520, 250, 215, '#000000', '#12181b', 10))
    b.append(R(1060, 330, 40, 110, '#1b1f22', INK, 3, 8))  # signal
    b.append(C(1080, 360, 12, '#5ad18a', None))
    b.append(C(1080, 408, 12, '#4a1816', None))
    b.append(R(0, 760, W, 140, '#8f948b', None))
    b.append(R(160, 110, 1280, 640, 'none', INK, 10, 40))
    defs = '<clipPath id="win"><rect x="160" y="110" width="1280" height="640" rx="40"/></clipPath>'
    return svg(W, H, ''.join(b), defs)

def bg_gangneung():
    defs = '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3e5c"/><stop offset="0.6" stop-color="#9d8aa0"/><stop offset="1" stop-color="#efb27d"/></linearGradient>'
    b = [R(0, 0, W, H, 'url(#sky)', None)]
    b.append(mountains('#34405a', 520, 12, 6, 170))
    b.append(R(0, 600, W, 300, '#3a3d40', None))
    b.append(R(0, 600, W, 14, '#d9c46a', None))
    b.append(R(980, 360, 380, 110, '#e9ecef', INK, 6, 8))
    b.append(T(1170, 435, '강릉', 64, '#1c2a3a', 800))
    b.append(L(1010, 470, 1010, 600, INK, 6))
    b.append(L(1330, 470, 1330, 600, INK, 6))
    for x in (120, 420):  # canopy pillars
        b.append(R(x, 200, 24, 400, '#4a4e52', INK, 3))
    b.append(P('M60 200 L760 200 L740 230 L80 230 Z', '#4a4e52'))
    return svg(W, H, ''.join(b), defs)

def lead_figure(key, x, y, scale):
    """A character bust placed inside a background, as a nested drawing with its own defs."""
    inner = build_character(key, 'base').split('>', 1)[1].rsplit('</svg>', 1)[0]
    # the portrait's full-frame texture would show as a box on a background
    inner = inner.replace(R(0, 0, 800, 1000, 'url(#h)', None), '')
    return f'<svg x="{x}" y="{y}" width="{800 * scale:g}" height="{1000 * scale:g}" viewBox="0 0 800 1000">{inner}</svg>'

def bg_title():
    defs = '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b10"/><stop offset="1" stop-color="#18222b"/></linearGradient>'
    b = [R(0, 0, W, H, 'url(#sky)', None)]
    b.append(C(1240, 170, 60, '#efe9d6', None))
    b.append(mountains('#111920', 470, 21, 5, 260))
    b.append(mountains('#0b1116', 620, 23, 7, 150))
    # tunnel mouth on the right hillside
    b.append(E(1330, 640, 120, 110, '#000000', '#222a2e', 18))
    # train curving into it: lit windows
    pts = [(-40, 760), (300, 740), (620, 712), (900, 686), (1130, 664), (1260, 650)]
    for i, (x, y) in enumerate(pts[:-1]):
        nx, ny = pts[i + 1]
        b.append(P(f'M{x} {y} L{nx} {ny} L{nx} {ny+60} L{x} {y+62} Z', '#2b3134', INK, 3))
        for k in range(4):
            wx = x + (nx - x) * (0.12 + k * 0.22)
            wy = y + (ny - y) * (0.12 + k * 0.22) + 12
            b.append(R(wx, wy, (nx - x) * 0.14, 22, '#f2e7b8', None, 0, 2))
    b.append(R(0, 800, W, 100, '#05080b', None))
    # the lead in the foreground, so the poster says whose night this is
    b.append(lead_figure('jio', 770, 430, 0.52))
    return svg(W, H, ''.join(b), defs)

save('bg/title.svg', bg_title())
save('bg/crew_room.svg', bg_crew_room())
save('bg/car4.svg', bg_car4())
save('bg/car3.svg', bg_car3())
save('bg/cafe.svg', bg_cafe())
save('bg/gangway.svg', bg_gangway())
save('bg/baggage.svg', bg_baggage())
save('bg/solje_platform.svg', bg_solje())
save('bg/tunnel_mouth.svg', bg_tunnel())
save('bg/gangneung_dawn.svg', bg_gangneung())

# ---------------------------------------------------------------- items (400x400)

def item(body, defs=''):
    return svg(400, 400, body, defs)

save('items/pill_bottle.svg', item(
    R(130, 70, 140, 50, '#f2efe6', INK, 4, 8) + R(115, 115, 170, 230, '#a5622b', INK, 5, 26)
    + R(135, 170, 130, 120, '#f6f3ea', INK, 3, 6)
    + T(200, 205, '디곡신정', 22, '#22201d') + T(200, 236, '0.25mg', 20, '#22201d', 600)
    + T(200, 268, '30정 · 11/13', 18, '#5b4c3e', 600)))
save('items/receipt.svg', item(
    P('M120 40 L280 40 L280 340 L265 360 L250 340 L235 360 L220 340 L205 360 L190 340 L175 360 L160 340 L145 360 L130 340 L120 360 Z', '#fbf8f1')
    + T(200, 90, '1709 카페', 22, '#22201d') + L(140, 110, 260, 110, '#8b847a', 2)
    + T(140, 150, '00:21', 22, '#22201d', 700, 'start') + T(140, 190, '아메리카노 ×2', 20, '#22201d', 600, 'start')
    + T(260, 230, '5,000', 22, '#22201d', 700, 'end') + L(140, 250, 260, 250, '#8b847a', 2)
    + T(140, 290, '카드 강*우', 22, '#b8312f', 800, 'start')))
save('items/badge.svg', item(
    P('M150 20 L200 120 L250 20', 'none', '#e07a3f', 10) + R(100, 120, 200, 250, '#f4f3ef', INK, 5, 14)
    + R(100, 120, 200, 50, '#1f3b5c', INK, 5, 14) + T(200, 155, '한빛철도', 22, '#f4f3ef')
    + R(150, 190, 100, 110, '#c9ccd2', INK, 3) + C(200, 228, 22, '#e6c3a0', INK, 3) + P('M162 300 Q200 252 238 300', '#23262c', INK, 3)
    + T(200, 330, '안전본부 부장', 18, '#22201d', 700) + T(200, 356, '강태우', 22, '#22201d', 800)))
save('items/journal.svg', item(
    R(90, 60, 220, 290, '#5b4a37', INK, 6, 10) + R(110, 60, 18, 290, '#3f3326', None)
    + R(150, 120, 130, 60, '#e7dcc4', INK, 3) + T(215, 148, '운전 일지', 20, '#22201d') + T(215, 172, '2009', 18, '#22201d', 600)
    + T(215, 312, '백성호', 22, '#e7dcc4', 700)))
save('items/journal_page.svg', item(
    R(50, 50, 300, 300, '#efe6d0', INK, 5, 6)
    + ''.join(L(70, 90 + i * 30, 330, 90 + i * 30, '#c9bda2', 2) for i in range(9))
    + T(80, 85, '11. 14.', 20, '#22201d', 800, 'start')
    + T(80, 140, '00:50 3번 신호 녹색', 17, '#2a3a5a', 600, 'start')
    + T(80, 170, '00:52 진입 직후 적색', 17, '#b8312f', 700, 'start')
    + T(80, 200, '비상제동', 17, '#2a3a5a', 600, 'start')
    + T(80, 250, '4-12 여아 무사', 17, '#2a3a5a', 600, 'start')
    + R(190, 270, 150, 70, '#f8f6ef', INK, 3) + T(265, 296, '점검: 이상 없음', 14, '#22201d', 600) + T(265, 324, '강태우', 18, '#22201d', 800)))
save('items/video_frame.svg', item(
    R(110, 30, 180, 340, '#1b1c1f', INK, 6, 28) + R(124, 60, 152, 280, '#06090c', None)
    + R(150, 110, 50, 60, '#f0f3e6', None, 0, 0, 'opacity="0.18"')
    + P('M200 190 L250 190 L245 240 L205 240 Z', '#f4efe4', None, 0, 'opacity="0.5"')
    + P('M230 150 q30 -10 40 10 l-10 20 q-20 -6 -30 -30 Z', '#f6f6f6', None, 0, 'opacity="0.55"')
    + ''.join(C(235 + i * 6, 180 + i * 5, 2, '#ffffff', None, 0, 'opacity="0.8"') for i in range(4))
    + C(140, 76, 6, '#d8352f', None) + T(185, 82, '00:31', 16, '#f2f2f2', 700)))
save('items/cup_lid.svg', item(
    P('M120 120 L280 120 L255 360 L145 360 Z', '#f4efe4') + R(108, 96, 184, 30, '#3a3a3a', INK, 4, 10)
    + R(130, 210, 140, 60, '#a8714a', INK, 3) + T(200, 248, '1709', 20, '#f4efe4')))
save('items/business_card.svg', item(
    R(50, 120, 300, 170, '#f7f5ef', INK, 5, 6) + T(80, 175, '손해사정사', 20, '#5b544b', 600, 'start')
    + T(80, 220, '강태우', 34, '#22201d', 800, 'start') + T(80, 260, '010-●●●●-●●●●', 18, '#5b544b', 600, 'start')))
save('items/candy.svg', item(
    P('M70 200 L130 160 L130 240 Z M330 200 L270 160 L270 240 Z', '#e9f2ec') + E(200, 200, 80, 60, '#ffffff', INK, 5)
    + P('M150 180 Q200 160 250 180 M150 220 Q200 240 250 220', 'none', '#56b38a', 6)))
save('items/notebook.svg', item(
    P('M70 50 L330 50 L330 350 L70 350 L80 330 L70 310 L80 290 L70 270 Z', '#f5f1e4')
    + ''.join(L(100, 100 + i * 30, 310, 100 + i * 30, '#b9c7d6', 2) for i in range(9))
    + T(105, 95, '00:47 연결부', 20, '#2a3a5a', 700, 'start') + T(105, 155, '커피 · 봉투', 20, '#2a3a5a', 600, 'start')
    + T(105, 215, '00:52 고리굴', 20, '#b8312f', 700, 'start') + T(105, 305, '형광등 7 → 6', 20, '#2a3a5a', 600, 'start')))
save('items/resignation.svg', item(
    R(60, 110, 280, 180, '#f3efe4', INK, 5, 4) + P('M60 110 L200 210 L340 110', 'none', INK, 4)
    + T(200, 270, '사직서', 30, '#22201d', 800)))
print('ok')
