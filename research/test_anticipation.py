import unittest
import numpy as np
from anticipation import calibrate, evaluate, scores, posterior, simulate, sensors
from scale import normalize


class Checks(unittest.TestCase):
    def test_first_alarm(self):
        s = np.zeros((6, 192))
        s[0, [31, 76]] = 1
        s[1, [75, 90]] = 1
        s[2, 100] = 1
        s[3, 99] = 1
        s[4, 101] = 1
        a = evaluate(s, np.full(6, 100), 0.5)
        self.assertEqual((a["hits"], a["leadSum"]), (2, 25))
        self.assertAlmostEqual(a["early"], 1 / 6)
        self.assertAlmostEqual(evaluate(s, np.full(6, 999), 0.5)["false"], 5 / 6)

    def test_maxima(self):
        s = np.repeat(np.arange(99)[:, None], 192, 1)
        s[:, 0] = 999
        self.assertEqual(calibrate(s, 0.1), 89)

    def test_no_future(self):
        x, t = simulate(32, "Base", 128)
        y = x.copy()
        y[:, 80:] += 7
        for method in ("Variance", "Lag 1"):
            np.testing.assert_allclose(
                scores(method, None, normalize(x), t)[:, :80],
                scores(method, None, normalize(y), t)[:, :80],
            )

    def test_symmetry(self):
        rng = np.random.default_rng(99)
        y, z = rng.normal(size=(2, 8, 192))
        self.assertTrue(np.all((posterior(y, z, 0.5, 1, 0.5) > 0.5) == (y * z > 0)))
        np.testing.assert_allclose(
            posterior(y, z, 0.5, 1, 0.1), 1 - posterior(-y, z, 0.5, 1, 0.1), atol=1e-11
        )

    def test_exact(self):
        for r in sensors():
            self.assertLess(abs(r["theory"] - r["instant"]), 0.007)
            if r["h"] == 0.5:
                self.assertEqual(r["instant"], r["filtered"])

    def test_held_out(self):
        for kind in [
            "Hopf",
            "Noisy",
            "Slow",
            "Base",
            "Stable",
            "Hopf null",
            "Noisy null",
        ]:
            x, t = simulate(55, kind)
            self.assertTrue(np.isfinite(x).all())
            self.assertEqual(
                bool((t == 999).all()), kind.endswith("null") or kind == "Stable"
            )


if __name__ == "__main__":
    unittest.main()
