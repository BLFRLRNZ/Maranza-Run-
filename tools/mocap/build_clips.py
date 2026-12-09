# Costruisce src/mocap-data.js: le clip di motion capture già adattate alla rig, a 30 fotogrammi al secondo.
# Uso: CMU_BVH=percorso/cmu-mocap/data python3 tools/mocap/build_clips.py src/mocap-data.js
import sys, base64, json, math
import numpy as np
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from retarget import retarget, parse_bvh, fk, C, nrm

FPS = 30
SCALE = 4000.0
# cartella con i BVH della CMU (per esempio un clone di github.com/meshula/cmu-mocap)
CMU = os.environ.get('CMU_BVH', 'cmu-mocap/data')
SRC = lambda f: f'{CMU}/{int(f.split("_")[0]):03d}/{f}.bvh'

def pose_dist(a, b):
    w = np.ones(a.shape[-1]); w[25:] = 0          # altezza bacino e spostamenti non contano
    return np.sqrt(np.sum(w * (a - b) ** 2, -1))

def best_cycle(c, period):
    """cerca l'inizio e la fine (≈ un periodo) dove posa e velocità combaciano meglio"""
    n = len(c); best = None
    v = np.gradient(c, axis=0)
    for s in range(2, n - period - 3):
        for e in range(s + period - 3, min(n - 1, s + period + 4)):
            d = pose_dist(c[s], c[e]) + 3 * pose_dist(v[s], v[e])
            if best is None or d < best[0]: best = (d, s, e)
    _, s, e = best
    cyc = c[s:e].copy()
    # chiude la cucitura: distribuisce la differenza tra fine e inizio lungo il ciclo
    diff = c[e] - c[s]
    k = np.arange(len(cyc))[:, None] / len(cyc)
    cyc -= k * diff
    return cyc, s, e

def seam_loop(c, fade):
    """loop di una clip lunga: gli ultimi fotogrammi sfumano nei primi"""
    n = len(c); f = fade
    out = c[:n - f].copy()
    for i in range(f):
        w = (i + 1) / (f + 1); w = w * w * (3 - 2 * w)
        out[i] = c[n - f + i] * (1 - w) + c[i] * w
    return out

def period_of(c):
    x = c[:, 17] - c[:, 17].mean(); n = len(x); best = None
    for lag in range(8, min(n - 3, 45)):
        a, b = x[:-lag], x[lag:]; r = np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)
        if best is None or r > best[1]: best = (lag, r)
    return best[0]

def foot_info(f, start, end, heading='travel'):
    """passo (metri per ciclo, nella nostra scala) e momento in cui il tallone destro appoggia"""
    j, d, ft = parse_bvh(SRC(f)); G, P = fk(j, d)
    idx = {x['name']: i for i, x in enumerate(j)}
    a, b = int(start / ft), int(end / ft); step = int(round(1 / (ft * FPS)))
    fr = np.arange(a, b, step)
    k = 0.92 / P[0, 0, 1]
    hp = P[0][fr]; rf = P[idx['RightFoot']][fr]
    fwd = nrm(hp[-1] - hp[0]); fwd[1] = 0; fwd = nrm(fwd)
    rel = np.sum((rf - hp) * fwd, -1)
    speed = np.linalg.norm((hp[-1] - hp[0])[[0, 2]]) * k / ((len(fr) - 1) / FPS)
    return rel, speed

def jump_fix(c, f, start, end):
    """nel salto l'altezza la dà il gioco: il bacino resta a 0.92 in volo e si abbassa solo coi piedi a terra"""
    j, d, ft = parse_bvh(SRC(f)); G, P = fk(j, d)
    idx = {x['name']: i for i, x in enumerate(j)}
    a, b = max(1, int(start / ft)), int(end / ft); step = int(round(1 / (ft * FPS)))
    fr = np.arange(a, b, step)[:len(c)]
    k = 0.92 / P[0, 0, 1]
    foot = np.minimum(P[idx['LeftToeBase']][fr, 1], P[idx['RightToeBase']][fr, 1])
    floor = np.percentile(np.minimum(P[idx['LeftToeBase']][:, 1], P[idx['RightToeBase']][:, 1]), 5)
    lock = c[:, 25].copy()
    w = np.clip((foot - floor - 0.3) / 1.2, 0, 1)            # 0 a terra, 1 in volo
    c[:, 25] = lock * (1 - w) + 0.92 * w
    c[:, 26:] = 0
    air = (foot - floor) > 0.9
    t0 = int(np.argmax(air)); t1 = t0 + int(np.argmax(~air[t0:]))
    return c, t0, t1


HIPX, TH, SH, HK = 0.095, 0.36, 0.43, 0.79 / 0.92      # geometria vera della gamba (il bacino sta a 0,79)
def rx(a): c, s_ = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s_], [0, s_, c]])
def ry(a): c, s_ = math.cos(a), math.sin(a); return np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])
def rz(a): c, s_ = math.cos(a), math.sin(a); return np.array([[c, -s_, 0], [s_, c, 0], [0, 0, 1]])
def exyz(e): return rx(e[0]) @ ry(e[1]) @ rz(e[2])

def clearance(f, start, end, n):
    """quanto il piede più basso sta sopra il pavimento in ogni fotogramma (metri, nostra scala)"""
    j, d, ft = parse_bvh(SRC(f)); G, P = fk(j, d)
    idx = {x['name']: i for i, x in enumerate(j)}
    a, b = max(1, int(start / ft)), int(end / ft); step = int(round(1 / (ft * FPS)))
    fr = np.arange(a, b, step)[:n]
    low = np.min(np.stack([P[idx[k]][:, 1] for k in ('LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot')]), 0)
    floor = np.percentile(low[1:], 3)
    return np.maximum(low[fr] - floor, 0) * (0.79 / P[0, 0, 1])

def ground_lock(c, clear):
    """altezza del bacino tale che il piede più basso della NOSTRA gamba stia all'altezza giusta"""
    y = np.zeros(len(c))
    for i, fr in enumerate(c):
        Rh = exyz(fr[22:25]); lows = []
        for hi, ki, sx in ((14, 20, -HIPX), (17, 21, HIPX)):
            foot = Rh @ (np.array([sx, 0, 0]) + exyz(fr[hi:hi + 3]) @ (np.array([0, -TH, 0]) + rx(fr[ki]) @ np.array([0, -SH, 0])))
            lows.append(foot[1])
        y[i] = (clear[i] - min(lows)) / HK
    return y

SPEC = {
    'run':     dict(src='16_45', start=0.05, end=1.13, heading='travel', kind='cycle'),
    'run2':    dict(src='09_01', start=0.05, end=1.24, heading='travel', kind='cycle'),
    'walk':    dict(src='08_01', start=0.05, end=2.30, heading='travel', kind='cycle'),
    'jump':    dict(src='127_26', start=0.45, end=1.45, heading='travel', kind='jump'),
    'idle':    dict(src='137_28', start=25.3, end=31.0, heading='const', kind='seam'),
    'brag':    dict(src='18_08', start=9.4, end=13.9, heading='const', kind='seam'),
    'upset':   dict(src='79_74', start=1.5, end=4.9, heading='const', kind='once'),
    'quarrel': dict(src='18_10', start=1.2, end=3.9, heading='const', kind='once'),
    'argue':   dict(src='80_48', start=3.3, end=7.7, heading='const', kind='seam'),
    'shrug':   dict(src='141_21', start=0.3, end=1.9, heading='const', kind='once'),
    'scared':  dict(src='79_73', start=0.3, end=1.9, heading='const', kind='once'),
}

def build():
    out = {}
    for name, s in SPEC.items():
        c, _ = retarget(SRC(s['src']), start=s['start'], end=s['end'], heading=s['heading'], fps=FPS)
        meta = {'loop': 0}
        cl = clearance(s['src'], s['start'], s['end'], len(c))
        c[:, 25] = ground_lock(c, cl)
        c[:, 26:] *= 0.79 / 0.92
        if s['kind'] == 'cycle':
            p = period_of(c)
            cyc, a, e = best_cycle(c, p)
            rel, speed = foot_info(s['src'], s['start'], s['end'])
            seg = rel[a:e]
            meta.update(loop=1, contact=round(float(np.argmax(seg)) / len(cyc), 3), stride=round(speed * len(cyc) / FPS, 3))
            c = cyc
        elif s['kind'] == 'seam':
            c = seam_loop(c, int(0.6 * FPS)); meta['loop'] = 1
        elif s['kind'] == 'jump':
            c, t0, t1 = jump_fix(c, s['src'], s['start'], s['end'])
            meta.update(off=round(t0 / FPS, 3), land=round(t1 / FPS, 3))
        if s['kind'] in ('cycle', 'jump'): c[:, 26:] = 0
        else:
            # lo spostamento del bacino parte da zero e resta piccolo
            c[:, 26:] -= c[0, 26:]
        q = np.clip(np.round(c * SCALE), -32767, 32767).astype('<i2')
        meta.update(f=len(c), d=base64.b64encode(q.tobytes()).decode())
        out[name] = meta
        print(name, s['src'], len(c), 'fotogrammi', {k: v for k, v in meta.items() if k != 'd'})
    return out

if __name__ == '__main__':
    clips = build()
    js = ('// Movimenti registrati da persone vere: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu),\n'
          '// creato con il finanziamento NSF EIA-0196217, nella conversione BVH di Bruce Hahne (cgspeed).\n'
          '// Adattati alla rig dei personaggi da tools/mocap (28 valori per fotogramma, 30 al secondo). File generato.\n'
          f'export const MOCAP = {{ fps: {FPS}, n: 28, scale: {1 / SCALE}, clips: {json.dumps(clips, separators=(",", ":"))} }};\n')
    open(sys.argv[1], 'w').write(js)
    print(len(js) // 1024, 'KB')
