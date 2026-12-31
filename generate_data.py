"""Synthetic fitness dataset banata hai (asli logon ka data NAHI hai)."""
import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
n = 3000

df = pd.DataFrame({
    "age": rng.integers(18, 61, n),
    "bmi": rng.normal(25, 4, n).clip(16, 40).round(1),
    "workout_days": rng.integers(0, 8, n),
    "pushups": rng.integers(0, 61, n),
    "resting_hr": rng.normal(74, 9, n).clip(48, 105).round().astype(int),
})

score = (
    df.workout_days * 6
    + df.pushups * 0.8
    - (df.resting_hr - 70) * 0.7
    - (df.bmi - 22).abs() * 1.5
    - (df.age - 30).clip(lower=0) * 0.3
    + rng.normal(0, 5, n)  # noise
)
df["level"] = pd.qcut(score, 3, labels=["beginner", "intermediate", "advanced"])
df.to_csv("fitness_data.csv", index=False)
print(df.level.value_counts())
