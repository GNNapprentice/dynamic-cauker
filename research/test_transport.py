import unittest
import numpy as np
from transport import contrasts


class Transport(unittest.TestCase):
    def test_translation(self):
        a = np.arange(8.0)
        np.testing.assert_allclose(
            contrasts([np.r_[a, a + 2]])[0, -1], [4, 0, 0], atol=1e-12
        )

    def test_scaling(self):
        a = np.arange(8.0) - 3.5
        np.testing.assert_allclose(
            contrasts([np.r_[a, 2 * a]])[0, -1], [0, a.var(), 0], atol=1e-12
        )

    def test_permutation(self):
        a = np.arange(8.0)
        np.testing.assert_allclose(contrasts([np.r_[a, a[::-1]]])[0, -1], 0)

    def test_shape(self):
        a = np.array([-1, 1] * 4)
        b = np.array([-2, 2] + [0] * 6)
        np.testing.assert_allclose(contrasts([np.r_[a, b]])[0, -1], [0, 0, 1])

    def test_future(self):
        x = np.random.default_rng(90).normal(size=(4, 100))
        y = x.copy()
        y[:, 56:] += 10
        np.testing.assert_allclose(contrasts(x)[:, :56], contrasts(y)[:, :56])
