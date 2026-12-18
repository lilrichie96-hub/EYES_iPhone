#!/usr/bin/env python3
"""Bring the shared EYES code into the iPhone app, then re-apply the iPhone adapters.

    python3 platform/sync_shared.py <android project>/app/src/main/assets
    python3 platform/sync_shared.py <assets> --save-patch     after editing an adapter in a shared file by hand

Android and iPhone run the same files. What iPhone needs on top lives in platform/ios.patch (guarded by EYES_WEB /
EYES_IOS_ABILITIES) and in the iPhone-only files listed in OWN. If a shared file changes so that an adapter no longer
fits, this stops and says which one: nothing is half-applied. It never touches storage names: saved Eyes stay put."""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
PATCH = HERE / 'platform/ios.patch'
# not for iPhone: Apple gives a web app no calls, contacts, health readings or volume keys
ANDROID_ONLY = {'phone-organ.js', 'phone-organ.css', 'eyes-fitness.js', 'eyes-volume-iris.js', 'eyes-volume-iris.css', 'index.html'}
OWN = {'eyes-config.js', 'eyes-build.js'}
DIRS = ['gba', 'frames']
# on iPhone these are fetched the first time they are wanted, then kept for offline play
LATER = ('gba/', 'frames/')


def shared(assets):
    out = [p.name for p in assets.iterdir() if p.suffix in ('.js', '.css') and p.name not in ANDROID_ONLY | OWN]
    for d in DIRS:
        out += [str(p.relative_to(assets)) for p in (assets / d).rglob('*') if p.is_file()]
    return sorted(out)


def build(assets, into):
    for f in shared(assets):
        (into / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(assets / f, into / f)


def page(version, code):
    """One version stamp on every local file of the page, and the offline list written from the page itself."""
    stamp = version.replace('.', '') + str(code)
    html = (HERE / 'index.html').read_text()
    html = re.sub(r'(<script src="|<link rel="stylesheet" href=")([\w./-]+)(\?v=\w+)?"', lambda m: f'{m[1]}{m[2]}?v={stamp}"', html)
    (HERE / 'index.html').write_text(html)
    files = re.findall(r'(?:<script src="|<link rel="stylesheet" href=")([^"]+)"', html)
    missing = [f for f in files if not (HERE / f.split('?')[0]).is_file()]
    if missing:
        sys.exit('The page asks for files that are not here: ' + ', '.join(missing))
    sw = (HERE / 'sw.js').read_text()
    sw = re.sub(r"const CACHE = '[^']+'", f"const CACHE = 'eyes-{version}-{code}'", sw)
    listed = ['./', 'index.html'] + files + ['manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png']
    sw = re.sub(r'c\.addAll\(\[.*?\]\.map', lambda _: 'c.addAll(' + json.dumps(listed, separators=(',', ':')) + '.map', sw, flags=re.S)
    (HERE / 'sw.js').write_text(sw)
    b = (HERE / 'eyes-build.js').read_text()
    (HERE / 'eyes-build.js').write_text(re.sub(r'"versionName": "[^"]+", "versionCode": \d+', f'"versionName": "{version}", "versionCode": {code}', b))


def main():
    assets = Path(sys.argv[1]).resolve()
    gradle = (assets.parents[2] / 'build.gradle').read_text()
    version, code = re.search(r'versionName\s*=?\s*[\'"]([\d.]+)', gradle)[1], int(re.search(r'versionCode\s*=?\s*(\d+)', gradle)[1])
    with tempfile.TemporaryDirectory() as t:
        a, b = Path(t) / 'a', Path(t) / 'b'
        a.mkdir(); build(assets, a)
        if '--save-patch' in sys.argv:
            b.mkdir()
            for f in shared(assets):
                (b / f).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(HERE / f, b / f)
            PATCH.write_bytes(subprocess.run(['diff', '-ru', 'a', 'b'], cwd=t, stdout=subprocess.PIPE).stdout)
            PATCH.write_text(re.sub(r'^((?:---|\+\+\+) \S+)\t.*$', r'\1', re.sub(r'^diff -ru .*\n', '', PATCH.read_text(), flags=re.M), flags=re.M))
            print('saved', PATCH)
        else:
            r = subprocess.run(['git', 'apply', '-v', str(PATCH)], cwd=a, capture_output=True, text=True)
            if r.returncode:
                sys.exit('An iPhone adapter no longer fits; nothing was changed.\n' + r.stderr)
            shutil.copytree(a, HERE, dirs_exist_ok=True)
    page(version, code)
    print(f'EYES for iPhone {version} ({code}): {len(shared(assets))} shared files')


main()
