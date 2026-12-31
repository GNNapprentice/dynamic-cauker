"""Fresh-run prefix-scale ablation following DC-03."""

import json
import numpy as np
import torch
from anticipation import HERE, Encoder, simulate, scores, calibrate, evaluate


def normalize(x):
    rms = np.sqrt(np.mean(np.diff(x[:, :32], axis=1) ** 2, axis=1, keepdims=True))
    return x * 0.08 * np.sqrt(0.2) / np.maximum(rms, 1e-8)


def trial(i):
    net = Encoder()
    net.load_state_dict(
        torch.load(
            HERE / "weights" / f"Markov-{i}.pt", map_location="cpu", weights_only=True
        )
    )
    net.eval()
    kinds = ["fit", "cal", "Base", "Stable", "Noisy", "Noisy null"]
    data = [simulate(840000 + i * 100 + j, k) for j, k in enumerate(kinds)]
    x = np.concatenate([a for a, _ in data])
    result = {}
    for name, y in [("Raw", x), ("Scaled", normalize(x))]:
        s = np.split(scores("Markov", net, y, data[0][1]), len(kinds))
        th = calibrate(s[1], 0.10)
        result[name] = {
            k: evaluate(s[j], data[j][1], th) for j, k in enumerate(kinds) if j >= 2
        }
    return result


if __name__ == "__main__":
    runs = [trial(i) for i in range(8)]
    for k in runs[0]["Raw"]:
        a = np.array(
            [
                [r[m][k].get("hit", r[m][k].get("false")) for m in ["Raw", "Scaled"]]
                for r in runs
            ]
        )
        d = a[:, 1] - a[:, 0]
        print(k, a.mean(axis=0), d.mean(), 2.365 * d.std(ddof=1) / np.sqrt(8))
    (HERE.parent / "public" / "scale.js").write_text(
        "const ScaleRuns=" + json.dumps(runs, allow_nan=False) + ";\n"
    )
