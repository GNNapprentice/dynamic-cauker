"""Certify bounds for symmetric two- and three-state Markov chains."""

import itertools
import json
from pathlib import Path
import numpy as np
from scipy.optimize import linprog
from scipy.sparse import eye, kron, vstack, coo_matrix

rates = [4, 10, 12, 20, 30, 40, 50, 60, 70, 80, 90]


def kernel(k, p):
    return np.where(np.eye(k), 1 - p, p / (k - 1))


def solve(cost, A, b):
    lp = linprog(
        cost.ravel(),
        A_eq=A,
        b_eq=b,
        method="highs",
        options={
            "primal_feasibility_tolerance": 1e-9,
            "dual_feasibility_tolerance": 1e-9,
        },
    )
    if not lp.success:
        raise RuntimeError(lp.message)
    assert np.max(abs(A @ lp.x - b)) < 1e-7
    assert abs(lp.fun - lp.eqlin.marginals @ b) < 1e-7
    return float(lp.fun)


def transport(x, y, cost):
    n = len(x)
    ones = np.ones((1, n))
    A = vstack([kron(eye(n), ones), kron(ones, eye(n))])
    return solve(cost, A, np.r_[x, y])


def free(P, Q, n):
    k = len(P)
    words = np.array(list(itertools.product(range(k), repeat=n)))

    def law(A):
        return A[words[:, :-1], words[:, 1:]].prod(axis=1) / k

    return transport(law(P), law(Q), (words[:, None, :] != words[None, :, :]).mean(-1))


def consistent(P, Q, n):
    # Pair windows must have identical joint prefix and suffix distributions.
    k = len(P)
    words = np.array(list(itertools.product(range(k), repeat=n)))

    def law(A):
        return A[words[:, :-1], words[:, 1:]].prod(axis=1) / k

    h = k ** (n - 1)
    m = len(words)
    i, j = np.indices((m, m)).reshape(2, -1)
    prefix = (i // k) * h + j // k
    suffix = (i % h) * h + j % h
    flow = coo_matrix(
        (
            np.repeat([1.0, -1.0], m * m),
            (np.r_[prefix, suffix], np.tile(np.arange(m * m), 2)),
        ),
        shape=(h * h, m * m),
    )
    ones = np.ones((1, m))
    A = vstack([kron(eye(m), ones), kron(ones, eye(m)), flow])
    return solve(
        (words[:, None, :] != words[None, :, :]).mean(-1),
        A,
        np.r_[law(P), law(Q), np.zeros(h * h)],
    )


def adapted(P, Q, n):
    k = len(P)
    cost = 1 - np.eye(k)
    value = cost.copy()
    for _ in range(n - 1):
        same = transport(P[0], Q[0], value)
        diff = transport(P[0], Q[1], value)
        value = cost + np.where(cost, diff, same)
    return transport(np.ones(k) / k, np.ones(k) / k, value) / n


def stationary(P, Q):
    # Occupation measure f[i,j,x,y] on consecutive joint states.
    k = len(P)
    ids = np.arange(k**4).reshape([k] * 4)
    eq = [np.ones(k**4)]
    for i, j in itertools.product(range(k), repeat=2):
        for x in range(k):
            for target, prob in [
                (ids[i, j, x, :], P[i, x]),
                (ids[i, j, :, x], Q[j, x]),
            ]:
                a = np.zeros(k**4)
                a[target] = 1
                a[ids[i, j]] -= prob
                eq.append(a)
        a = np.zeros(k**4)
        a[ids[i, j]] = 1
        a[ids[:, :, i, j]] -= 1
        eq.append(a)
    return solve(
        np.repeat((1 - np.eye(k)).ravel(), k * k), np.array(eq), np.eye(1, len(eq))[0]
    )


def study():
    results = {}
    for k in (2, 3):
        for a, b in itertools.combinations_with_replacement(rates, 2):
            n = 6 if k == 2 else 4
            P, Q = kernel(k, a / 100), kernel(k, b / 100)
            f = [free(P, Q, j) for j in range(1, n + 1)]
            s = stationary(P, Q)
            v = adapted(P, Q, n)
            assert f[-1] <= v + 1e-7 and v <= s + 1e-7
            overlap = consistent(P, Q, n)
            assert max(f) <= overlap + 1e-7 and overlap <= s + 1e-7
            results[f"{k}-{a}-{b}"] = dict(
                free=f, stationary=s, adapted=v, overlap=overlap
            )
    return results


if __name__ == "__main__":
    out = study()
    print(len(out), out["2-10-90"], out["3-4-12"])
    (Path(__file__).resolve().parents[1] / "public" / "bounds.js").write_text(
        "const JointBounds=" + json.dumps(out, separators=(",", ":")) + ";\n"
    )
