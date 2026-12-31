"""DC-04: rolling distribution changes, with DC-02 matching rules."""

import json
import subprocess
import numpy as np
from run import HERE, evaluate


def contrasts(paths):
    pairs = np.lib.stride_tricks.sliding_window_view(
        np.asarray(paths, float), 16, axis=1
    )
    a, b = np.split(pairs, 2, axis=2)
    mean = (a.mean(-1) - b.mean(-1)) ** 2
    scale = (a.std(-1) - b.std(-1)) ** 2
    full = np.mean((np.sort(a) - np.sort(b)) ** 2, axis=-1)
    residual = full - mean - scale
    assert residual.min() > -1e-10
    components = np.stack([mean, scale, np.maximum(residual, 0)], axis=-1)
    return np.pad(components, ((0, 0), (15, 0), (0, 0)))


def trial(index):
    data = json.loads(
        subprocess.check_output(["node", str(HERE / "paths.js"), str(index)])
    )["data"]
    costs = {k: contrasts(v[0]) for k, v in data.items() if k != "fit"}
    out = {}
    for j, m in enumerate(["Mean", "Location + scale", "W2"]):
        scores = {k: np.sqrt(x[:, :, : j + 1].sum(-1)) for k, x in costs.items()}
        v = scores["validation"]
        grid = np.quantile(v[:, 24:], np.linspace(0.65, 0.999, 48))
        th = max(
            grid, key=lambda h: (evaluate(v, data["validation"][1], h, 8)["f1"], h)
        )
        out[m] = {
            k: evaluate(x, data[k][1], th, 8)
            for k, x in scores.items()
            if k != "validation"
        }
        out[m]["threshold"] = float(th)
    r = costs["abrupt"][:, 24:].sum((0, 1))
    out["shares"] = (r / r.sum()).tolist()
    return out


if __name__ == "__main__":
    runs = [trial(i) for i in range(30, 38)]
    for k in ["abrupt", "gradual", "noisy", "shift", "null"]:
        metric = "false" if k == "null" else "f1"
        x = np.array(
            [
                [r[m][k][metric] for m in ("Mean", "Location + scale", "W2")]
                for r in runs
            ]
        )
        d = x[:, 2] - x[:, 0]
        print(k, x.mean(0), d.mean(), 2.365 * d.std(ddof=1) / np.sqrt(8))
    print("shares", np.mean([r["shares"] for r in runs], axis=0))
    (HERE.parent / "public" / "dc04.js").write_text(
        "const DC04=" + json.dumps(runs, allow_nan=False) + ";\n"
    )
