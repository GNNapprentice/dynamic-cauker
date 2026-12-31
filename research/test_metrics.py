import unittest
import numpy as np
from run import alarms, match, evaluate, train, features, pitch, HERE, json, subprocess


class Tests(unittest.TestCase):
    def test_warmup_and_refractory(self):
        self.assertEqual(alarms(np.ones(41), 0.1, 8), [24, 32, 40])

    def test_no_early_or_late_credit(self):
        self.assertEqual(match([30], [29, 38], 8), [])
        self.assertEqual(match([30], [37], 8), [7])

    def test_one_to_one(self):
        self.assertEqual(match([30, 34], [34], 8), [4])
        self.assertEqual(match([30], [30, 31], 8), [0])

    def test_counts(self):
        v = np.zeros((2, 64))
        v[0, [24, 33, 52]] = 1
        out = evaluate(v, [[24, 30], [40]], 0.5, 8)
        self.assertEqual(out["hits"], 2)
        self.assertAlmostEqual(out["f1"], 2 / 3)
        self.assertEqual(out["false"], 12.5)
        self.assertEqual(out["delay"], 1.5)
        self.assertIsNone(evaluate(v, [[], []], 0.5, 8)["f1"])

    def test_future_blind(self):
        x = np.ones((2, 64))
        y = x.copy()
        y[:, 41:] = 100
        for model in (None, train(None, 42)):
            np.testing.assert_array_equal(
                features(model, x)[:, :41], features(model, y)[:, :41]
            )

    def test_pitch(self):
        a, e = pitch(20, "pitchfork", 50)
        self.assertTrue(np.isfinite(a).all())
        self.assertTrue(all(62 <= x[0] < 129 for x in e))
        self.assertTrue(all(not x for x in pitch(20, "quiet", 50)[1]))

    def test_multiset(self):
        raw = json.loads(subprocess.check_output(["node", str(HERE / "paths.js"), "0"]))
        x = np.array(raw["pre"]).reshape(3, 96, 3, 192)
        a, b, c = np.sort(x, axis=2)
        np.testing.assert_array_equal(a, b)
        np.testing.assert_array_equal(a, c)
        self.assertFalse(np.array_equal(x[0], x[1]))
        self.assertFalse(np.array_equal(x[0], x[2]))


if __name__ == "__main__":
    unittest.main()
