"""Frozen DC-02 probe for fixed-length univariate UCR splits."""

from run import HERE, Encoder, features, METHODS, np, torch, json, Path
from sklearn.ensemble import RandomForestClassifier
import argparse, hashlib


def load(root, name, split):
    stem = root / name / (name + "_" + split)
    p = stem.with_suffix(".txt")
    if not p.exists():
        p = stem.with_suffix(".tsv")
    a = np.loadtxt(p)
    if not np.isfinite(a).all() or a.shape[1] < 9:
        raise ValueError(f"Unsupported record in {p}")
    x = a[:, 1:]
    return (
        (x - x.mean(1, keepdims=True)) / (x.std(1, keepdims=True) + 1e-8),
        a[:, 0],
        hashlib.sha256(p.read_bytes()).hexdigest(),
    )


def embed(net, x):
    h = features(net, x)
    return np.concatenate(
        [f(z, axis=1) for z in np.array_split(h, 8, axis=1) for f in [np.mean, np.std]],
        axis=1,
    )


def evaluate(root, name):
    x, y, a = load(root, name, "TRAIN")
    z, t, b = load(root, name, "TEST")
    assert x.shape[1] == z.shape[1]
    scores = {}
    for m in ["Raw"] + METHODS[1:]:
        scores[m] = []
        for seed in range(8):
            p, q = x, z
            if m != "Raw":
                net = Encoder()
                net.load_state_dict(
                    torch.load(
                        HERE / "weights" / f"{m}-{seed}.pt",
                        map_location="cpu",
                        weights_only=True,
                    )
                )
                net.eval()
                p, q = embed(net, x), embed(net, z)
            clf = RandomForestClassifier(n_estimators=200, random_state=seed, n_jobs=1)
            scores[m].append(clf.fit(p, y).score(q, t))
    print(name, {m: round(np.mean(v), 4) for m, v in scores.items()}, flush=True)
    return dict(
        train=len(x), test=len(z), length=x.shape[1], sha256=[a, b], scores=scores
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    args = parser.parse_args()
    result = {
        name: evaluate(args.root, name) for name in ["GunPoint", "Coffee", "ECG200"]
    }
    print(
        {
            m: np.mean([np.mean(r["scores"][m]) for r in result.values()])
            for m in result["Coffee"]["scores"]
        }
    )
    (HERE.parent / "public" / "transfer.js").write_text(
        "const Transfer=" + json.dumps(result, allow_nan=False) + ";\n"
    )
