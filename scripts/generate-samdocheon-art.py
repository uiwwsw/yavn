"""Draw the 삼도천 3번 창구 art set: a government office on the far bank, one stamp-red accent.

Usage: python3 scripts/generate-samdocheon-art.py public/game-list/samdocheon/assets
"""
import importlib.util, os, sys

# The drawing helpers (outline, faces, hair, torsos) are the ones 수선 was drawn with.
_spec = importlib.util.spec_from_file_location('suseon_art', os.path.join(os.path.dirname(__file__), 'generate-suseon-art.py'))
kit = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(kit)
svg, save, P, R, C, E, L, T = kit.svg, kit.save, kit.P, kit.R, kit.C, kit.E, kit.L, kit.T
INK, PAPER = kit.INK, kit.PAPER

RED = '#c8402f'
WALL, WALL2, FLOOR = '#b9c4bb', '#a3b0a7', '#8f8a7c'
WOOD, WOOD2 = '#7a5a41', '#5f4532'

# ---------------------------------------------------------------- people

# key: (skin, hair fn, hair color, top color, shade, wrinkles)
CAST = {
    'yuk': ('#dcb693', kit.hair_thin, '#3a3530', '#4d5a55', '#3c4843', 2),
    'bong': ('#d9ac84', kit.hair_short, '#cfcac0', '#c2562f', '#9c4222', 3),
    'cha': ('#efd2b4', kit.hair_bob, '#2a2421', '#3b4257', '#2c3244', 0),
    'han': ('#f1d6bb', kit.hair_short, '#2b2622', '#7d8a94', '#64717b', 0),
    'ok': ('#e3c19f', kit.hair_perm, '#dedad2', '#8a6f8f', '#6f5874', 3),
    'ma': ('#e0b892', kit.hair_short, '#2f2925', '#2f3338', '#22262a', 1),
}
MOODS = {
    'yuk': {'': 'cold', '-sigh': 'worried', '-grin': 'soft'},
    'bong': {'': 'base', '-laugh': 'soft'},
    'cha': {'': 'resolve', '-caught': 'shock'},
    'han': {'': 'base', '-caught': 'scared'},
    'ok': {'': 'soft', '-firm': 'resolve'},
    'ma': {'': 'cold', '-fume': 'resolve'},
}

def person(key, mood):
    cx, cy = 400, 360
    skin, hair, hair_color, top, shade, wrinkles = CAST[key]
    out = []
    behind = key in ('cha', 'ok')
    if behind:
        out.append(hair(cx, cy, hair_color))
    out.append(kit.torso(cx, 590, top, shade=shade))
    out.append(kit.neck(cx, 600, skin))
    if key == 'yuk':       # sleeve guards and a name plate: three hundred years at window 2
        out.append(P(f'M{cx-70} 602 L{cx} 700 L{cx+70} 602 L{cx+40} 596 L{cx} 640 L{cx-40} 596 Z', '#e9e6dc'))
        out.append(R(cx + 96, 760, 120, 54, PAPER, INK, 3, 4) + T(cx + 156, 797, '육 주임', 28, INK, 700))
        out.append(P(f'M{cx-16} 650 L{cx+16} 650 L{cx+22} 840 L{cx} 876 L{cx-22} 840 Z', RED))
    if key == 'bong':      # hiking jacket, zip to the chin
        out.append(L(cx, 612, cx, 1000, INK, 5) + R(cx - 10, 640, 20, 34, '#e9e6dc', INK, 3, 4))
        out.append(P(f'M{cx-150} 600 Q{cx} 660 {cx+150} 600', 'none', shade, 10))
    if key == 'cha':       # suit, lanyard, a watch she keeps checking
        out.append(P(f'M{cx-70} 602 L{cx} 720 L{cx+70} 602 L{cx+44} 596 L{cx} 664 L{cx-44} 596 Z', '#f4f1ea'))
        out.append(P(f'M{cx-150} 610 L{cx-30} 1000 M{cx+150} 610 L{cx+30} 1000', 'none', shade, 6))
    if key == 'han':       # hoodie strings
        out.append(P(f'M{cx-120} 600 Q{cx} 690 {cx+120} 600', 'none', shade, 12))
        out.append(L(cx - 36, 660, cx - 44, 800, PAPER, 6) + L(cx + 36, 660, cx + 44, 800, PAPER, 6))
    if key == 'ok':        # quilted vest over a floral blouse
        out.append(P(f'M{cx-60} 600 L{cx} 700 L{cx+60} 600', 'none', INK, 4))
        for i in range(5):
            out.append(C(cx - 170 + i * 85, 800 + (i % 2) * 60, 10, '#e7c4d8', None))
        out.append(L(cx, 700, cx, 1000, shade, 6))
    if key == 'ma':        # pinstripes, a gold tie pin
        out.append(P(f'M{cx-70} 602 L{cx} 700 L{cx+70} 602 L{cx+40} 596 L{cx} 640 L{cx-40} 596 Z', '#f4f1ea'))
        out.append(P(f'M{cx-18} 650 L{cx+18} 650 L{cx+26} 860 L{cx} 900 L{cx-26} 860 Z', '#7a2f2a'))
        out.append(R(cx - 22, 740, 44, 10, '#d9b24a', INK, 2, 3))
        for dx in (-230, -180, 180, 230):
            out.append(L(cx + dx, 700, cx + dx + (10 if dx < 0 else -10), 1000, '#4a4f55', 3))
    out.append(kit.face(cx, cy, skin, mood, brow=hair_color if key != 'ok' else '#9a958c', wrinkles=wrinkles,
                        spots=key in ('bong', 'ok'), blush=key in ('ok',) or mood == 'soft', smile=key == 'bong'))
    if not behind:
        out.append(hair(cx, cy, hair_color))
    else:
        out.append(P(f'M{cx-150} {cy-60} Q{cx-60} {cy-150} {cx+40} {cy-120} Q{cx+120} {cy-110} {cx+150} {cy-60} '
                     f'Q{cx+130} {cy-190} {cx} {cy-196} Q{cx-130} {cy-190} {cx-150} {cy-60} Z', hair_color))
    if key in ('yuk', 'ma'):
        out.append(kit.glasses(cx, cy) if key == 'yuk' else '')
    if key == 'bong':      # hiking cap
        out.append(P(f'M{cx-170} {cy-110} Q{cx} {cy-270} {cx+170} {cy-110} Z', '#3f6f58') + P(f'M{cx-60} {cy-112} L{cx+230} {cy-96} L{cx+170} {cy-128} Z', '#30574a'))
    if mood in ('shock', 'scared'):
        out.append(P(f'M{cx+176} {cy-120} q14 26 0 44 q-14 -18 0 -44 Z', '#8fc3dc', INK, 3))
    return svg(800, 1000, ''.join(out))

def dog(happy):
    cx, cy = 400, 430
    fur, dark = '#b8804e', '#8c5c33'
    out = [P(f'M{cx-250} 1000 Q{cx-260} 760 {cx-120} 700 L{cx+120} 700 Q{cx+260} 760 {cx+250} 1000 Z', fur)]
    out.append(P(f'M{cx-120} 706 Q{cx} 760 {cx+120} 706 L{cx+112} 750 Q{cx} 806 {cx-112} 750 Z', RED))
    out.append(C(cx, 792, 22, '#d9b24a') + T(cx, 800, '초', 22, INK, 800))
    for side in (-1, 1):   # ears that have given up standing
        out.append(P(f'M{cx+side*150} {cy-150} Q{cx+side*290} {cy-120} {cx+side*250} {cy+110} Q{cx+side*190} {cy+60} {cx+side*150} {cy-40} Z', dark))
    out.append(E(cx, cy, 190, 200, fur))
    out.append(E(cx, cy + 90, 110, 86, '#e8d2b4'))
    out.append(P(f'M{cx-34} {cy+40} Q{cx} {cy+20} {cx+34} {cy+40} Q{cx} {cy+84} {cx-34} {cy+40} Z', INK))
    out.append(P(f'M{cx} {cy+78} L{cx} {cy+112} M{cx-44} {cy+112} Q{cx} {cy+140} {cx+44} {cy+112}', 'none', INK, 5))
    if happy:
        out.append(P(f'M{cx-22} {cy+124} Q{cx} {cy+196} {cx+22} {cy+124} Z', '#e58fa0'))
    for side in (-1, 1):
        x = cx + side * 78
        out.append(C(x, cy - 40, 15, INK, None) + C(x + 5, cy - 45, 5, '#fffaf2', None))
        out.append(L(x - 26, cy - 82 - (0 if happy else 6 * side), x + 26, cy - 82 + (0 if happy else 6 * side), dark, 7))
    return svg(800, 1000, ''.join(out))

# ---------------------------------------------------------------- paperwork (400x440)

def ledger_card(no, rows, *, paw=False, mine=False):
    out = [R(30, 20, 340, 400, PAPER, INK, 4, 6)]
    out.append(R(30, 20, 340, 64, '#3c4843', INK, 4, 6) + R(30, 60, 340, 24, '#3c4843', None))
    out.append(T(52, 64, '입국 명부', 30, PAPER, 800, 'start') + T(350, 62, f'제 {no}호', 20, '#c9d2cb', 500, 'end'))
    y = 138
    for label, value in rows:
        out.append(T(52, y, label, 22, '#6b665d', 500, 'start'))
        out.append(T(52, y + 44, value, 36 if len(value) < 9 else 30, RED if mine else INK, 800, 'start'))
        out.append(L(52, y + 62, 348, y + 62, '#b9b1a1', 2))
        y += 104
    if paw:      # an ink paw where a thumbprint should be
        out.append(E(300, 350, 24, 20, RED, None) + ''.join(C(300 + dx, 318 + dy, 9, RED, None) for dx, dy in ((-26, 8), (-9, -4), (9, -4), (26, 8))))
    else:
        out.append(C(300, 350, 34, 'none', RED, 4) + T(300, 358, '접수', 22, RED, 800))
    return svg(400, 440, ''.join(out))

def rulebook(lines):
    out = [R(40, 30, 320, 380, '#2f3a36', INK, 4, 8), R(56, 46, 288, 348, PAPER, INK, 3, 4)]
    out.append(T(200, 100, '심사 규정', 34, INK, 800))
    out.append(L(80, 122, 320, 122, RED, 4))
    for i, (text, size) in enumerate(lines):
        out.append(T(78, 166 + i * 40, text, size, INK, 600, 'start'))
    return svg(400, 440, ''.join(out))

def stamp_mark(text, color):
    return svg(400, 400, f'<g transform="rotate(-12 200 200)">' + R(60, 120, 280, 160, 'none', color, 12, 14)
               + T(200, 232, text, 96, color, 800) + '</g>')

def ticket(number, name):
    out = [P('M70 40 L330 40 L330 380 L310 398 L290 380 L270 398 L250 380 L230 398 L210 380 L190 398 L170 380 L150 398 L130 380 L110 398 L90 380 L70 398 Z', PAPER)]
    out.append(T(200, 100, '삼도천 입국 심사', 24, '#6b665d', 600) + T(200, 220, number, 92, INK, 800))
    out.append(L(100, 256, 300, 256, '#b9b1a1', 2) + T(200, 306, name, 34, RED, 800) + T(200, 350, '대기 순번표', 20, '#6b665d', 500))
    return svg(400, 440, ''.join(out))

# ---------------------------------------------------------------- places (1600x900)

def waiting(x, y, s, color):
    """Someone in the queue: far enough away to be a shape."""
    return (E(x, y - 150 * s, 30 * s, 34 * s, color, INK, 3)
            + P(f'M{x-48*s} {y} L{x-40*s} {y-96*s} Q{x} {y-128*s} {x+40*s} {y-96*s} L{x+48*s} {y} Z', color, INK, 3))

def hall_back(board, *, dim=0.0, queue=True):
    out = [R(0, 0, 1600, 900, WALL, None)]
    out.append(R(0, 0, 1600, 70, WALL2, None) + L(0, 70, 1600, 70, INK, 3))
    for x in (160, 560, 960, 1360):      # strip lights
        out.append(R(x, 22, 220, 22, '#f4f6e8', INK, 3, 6))
    # the river side: a long window, far bank, a ferry that only comes one way
    out.append(R(80, 130, 760, 300, '#c9d6d2', INK, 4))
    out.append(P('M80 330 Q300 290 520 322 Q700 344 840 316 L840 430 L80 430 Z', '#9db3b0', None))
    out.append(P('M80 366 Q360 350 840 372 L840 430 L80 430 Z', '#7f9a98', None))
    out.append(P('M520 352 L640 352 L624 374 L536 374 Z', '#4d5a55', INK, 3) + L(580, 352, 580, 318, INK, 3) + P('M580 318 L612 334 L580 344 Z', RED, INK, 2))
    for x in (270, 460, 650):
        out.append(L(x, 130, x, 430, INK, 4))
    out.append(R(80, 130, 760, 300, 'none', INK, 4))
    # the board everyone watches
    out.append(R(980, 130, 520, 200, '#22262a', INK, 4, 8))
    out.append(T(1010, 178, '대기 인원', 30, '#9aa39c', 600, 'start') + T(1470, 300, board, 110, '#f2b84b', 800, 'end'))
    out.append(R(980, 360, 520, 70, '#3c4843', INK, 4, 6) + T(1240, 408, '삼도천 입국 심사', 36, PAPER, 800))
    out.append(R(0, 470, 1600, 430, FLOOR, None) + L(0, 470, 1600, 470, INK, 4))
    for x in range(0, 1601, 200):
        out.append(L(x, 470, x - 160, 900, '#7f7a6d', 2))
    if queue:
        for i, (x, col) in enumerate(((240, '#8a8f96'), (420, '#9a8f86'), (600, '#7f8a8f'), (1180, '#8f8a96'), (1360, '#86918a'), (1500, '#96908a'))):
            out.append(waiting(x, 640 + (i % 2) * 14, 1.0, col))
        for x in (140, 520, 1260):       # rope posts
            out.append(R(x - 6, 560, 12, 130, '#5c5a57', INK, 3) + C(x, 556, 12, '#d9b24a'))
        out.append(P('M140 580 Q330 640 520 580', 'none', RED, 6) + P('M1260 580 Q1420 640 1600 588', 'none', RED, 6))
    if dim:
        out.append(R(0, 0, 1600, 900, '#12161a', None, 0, 0, f'opacity="{dim}"'))
    return out

def counter(board='4,912', *, dim=0.0, queue=True):
    out = hall_back(board, dim=dim, queue=queue)
    # the glass between the two sides, seen from the clerk's chair
    out.append(R(0, 0, 60, 900, WOOD2) + R(1540, 0, 60, 900, WOOD2))
    out.append(R(60, 86, 1480, 620, '#dfe9e6', None, 0, 0, 'opacity="0.16"') + R(60, 86, 1480, 620, 'none', INK, 5))
    out.append(P('M130 150 L330 110 M130 210 L260 184', 'none', '#f4f6e8', 6, 'opacity="0.5"'))
    out.append(C(800, 590, 46, '#dfe9e6', INK, 4, 'opacity="0.55"') + ''.join(C(800 + dx, 590 + dy, 6, INK, None) for dx, dy in ((0, 0), (-18, 0), (18, 0), (0, -18), (0, 18))))
    out.append(R(60, 40, 1480, 46, WOOD) + R(690, 28, 220, 64, '#3c4843', INK, 4, 6) + T(800, 74, '3번 창구', 36, PAPER, 800))
    # the desk
    out.append(R(0, 706, 1600, 194, WOOD) + R(0, 706, 1600, 18, WOOD2, None) + L(0, 706, 1600, 706, INK, 5))
    out.append(R(620, 690, 360, 22, '#22262a', INK, 4, 6))                                     # the slot papers come through
    out.append(R(120, 760, 210, 110, '#22262a', INK, 4, 8) + R(138, 776, 174, 78, RED, INK, 3, 4))   # ink pad
    out.append(R(372, 742, 62, 60, WOOD2, INK, 4, 8) + R(360, 800, 86, 60, '#2f6f58', INK, 4, 6) + T(403, 842, '통과', 26, PAPER, 800))
    out.append(R(482, 742, 62, 60, WOOD2, INK, 4, 8) + R(470, 800, 86, 60, RED, INK, 4, 6) + T(513, 842, '반려', 26, PAPER, 800))
    out.append(P('M1150 868 L1180 742 L1390 742 L1420 868 Z', PAPER) + R(1180, 742, 210, 34, RED, INK, 4)
               + T(1285, 768, '10월', 24, PAPER, 800) + T(1285, 842, '4', 62, INK, 800))       # desk calendar
    out.append(E(1040, 840, 46, 16, '#5c5a57', INK, 3) + P('M1000 836 Q1040 760 1080 836 Z', '#d9b24a') + C(1040, 772, 9, '#d9b24a'))
    return out

def bg_counter(**kw):
    return svg(1600, 900, ''.join(counter(**kw)))

def bg_hall(board='4,912', dim=0.0):
    out = hall_back(board, dim=dim)
    for i in range(5):      # the row of windows, from the public side
        x = 70 + i * 300
        out.append(R(x, 700, 260, 200, WOOD) + R(x, 690, 260, 20, WOOD2) + R(x + 80, 716, 100, 44, '#3c4843', INK, 3, 6)
                   + T(x + 130, 748, f'{i + 1}번', 26, PAPER, 800))
    return svg(1600, 900, ''.join(out))

def lead_from_behind(cx, top):
    """Whoever sits at window 3: the story never says more than a trainee badge."""
    out = [P(f'M{cx-250} 900 Q{cx-250} {top+250} {cx-110} {top+210} L{cx+110} {top+210} Q{cx+250} {top+250} {cx+250} 900 Z', '#4d5a55')]
    out.append(R(cx - 34, top + 150, 68, 76, '#e3c19f', INK, 3))
    out.append(E(cx, top + 84, 96, 104, '#231f24'))
    out.append(P(f'M{cx-110} {top+214} Q{cx} {top+250} {cx+110} {top+214}', 'none', '#3c4843', 10))
    out.append(R(cx + 96, top + 300, 110, 50, PAPER, INK, 3, 4) + T(cx + 151, top + 334, '수습', 26, RED, 800))
    return ''.join(out)

def bg_title():
    out = counter('4,912')
    for i, (x, col) in enumerate(((330, '#77808a'), (520, '#8a7f76'), (700, '#6f7a7f'), (880, '#807b86'))):   # the head of the queue, close
        out.insert(-12, waiting(x, 700 + (i % 2) * 10, 1.5, col))
    out.append(R(0, 0, 1600, 900, '#12161a', None, 0, 0, 'opacity="0.34"'))
    out.append(lead_from_behind(1040, 500))
    return svg(1600, 900, ''.join(out))

# ---------------------------------------------------------------- write

def main():
    for key, moods in MOODS.items():
        for suffix, mood in moods.items():
            save(f'char/{key}{suffix}.svg', person(key, mood))
    save('char/choco.svg', dog(False))
    save('char/choco-happy.svg', dog(True))
    save('char/me.svg', svg(800, 1000, R(250, 400, 300, 140, PAPER, INK, 4, 8) + T(400, 494, '수습', 76, RED, 800)))
    today = ('접수일', '10월 4일')
    save('items/ledger_bong.svg', ledger_card('3-0401', [('이름', '봉달수'), ('사망일', '10월 2일'), today]))
    save('items/ledger_cha.svg', ledger_card('3-0402', [('이름', '차미경'), ('사망일', ''), today]))
    save('items/ledger_han.svg', ledger_card('3-0403', [('이름', '한도윤'), ('사망일', '10월 3일'), today]))
    save('items/ledger_ok.svg', ledger_card('3-0404', [('이름', '오복녀'), ('사망일', '10월 1일'), today]))
    save('items/ledger_ma.svg', ledger_card('3-0405', [('이름', '마진국'), ('사망일', '10월 3일'), today]))
    save('items/ledger_choco.svg', ledger_card('3-0406', [('이름', '초코'), ('사망일', '10월 4일'), today], paw=True))
    save('items/rules.svg', rulebook([('이름과 사망일 대조',24), ('사람은 본인 진술',22), ('동물은 이름표와',22), ('사망확인서 확인',22), ('모두 일치하면 통과',22), ('빈칸·미확인은 반려',22)]))
    save('items/stamp_pass.svg', stamp_mark('통과', '#2f6f58'))
    save('items/stamp_deny.svg', stamp_mark('반려', RED))
    save('items/ticket.svg', ticket('4,913', '?'))
    save('bg/title.svg', bg_title())
    save('bg/counter.svg', bg_counter())
    save('bg/hall.svg', bg_hall())
    save('bg/counter_night.svg', bg_counter(board='4,906', dim=0.42, queue=False))

if __name__ == '__main__':
    main()
