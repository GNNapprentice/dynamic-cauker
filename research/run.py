"""DC-02 CPU study. See PROTOCOL.md for the pre-specified comparisons."""

import json, subprocess
from pathlib import Path
import numpy as np
import torch
from torch import nn
import torch.nn.functional as F

HERE = Path(__file__).resolve().parent
torch.set_num_threads(2)
METHODS = ["Contrast", "Random", "Static", "Markov", "Policy"]


def arrays(x):
    return np.asarray(x, dtype=np.float32)


class Encoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.layers = nn.ModuleList(
            [nn.Conv1d(1 if i == 0 else 12, 12, 3, dilation=2**i) for i in range(4)]
        )
        self.head = nn.Conv1d(12, 1, 1)

    def forward(self, x):
        h = x[:, None]
        for layer in self.layers:
            h = F.silu(layer(F.pad(h, (2 * layer.dilation[0], 0))))
        return h


def train(x, seed):
    torch.manual_seed(seed)
    net = Encoder()
    if x is not None:
        x = torch.tensor(arrays(x))
        opt = torch.optim.Adam(net.parameters(), lr=0.004)
        for epoch in range(6):
            for batch in x[torch.randperm(len(x))].split(32):
                y = net.head(net(batch))[:, 0]
                loss = F.mse_loss(y[:, 23:-1], batch[:, 24:])
                opt.zero_grad()
                loss.backward()
                opt.step()
    return net.eval()


def pitch(seed, kind, n):
    r = np.random.default_rng(seed)
    truth = []
    paths = []
    for j in range(n):
        t = int(r.integers(62, 129))
        null = kind == "quiet" or (kind == "validation" and j % 4 == 0)
        truth.append([] if null else [t])
        x = 0.0
        path = []
        for k in range(-80, 192):
            mu = (
                -0.35
                if null
                else np.clip(
                    (k - t) * (0.004 if kind == "slow" else 0.012), -0.65, 0.65
                )
            )
            x += (
                0.2 * (mu * x - x**3)
                + (0.16 if kind == "diffusion" else 0.08) * np.sqrt(0.2) * r.normal()
            )
            if k >= 0:
                path.append(float(x))
        paths.append(path)
    return paths, truth


def alarms(scores, threshold, span):
    last = -span
    out = []
    for t in np.flatnonzero(scores[24:] >= threshold) + 24:
        if t - last >= span:
            out.append(int(t))
            last = t
    return out


def match(events, alerts, span):
    pending = list(events)
    delays = []
    for a in alerts:
        for t in pending:
            if 0 <= a - t < span:
                delays.append(a - t)
                pending.remove(t)
                break
    return delays


def evaluate(scores, truth, th, span):
    tp = na = nt = 0
    delays = []
    for s, e in zip(scores, truth):
        a = alarms(s, th, span)
        delays += match(e, a, span)
        nt += len(e)
        na += len(a)
    tp = len(delays)
    return dict(
        f1=2 * tp / (na + nt) if nt else None,
        precision=tp / na if na else 0,
        recall=tp / nt if nt else None,
        delay=float(np.mean(delays)) if tp else None,
        false=(na - tp) * 1000 / (len(scores) * (scores.shape[1] - 24)),
        hits=tp,
        alarms=na,
        events=nt,
    )


@torch.no_grad()
def features(net, x):
    if net is None:
        z = np.pad(arrays(x).cumsum(1), ((0, 0), (1, 0)))
        return np.pad(
            abs(z[:, 16:] - 2 * z[:, 8:-8] + z[:, :-16]) / 8, ((0, 0), (15, 0))
        )[..., None]
    return net(torch.tensor(arrays(x))).transpose(1, 2).numpy()


def task(net, data, span):
    f = {k: features(net, v[0]).astype(float) for k, v in data.items()}
    if net is not None:
        x = f["fit"][:, 24:].reshape(-1, 12)
        avg = x.mean(0)
        sd = x.std(0) + 1e-7
        y = np.zeros(f["fit"].shape[:2])
        for i, e in enumerate(data["fit"][1]):
            for t in e:
                y[i, t : t + span] = 1
        x = (x - avg) / sd
        w = np.linalg.solve(x.T @ x + np.eye(12), x.T @ y[:, 24:].reshape(-1))
        scores = {k: (a - avg) / sd @ w for k, a in f.items()}
    else:
        scores = {k: a[:, :, 0] for k, a in f.items()}
    v = scores["validation"]
    choices = np.quantile(v[:, 24:], np.linspace(0.65, 0.999, 48))
    th = max(
        choices, key=lambda t: (evaluate(v, data["validation"][1], t, span)["f1"], t)
    )
    results = {
        k: evaluate(s, data[k][1], th, span)
        for k, s in scores.items()
        if k not in ("fit", "validation", "nile")
    }
    return results, float(th), scores


def trial(i, folder):
    raw = json.loads(subprocess.check_output(["node", str(HERE / "paths.js"), str(i)]))
    nile = np.loadtxt(HERE / "nile.csv", delimiter=",", skiprows=1)[:, 1]
    raw["data"]["nile"] = [[(nile - nile[:24].mean()) / nile[:24].std()], [[27]]]
    phases = {
        k: pitch(70000 + 100 * i + j, k, 24 if k == "validation" else 64)
        for j, k in enumerate(
            ["fit", "validation", "pitchfork", "slow", "diffusion", "quiet"]
        )
    }
    out = {}
    examples = {}
    for k, name in enumerate(METHODS):
        net = None if not k else train(None if k == 1 else raw["pre"][k - 2], 900 + i)
        if net is not None:
            torch.save(net.state_dict(), folder / f"{name}-{i}.pt")
        out[name] = {}
        for data, span in [(raw["data"], 8), (phases, 24)]:
            result, th, scores = task(net, data, span)
            out[name].update(result)
            out[name]["threshold" + str(span)] = th
            if span == 8:
                out[name]["nile"] = [1871 + t for t in alarms(scores["nile"][0], th, 8)]
            if i == 0:
                for condition in list(result) + (["nile"] if span == 8 else []):
                    x, events = data[condition]
                    ex = examples.setdefault(
                        condition,
                        dict(
                            x=np.round(x[0], 5).tolist(),
                            events=events[0],
                            span=span,
                            methods={},
                        ),
                    )
                    s = scores[condition][0]
                    ex["methods"][name] = dict(
                        alarms=alarms(s, th, span),
                        threshold=th,
                        scores=s.round(6).tolist(),
                    )
    return out, examples


def main():
    folder = HERE / "weights"
    folder.mkdir(exist_ok=True)
    runs = []
    for i in range(8):
        r, e = trial(i, folder)
        runs.append(r)
        if not i:
            examples = e
        print(i, {k: round(v["abrupt"]["f1"], 3) for k, v in r.items()}, flush=True)
    target = HERE.parent / "public" / "dc02.js"
    target.write_text(
        "const DC02="
        + json.dumps(
            dict(runs=runs, examples=examples), allow_nan=False, separators=(",", ":")
        )
        + ";\n"
    )
    for k in examples:
        if k == "nile":
            continue
        metric = "false" if k in ["null", "quiet"] else "f1"
        a = np.array([[r[m][k][metric] for m in METHODS] for r in runs])
        d = a[:, 3] - a[:, 2]
        print(
            k,
            a.mean(0).round(4),
            d.mean().round(4),
            "+/-",
            round(2.365 * d.std(ddof=1) / np.sqrt(8), 4),
        )


if __name__ == "__main__":
    main()
