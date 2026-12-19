"""
Asset organization helper for Hill Dickinson Stadium 3D.
Verifies legend cutout PNGs in assets/legends/ and checks directory layout.
"""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
LEGENDS_DIR = BASE_DIR / "assets" / "legends"
EXPECTED = ["baines.png", "jagielka.png", "cahill.png", "ferguson.png"]

def main():
    LEGENDS_DIR.mkdir(parents=True, exist_ok=True)
    for name in EXPECTED:
        p = LEGENDS_DIR / name
        status = "OK" if p.exists() else "MISSING"
        print(f"[{status}] {p.relative_to(BASE_DIR)}")

if __name__ == "__main__":
    main()
