"""Apply a blue-yellow-red colormap to uncertainty values in [0, 1]."""

import numpy as np


def uncertainty_to_rgb(uncertainty: np.ndarray) -> np.ndarray:
    u = np.clip(uncertainty.astype(np.float32), 0, 1)
    r = np.clip(1.5 * u - 0.25, 0, 1)
    g = np.clip(1.0 - 2.0 * np.abs(u - 0.5), 0, 1)
    b = np.clip(1.25 - 1.5 * u, 0, 1)
    return np.stack([r, g, b], axis=-1)
