"""DC-03. Frozen pre-crossing probes and an analytic observability control."""

from run import HERE, Encoder, features
import torch
import numpy as np
import json

BUDGETS = [0.05, 0.1, 0.2]
CASES = ["Base", "Slow", "Noisy", "Hopf", "Stable", "Noisy null", "Hopf null"]


def simulate(seed, kind, n=256):
    r = np.random.default_rng(seed)
    t = r.integers(80, 153, n)
    if kind in CASES[4:] or kind == "cal":
        t[:] = 999
    if kind == "fit":
        t[n // 2 :] = 999
    hopf = kind.startswith("Hopf")
    noise = 0.16 if kind.startswith("Noisy") else 0.08
    rate = 0.004 if kind == "Slow" else 0.012
    z = np.zeros(n, dtype=complex)
    y = []
    for k in range(-80, 192):
        mu = np.where(t == 999, -0.35, np.clip((k - t) * rate, -0.65, 0.65))
        shock = r.normal(size=n) + 1j * r.normal(size=n) * hopf
        # Exact rotation with an Euler radial step avoids shifting the linear stability boundary.
        z = (z + 0.2 * z * (mu - abs(z) ** 2)) * np.exp(0.2j * hopf) + noise * np.sqrt(
            0.2
        ) * shock
        if k >= 0:
            y.append(z.real)
    return np.array(y).T, t


def scores(name, net, x, events):
    if net is None:
        a = np.lib.stride_tricks.sliding_window_view(x, 32, axis=1)
        if name == "Variance":
            s = a.var(-1)
        else:
            u, v = a[:, :, :-1], a[:, :, 1:]
            u = u - u.mean(-1, keepdims=True)
            v = v - v.mean(-1, keepdims=True)
            s = (u * v).mean(-1) / (u.std(-1) * v.std(-1) + 1e-12)
        return np.pad(s, ((0, 0), (31, 0)))
    h = np.concatenate([features(net, p) for p in np.split(x, len(x) // 128)]).astype(
        float
    )
    k = np.arange(192)
    take = (k >= 32) & (k < events[:, None])
    y = (k >= events[:, None] - 24)[take].astype(float)
    a = h[: len(events)][take]
    h = (h - a.mean(0)) / (a.std(0) + 1e-8)
    a = h[: len(events)][take]
    w = np.linalg.solve(a.T @ a + np.eye(a.shape[1]), a.T @ (y - y.mean()))
    return h @ w + y.mean()


def calibrate(s, budget):
    k = int(np.ceil((len(s) + 1) * (1 - budget)))
    return float(np.sort(s[:, 32:].max(1))[k - 1]) if k <= len(s) else np.inf


def evaluate(s, t, th):
    mask = s[:, 32:] > th
    alarm = np.where(mask.any(1), 32 + mask.argmax(1), 999)
    if np.all(t == 999):
        return dict(false=float(np.mean(alarm < 999)))
    lead = t - alarm
    hit = (lead > 0) & (lead <= 24)
    return dict(
        hit=float(hit.mean()),
        early=float(np.mean(lead > 24)),
        leadSum=int(lead[hit].sum()),
        hits=int(hit.sum()),
    )


def trial(i):
    sets = {
        k: simulate(730000 + i * 100 + j, k)
        for j, k in enumerate(["fit", "cal"] + CASES)
    }
    x = np.concatenate([a for a, _ in sets.values()])
    out = {}
    ex = {}
    for name in ["Variance", "Lag 1", "Random", "Static", "Markov", "Policy"]:
        net = None
        if name not in ["Variance", "Lag 1"]:
            net = Encoder()
            net.load_state_dict(
                torch.load(
                    HERE / "weights" / f"{name}-{i}.pt",
                    weights_only=True,
                    map_location="cpu",
                )
            )
            net.eval()
        s = scores(name, net, x, sets["fit"][1])
        by = dict(zip(sets, np.split(s, len(sets))))
        out[name] = []
        for b in BUDGETS:
            th = calibrate(by["cal"], b)
            out[name].append(
                dict(th=th, **{k: evaluate(by[k], sets[k][1], th) for k in CASES})
            )
        if i == 0:
            for k in CASES:
                samples = ex.setdefault(
                    k,
                    [
                        dict(
                            x=sets[k][0][j].round(5).tolist(),
                            t=int(sets[k][1][j]),
                            scores={},
                        )
                        for j in range(4)
                    ],
                )
                for j, sample in enumerate(samples):
                    sample["scores"][name] = by[k][j].tolist()
    return out, ex


def posterior(y, z, sigma, tau, h):
    loglr = 2 * y * z / ((1 + sigma**2) * (1 + tau**2) - 1)
    p = np.full(len(y), 0.5)
    result = []
    for l in loglr.T:
        prior = np.clip(h + (1 - 2 * h) * p, 1e-15, 1 - 1e-15)
        p = 1 / (1 + np.exp(np.clip(np.log1p(-prior) - np.log(prior) - l, -700, 700)))
        result.append(p)
    return np.array(result).T


def sensors():
    r = np.random.default_rng(501141)
    shape = (512, 192)
    x, e, a = r.normal(size=(3, *shape))
    u = r.random(shape)
    u[:, 0] = r.choice([0.0, 1.0], len(x))
    out = []
    for h in [0.01, 0.1, 0.5]:
        state = np.cumprod(np.where(u < h, -1, 1), axis=1)
        y = x * state + 0.5 * e
        for tau in [0, 0.5, 1, 2, 4]:
            z = x + tau * a
            p = posterior(y, z, 0.5, tau, h)
            rho = 1 / np.sqrt(1.25 * (1 + tau**2))
            out.append(
                dict(
                    h=h,
                    tau=tau,
                    theory=float(0.5 + np.arcsin(rho) / np.pi),
                    instant=float((y * z * state > 0).mean()),
                    filtered=float(((p > 0.5) == (state > 0)).mean()),
                    only=float((state > 0).mean()),
                )
            )
    return out


if __name__ == "__main__":
    runs = []
    for i in range(8):
        r, e = trial(i)
        if i == 0:
            examples = e
        runs.append(r)
    for m in runs[0]:
        print(
            m,
            [
                round(
                    np.mean(
                        [a[m][1][k].get("hit", a[m][1][k].get("false")) for a in runs]
                    ),
                    4,
                )
                for k in CASES
            ],
        )
    d = np.array(
        [a["Markov"][1]["Base"]["hit"] - a["Static"][1]["Base"]["hit"] for a in runs]
    )
    print("Difference", d.mean(), "+/-", 2.365 * d.std(ddof=1) / np.sqrt(8))
    print(sensors()[2])
    (HERE.parent / "public" / "dc03.js").write_text(
        "const DC03="
        + json.dumps(
            dict(runs=runs, examples=examples, sensors=sensors()),
            allow_nan=False,
            separators=(",", ":"),
        )
        + ";\n"
    )
