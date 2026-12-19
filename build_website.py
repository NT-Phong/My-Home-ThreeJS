"""Generate a standalone copy of the Three.js site in dist/."""

from argparse import ArgumentParser
from pathlib import Path
from shutil import copy2, copytree, rmtree
from subprocess import run
import sys


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "dist"


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--clean", action="store_true", help="Remove the generated dist directory.")
    args = parser.parse_args()
    if args.clean:
        if OUTPUT.resolve() != OUTPUT or OUTPUT.is_symlink() or OUTPUT.is_junction():
            parser.error("dist must be a directory inside this project.")
        if OUTPUT.exists():
            rmtree(OUTPUT)
        return

    for name in ("index.html", "src/viewer.js", "src/viewer.css", "src/workspace.js", "src/workspace-layout.js"):
        target = OUTPUT / name
        target.parent.mkdir(parents=True, exist_ok=True)
        copy2(ROOT / name, target)

    for name in ("src/assets", "vendor/three", "src/domain", "src/engine", "data"):
        source = ROOT / name
        if source.is_dir():
            copytree(source, OUTPUT / name, dirs_exist_ok=True)

    output_model = OUTPUT / "src/model/tang-tret-co-tran.glb"
    run([sys.executable, "-B", str(ROOT / "src/ground_floor.py"),
         "--house-data", str(ROOT / "data/house.json"),
         "--ceiling", "--output", str(output_model)], cwd=ROOT, check=True)
    print("Website built in dist/")


if __name__ == "__main__":
    main()
