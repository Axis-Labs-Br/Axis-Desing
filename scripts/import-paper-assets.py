"""Download CC0 paper images from the sources recorded in the catalog.

Requires Pillow. Keeps the original aspect ratio and PNG alpha in WebP copies;
never generates paper artwork or changes the source attribution.
"""
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import zipfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'public/elements/paper.json'


def download(asset):
    request = urllib.request.Request(asset['downloadUrl'], headers={'User-Agent': 'AxisDesign-AssetImporter/1.0'})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read()
    if asset['downloadUrl'].endswith('.zip'):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            filename = next(name for name in archive.namelist() if name.endswith('_Color.jpg'))
            data = archive.read(filename)
    image = Image.open(io.BytesIO(data))
    image.load()
    if image.mode not in ('RGB', 'RGBA'):
        image = image.convert('RGBA')
    image.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
    output = ROOT / ('public' + asset['src'])
    output.parent.mkdir(parents=True, exist_ok=True)
    image.save(output, 'WEBP', quality=92, method=6)
    return {**asset, 'viewBox': list(image.size), 'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}


if __name__ == '__main__':
    assets = json.loads(MANIFEST.read_text(encoding='utf-8'))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        updated = list(executor.map(download, assets))
    MANIFEST.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Imported {len(updated)} raster paper assets.')
