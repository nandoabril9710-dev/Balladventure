"""Assemble a short demonstration from actual WebGL/physics captures.
Usage: python tests/make-demo.py <frames directory> <output.gif>
Requires Pillow. This is presentation cadence, not a performance measurement.
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops
paths = sorted(Path(sys.argv[1]).glob('*.png'))
if len(paths) < 10:
    raise SystemExit('Not enough gameplay frames')
images = [Image.open(p).convert('RGB').resize((320, 694), Image.Resampling.LANCZOS) for p in paths]
palette = images[0].quantize(colors=128, method=Image.Quantize.FASTOCTREE)
frames = [im.quantize(palette=palette, dither=Image.Dither.NONE) for im in images]
if not ImageChops.difference(images[0], images[len(images)//2]).getbbox():
    raise SystemExit('Capture did not move')
output = Path(sys.argv[2])
output.parent.mkdir(parents=True, exist_ok=True)
frames[0].save(output, save_all=True, append_images=frames[1:], duration=120, loop=0, optimize=True, disposal=2)
with Image.open(output) as check:
    assert check.n_frames >= 10
    print(f'PASS gameplay demonstration: {check.n_frames} frames, {output.stat().st_size} bytes')
