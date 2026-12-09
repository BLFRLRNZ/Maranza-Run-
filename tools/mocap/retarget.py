# Retargeting dei BVH della CMU (conversione cgspeed) sulla rig dei personaggi di Maranza Run.
# Per ogni fotogramma ricava: rotazioni (Euler XYZ) di bacino, busto, testa, spalle, anche;
# piega di gomiti e ginocchia; altezza del bacino; spostamento orizzontale del bacino.
import numpy as np, sys, json, math

def parse_bvh(path):
    text = open(path).read()
    hier, motion = text.split('MOTION')
    tk = hier.split()
    joints, stack, cur, i = [], [], -1, 0
    while i < len(tk):
        t = tk[i]
        if t in ('ROOT', 'JOINT'):
            joints.append({'name': tk[i + 1], 'parent': stack[-1] if stack else -1, 'offset': np.zeros(3), 'channels': [], 'end': None})
            cur = len(joints) - 1; i += 2
        elif t == 'End':
            joints[stack[-1]]['end'] = np.array(list(map(float, tk[i + 4:i + 7]))); i += 8
        elif t == '{': stack.append(cur); i += 1
        elif t == '}': stack.pop(); i += 1
        elif t == 'OFFSET': joints[cur]['offset'] = np.array(list(map(float, tk[i + 1:i + 4]))); i += 4
        elif t == 'CHANNELS':
            n = int(tk[i + 1]); joints[cur]['channels'] = tk[i + 2:i + 2 + n]; i += 2 + n
        else: i += 1
    lines = motion.strip().split('\n')
    ft = float(lines[1].split(':')[1])
    data = np.array([list(map(float, l.split())) for l in lines[2:] if l.strip()])
    return joints, data, ft

def rot(axis, a):
    c, s = np.cos(a), np.sin(a); z, o = np.zeros_like(a), np.ones_like(a)
    if axis == 'X': m = [[o, z, z], [z, c, -s], [z, s, c]]
    elif axis == 'Y': m = [[c, z, s], [z, o, z], [-s, z, c]]
    else: m = [[c, -s, z], [s, c, z], [z, z, o]]
    return np.moveaxis(np.array(m), [0, 1], [-2, -1])

def fk(joints, data):
    F = data.shape[0]; n = len(joints)
    G = np.zeros((n, F, 3, 3)); P = np.zeros((n, F, 3)); col = 0
    for j, jt in enumerate(joints):
        R = np.broadcast_to(np.eye(3), (F, 3, 3)).copy(); pos = np.zeros((F, 3))
        for ch in jt['channels']:
            v = data[:, col]; col += 1
            if ch.endswith('position'): pos[:, 'XYZ'.index(ch[0])] = v
            else: R = R @ rot(ch[0], np.radians(v))
        p = jt['parent']
        if p < 0: G[j] = R; P[j] = pos + jt['offset']
        else:
            G[j] = G[p] @ R
            P[j] = P[p] + np.einsum('fij,j->fi', G[p], jt['offset'])
    return G, P

C = np.diag([-1.0, 1.0, -1.0])   # dalla CMU (guarda +Z) a noi (guarda -Z)

def euler_xyz(M):
    # come THREE.Euler.setFromRotationMatrix(m, 'XYZ')
    m13 = np.clip(M[..., 0, 2], -1, 1)
    y = np.arcsin(m13)
    x = np.where(np.abs(m13) < 0.9999999, np.arctan2(-M[..., 1, 2], M[..., 2, 2]), np.arctan2(M[..., 2, 1], M[..., 1, 1]))
    z = np.where(np.abs(m13) < 0.9999999, np.arctan2(-M[..., 0, 1], M[..., 0, 0]), 0.0)
    return np.stack([x, y, z], -1)

def continuous(E):
    # sceglie, fotogramma per fotogramma, la terna di Euler più vicina alla precedente (niente salti di 2π)
    out = E.copy()
    for f in range(1, len(E)):
        prev = out[f - 1]
        a = E[f]; b = np.array([a[0] + np.pi, np.pi - a[1], a[2] + np.pi])
        best = None
        for cand in (a, b):
            c = cand + np.round((prev - cand) / (2 * np.pi)) * 2 * np.pi
            d = np.sum((c - prev) ** 2)
            if best is None or d < best[0]: best = (d, c)
        out[f] = best[1]
    # centra intorno a 0 la prima terna (stesso angolo, rappresentazione più vicina allo zero)
    k = np.round(out[0] / (2 * np.pi)) * 2 * np.pi
    return out - k

def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def limb(u, f, side, kind):
    """u: segmento superiore, f: segmento inferiore, già nel sistema del genitore. Ritorna (euler spalla/anca, piega)."""
    th = np.arccos(np.clip(np.sum(u * f, -1), -1, 1))
    perp = f - np.sum(f * u, -1, keepdims=True) * u
    if kind == 'arm':
        zb = -nrm(perp)
        d1 = np.array([0.0, 0.0, 1.0]); d2 = np.array([0.0, -1.0, 0.0])
    else:
        zb = nrm(perp)
        d1 = np.array([0.0, 0.0, 1.0]); d2 = np.array([0.0, 1.0, 0.0])
    def proj(d):
        return d - np.sum(d * u, -1, keepdims=True) * u
    p1 = proj(d1); p2 = proj(d2)
    w1 = np.linalg.norm(p1, axis=-1, keepdims=True)
    zd = nrm(np.where(w1 > 0.35, p1, p2))
    w = sstep(0.12, 0.4, th)[..., None]
    z = nrm(w * zb + (1 - w) * zd)
    z = nrm(z - np.sum(z * u, -1, keepdims=True) * u)
    y = -u; x = np.cross(y, z)
    M = np.stack([x, y, z], -1)          # colonne: assi locali
    e = continuous(euler_xyz(M))
    bend = th if kind == 'arm' else -th
    return e, bend

def smooth(a, win):
    if win <= 1: return a
    k = np.ones(win) / win; pad = win // 2
    ap = np.concatenate([np.repeat(a[:1], pad, 0), a, np.repeat(a[-1:], pad, 0)], 0)
    return np.stack([np.convolve(ap[:, i], k, 'valid')[:len(a)] for i in range(a.shape[1])], 1) if a.ndim == 2 else np.convolve(ap, k, 'valid')[:len(a)]

def retarget(path, start=None, end=None, fps=30, heading='const', heading_win=1.2):
    joints, data, ft = parse_bvh(path)
    idx = {j['name']: i for i, j in enumerate(joints)}
    G, P = fk(joints, data)
    T0 = {k: G[idx[k], 0] for k in ('Hips', 'Spine1', 'Head')}
    hip_h0 = P[idx['Hips'], 0, 1]
    step = max(1, int(round(1 / (ft * fps))))
    a = 1 if start is None else max(1, int(start / ft))
    b = data.shape[0] if end is None else min(data.shape[0], int(end / ft))
    fr = np.arange(a, b, step)
    def D(name):
        g = G[idx[name], fr] @ T0[name].T
        return C @ g @ C
    Dh, Dc, Dhd = D('Hips'), D('Spine1'), D('Head')
    pos = lambda name: np.einsum('ij,fj->fi', C, P[idx[name], fr])
    # direzione del corpo (yaw), poi la tolgo
    fwd = Dh @ np.array([0.0, 0.0, -1.0])
    psi = np.unwrap(np.arctan2(-fwd[:, 0], -fwd[:, 2]))
    if heading == 'const': psi_s = np.full_like(psi, np.mean(psi))
    elif heading == 'travel':
        d = pos('Hips')[-1] - pos('Hips')[0]; ang = math.atan2(-d[0], -d[2]); psi_s = np.full_like(psi, ang)
    else: psi_s = smooth(psi, max(1, int(heading_win * fps)))
    H = rot('Y', psi_s)
    Ht = np.transpose(H, (0, 2, 1))
    Gh = Ht @ Dh; Gc = Ht @ Dc
    hips_e = continuous(euler_xyz(Gh))
    torso_e = continuous(euler_xyz(np.transpose(Dh, (0, 2, 1)) @ Dc))
    head_e = continuous(euler_xyz(np.transpose(Dc, (0, 2, 1)) @ Dhd))
    loc = lambda Gp, v: np.einsum('fji,fj->fi', Gp, np.einsum('fij,fj->fi', Ht, v))   # globale -> locale del genitore
    def seg(a_, b_, Gp): return nrm(loc(Gp, pos(b_) - pos(a_)))
    shL, elL = limb(seg('LeftArm', 'LeftForeArm', Gc), seg('LeftForeArm', 'LeftHand', Gc), 'L', 'arm')
    shR, elR = limb(seg('RightArm', 'RightForeArm', Gc), seg('RightForeArm', 'RightHand', Gc), 'R', 'arm')
    hpL, knL = limb(seg('LeftUpLeg', 'LeftLeg', Gh), seg('LeftLeg', 'LeftFoot', Gh), 'L', 'leg')
    hpR, knR = limb(seg('RightUpLeg', 'RightLeg', Gh), seg('RightLeg', 'RightFoot', Gh), 'R', 'leg')
    k = 0.92 / hip_h0
    hy = pos('Hips')[:, 1] * k
    root = np.einsum('fji,fj->fi', H, pos('Hips') - pos('Hips')[0]) * k
    out = np.concatenate([torso_e, head_e, shL, shR, elL[:, None], elR[:, None], hpL, hpR, knL[:, None], knR[:, None],
                          hips_e, hy[:, None], root[:, [0, 2]]], 1)
    return out, fps

# ordine dei 28 valori per fotogramma
LAYOUT = ['torso.x', 'torso.y', 'torso.z', 'head.x', 'head.y', 'head.z', 'shL.x', 'shL.y', 'shL.z', 'shR.x', 'shR.y', 'shR.z',
          'elL', 'elR', 'hipL.x', 'hipL.y', 'hipL.z', 'hipR.x', 'hipR.y', 'hipR.z', 'knL', 'knR',
          'hips.x', 'hips.y', 'hips.z', 'hipsY', 'rootX', 'rootZ']

if __name__ == '__main__':
    path = sys.argv[1]
    out, fps = retarget(path, heading=sys.argv[2] if len(sys.argv) > 2 else 'const')
    print(out.shape)
    np.set_printoptions(precision=2, suppress=True, linewidth=200)
    print(out[::10, :14])
