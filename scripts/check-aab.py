#!/usr/bin/env python3
"""Play'e yüklemeden önce Android paketini (.aab) kontrol eder.

Kullanım:  npm run check:aab -- ~/Downloads/ramazan-abi-X.aab

1) 16 KB sayfa boyutu: arm64 .so dosyalarının hepsi 16 KB hizalı mı (Android 15+ / Play şartı).
2) Alt sınırlar: plugins/withAndroidDependencyFloors.js içindeki kütüphaneler pakette en az o sürümde mi.
3) Bilgi: WorkManager / Room / SQLite sürümleri (1.3.0'da eski WorkManager Android 16'da çökertti).

Sorun varsa çıkış kodu 1 olur; yüklemeden önce düzelt.
"""
import pathlib
import re
import struct
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLUGIN = ROOT / 'plugins' / 'withAndroidDependencyFloors.js'
INFO = ['androidx.work:work-runtime', 'androidx.room:room-runtime', 'androidx.sqlite:sqlite']


def ver_tuple(v):
    return tuple(int(x) for x in re.findall(r'\d+', v.split('-')[0]))


def floors():
    text = PLUGIN.read_text(encoding='utf-8')
    out = {}
    for m in re.finditer(r"'([\w.\-]+):([\w.\-]+):([\w.\-]+)'", text):
        out[f'{m.group(1)}:{m.group(2)}'] = m.group(3)
    return out


def lib_version(z, names, coord):
    group, artifact = coord.split(':')
    n = f'base/root/META-INF/{group}_{artifact}.version'
    return z.read(n).decode().strip() if n in names else None


def min_align(data):
    if data[:4] != b'\x7fELF' or data[4] != 2:
        return None
    phoff = struct.unpack_from('<Q', data, 0x20)[0]
    phentsize, phnum = struct.unpack_from('<HH', data, 0x36)
    aligns = []
    for i in range(phnum):
        off = phoff + i * phentsize
        if struct.unpack_from('<I', data, off)[0] == 1:  # PT_LOAD
            aligns.append(struct.unpack_from('<Q', data, off + 48)[0])
    return min(aligns) if aligns else None


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    z = zipfile.ZipFile(sys.argv[1])
    names = set(z.namelist())
    problems = []

    ok = 0
    for n in sorted(names):
        if n.endswith('.so') and '/arm64-v8a/' in n:
            a = min_align(z.read(n))
            if a is None:
                continue
            if a < 16384:
                problems.append(f'16 KB hizalı değil: {n.split("/")[-1]} (align {a})')
            else:
                ok += 1
    print(f'16 KB: {ok} arm64 .so hizalı')

    for coord, floor in floors().items():
        v = lib_version(z, names, coord)
        if v is None:
            print(f'{coord}: pakette yok (alt sınır gerekmez)')
        elif ver_tuple(v) < ver_tuple(floor):
            problems.append(f'{coord} {v} < alt sınır {floor}')
        else:
            print(f'{coord}: {v} (alt sınır {floor}) OK')

    for coord in INFO:
        print(f'bilgi  {coord}: {lib_version(z, names, coord) or "yok"}')

    if problems:
        print('\nSORUN:')
        for p in problems:
            print(' -', p)
        return 1
    print('\nTamam: yüklenebilir.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
