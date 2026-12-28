"""Render original stereo game effects with a small bank of damped resonators."""
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
from struct import pack
import wave

RATE = 44100
ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / 'src/assets/audio'
RNG = Random(9412)


class Take:
    def __init__(self, duration):
        self.size = round(duration * RATE)
        self.tracks = [[0.] * self.size for _ in range(2)]

    def hit(self, start, gain, pitch, decay, pan=0., *, attack=.001, noise=0., sweep=0.):
        """Tone and bandpassed impact share an envelope. Pitch falls during contact."""
        offset = round(start * RATE)
        low = high = 0.
        phase = 0.
        for i in range(min(self.size - offset, round(RATE * 12 / decay))):
            t = i / RATE
            phase += tau / RATE * (pitch + sweep * exp(-60 * t))
            low += .42 * (RNG.uniform(-1, 1) - low)
            high += .075 * (low - high)
            source = sin(phase) * (1 - noise) + (low - high) * noise
            value = source * gain * (1 - exp(-t / attack)) * exp(-decay * t)
            self.tracks[0][offset + i] += value * sqrt(1 - pan)
            self.tracks[1][offset + i] += value * sqrt(1 + pan)

    def write(self, name, peak=.5):
        for channel, track in enumerate(self.tracks):
            # Early reflections in a narrow room. Keep the dry attack centered.
            dry = track[:]
            for ms, amount in [(13 + 6 * channel, .14), (37 - 5 * channel, .085), (61, .04)]:
                delay = round(RATE * ms / 1000)
                for i in range(delay, self.size):
                    track[i] += dry[i - delay] * amount
            for i in range(round(.03 * RATE)):
                track[-i-1] *= .5 - .5 * cos(pi * i / (.03 * RATE))
        scale = 32767 * peak / max(abs(v) for track in self.tracks for v in track)
        with wave.open(str(AUDIO / (name + '.wav')), 'wb') as out:
            out.setparams((2, 2, RATE, 0, 'NONE', ''))
            out.writeframes(b''.join(pack('<hh', round(l * scale), round(r * scale))
                                     for l, r in zip(*self.tracks)))


# Brass clasp, then a glass bead with a shorter, brighter secondary resonance.
take = Take(.85)
take.hit(0, .7, 325, 60, noise=.55, sweep=200)
take.hit(.034, .45, 1525, 90, noise=.7)
for at, hz, level, side in [(.046, 835, .34, -.17), (.123, 1254, .25, .19)]:
    take.hit(at, level, hz, 6, side, attack=.004, sweep=17)
    take.hit(at, level * .26, hz * 2.71, 17, -side)
    take.hit(at, level * .19, hz * 1.006, 9, -side, attack=.014)
take.write('pickup', .39)

take = Take(.65)
for at, pan, hz in [(0, -.32, 96), (.305, .29, 87)]:
    take.hit(at, .38, 0, 22, pan, attack=.024, noise=1)
    take.hit(at + .043, .7, hz, 32, pan, noise=.24, sweep=78)
    take.hit(at + .052, .4, hz * 2.3, 43, pan, noise=.52)
    take.hit(at + .105, .28, 135, 42, pan, noise=.5, sweep=50)
    take.hit(at + .13, .2, 0, 20, pan, attack=.018, noise=1)
take.write('move')

take = Take(1.55)
for i in range(6):
    take.hit(.035 * i, .16, 0, 15, i * .2 - .5, attack=.025, noise=1)
take.hit(.18, .23, 154, 34, noise=.69, sweep=-60)
for hz, weight, decay, pan in [(522, .24, 3.4, -.15), (524, .11, 3.8, .25),
                               (1051, .09, 5, .1), (1570, .065, 7, -.3), (2282, .03, 10, .35)]:
    take.hit(.23, weight, hz, decay, pan, attack=.018)
take.write('nextDay', .32)

take = Take(.28)
for at, hz, level in [(0, 710, .6), (.018, 1350, .3), (.089, 425, .85), (.11, 960, .28)]:
    take.hit(at, level, hz, 65, noise=.7, sweep=270)
    take.hit(at, level * .24, hz * .45, 36)
take.write('inspect', .4)

take = Take(.11)
take.hit(0, .72, 352, 83, noise=.38, sweep=136)
take.hit(.017, .33, 1330, 120, noise=.6)
take.write('confirm', .34)

take = Take(.52)
for at, gain, pan in [(0, 1., -.09), (.228, .86, .09)]:
    take.hit(at, gain, 225, 95, pan, noise=.65, sweep=460)
    for hz, weight, decay in [(132, .38, 23), (237, .27, 34), (405, .15, 31), (911, .062, 17)]:
        take.hit(at, gain * weight, hz, decay, pan, sweep=14)
take.write('knock', .56)

# Seamless rain on the carriage roof. Individual droplets excite the metal skin,
# above a quieter band of rain and the low ventilation noise between impacts.
def carriage_rain():
    rate = 24000
    size = rate * 12
    rng = Random(93)
    tracks = []
    for channel in range(2):
        samples = []
        air = roof = rumble = 0.
        for i in range(size):
            air += .5 * (rng.uniform(-1, 1) - air)
            roof += .11 * (air - roof)
            rumble += .018 * (roof - rumble)
            x = i / size
            gust = .82 + .13 * sin(tau * x * 3) + .05 * sin(tau * x * 7 + channel)
            samples.append((.024 * air + .08 * roof + .29 * rumble) * gust
                           + .012 * sin(tau * x * 612) + .009 * sin(tau * x * 1219))
        tracks.append(samples)
    for _ in range(1150):
        start = rng.randrange(size)
        pitch = rng.uniform(370, 3000)
        gain = .009 + .085 * rng.random() ** 5
        pan = rng.uniform(-.8, .8)
        for i in range(1200):
            t = i / rate
            v = gain * (1 - exp(-4600 * t)) * exp(-180 * t) * sin(tau * t * pitch)
            tracks[0][(start + i) % size] += v * (1 - pan)
            tracks[1][(start + i) % size] += v * (1 + pan)
    with wave.open(str(ROOT / 'public/game-list/signal/rain.wav'), 'wb') as out:
        out.setparams((2, 2, rate, 0, 'NONE', ''))
        out.writeframes(b''.join(pack('<hh', round(l * 32767), round(r * 32767))
                                 for l, r in zip(*tracks)))


carriage_rain()
