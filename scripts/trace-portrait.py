"""Trace a transparent reference to editable SVG geometry using Potrace 1.16."""

import argparse
from ctypes import (CDLL, c_char_p, sizeof, POINTER, Structure, c_double, c_int, c_ulong, c_void_p)
from pathlib import Path
from hashlib import sha256
from io import BytesIO
import json
import re
import sys
import time

import numpy as np
from PIL import Image, __version__ as pillow_version
import scipy
from scipy import ndimage
from scipy.spatial.distance import cdist


class Point(Structure):
    _fields_ = [('x', c_double), ('y', c_double)]


class Bitmap(Structure):
    _fields_ = [('w', c_int), ('h', c_int), ('dy', c_int), ('map', POINTER(c_ulong))]


class Curve(Structure):
    _fields_ = [('n', c_int), ('tag', POINTER(c_int)), ('c', POINTER(Point * 3))]


class PathNode(Structure):
    pass


PathNode._fields_ = [
    ('area', c_int), ('sign', c_int), ('curve', Curve),
    ('next', POINTER(PathNode)), ('childlist', POINTER(PathNode)), ('sibling', POINTER(PathNode))
]


class State(Structure):
    _fields_ = [('status', c_int), ('plist', POINTER(PathNode)), ('priv', c_void_p)]


class Params(Structure):
    _fields_ = [('turdsize', c_int), ('turnpolicy', c_int), ('alphamax', c_double),
                ('opticurve', c_int), ('opttolerance', c_double)]


potrace = CDLL('libpotrace.so.0')
potrace.potrace_version.restype = c_char_p
if sizeof(c_ulong) != 8 or potrace.potrace_version() != b'potracelib 1.16':
    raise SystemExit('64-bit Linux and Potrace 1.16 are required.')
if (np.__version__, scipy.__version__, pillow_version) != ('2.3.5', '1.17.0', '13.0.0'):
    raise SystemExit('Install the pinned packages from scripts/requirements-portrait.txt.')
potrace.potrace_param_default.restype = POINTER(Params)
potrace.potrace_param_free.argtypes = [POINTER(Params)]
potrace.potrace_trace.argtypes = [POINTER(Params), POINTER(Bitmap)]
potrace.potrace_trace.restype = POINTER(State)
potrace.potrace_state_free.argtypes = [POINTER(State)]


def path_parts(mask, tolerance, tiny_area, precision):
    height, width = mask.shape
    assert width == height and width % 64 == 0
    packed = np.ascontiguousarray(np.packbits(mask, axis=1, bitorder='big').view('>u8').astype('=u8'))
    assert packed.itemsize == 8
    bitmap = Bitmap(width, height, width // 64, packed.ctypes.data_as(POINTER(c_ulong)))
    params = potrace.potrace_param_default()
    if not params:
        raise RuntimeError('Could not allocate trace parameters')
    params.contents.turdsize = tiny_area
    params.contents.opttolerance = tolerance
    state = potrace.potrace_trace(params, bitmap)

    def number(n):
        value=max(0.0,min(256.0,n * 256 / width))
        return str(round(value)) if precision==0 else f'{value:.1f}'.rstrip('0').rstrip('.')

    def pair(p):
        return number(p.x) + ' ' + number(p.y)

    paths = []
    try:
        if not state or state.contents.status != 0:
            raise RuntimeError('Vector tracing failed')
        pointer = state.contents.plist
        while pointer:
            node = pointer.contents
            curve = node.curve
            commands = ['M' + pair(curve.c[curve.n-1][2])]
            for index in range(curve.n):
                points = curve.c[index]
                if curve.tag[index] == 1:
                    if commands[-1].startswith('C'):
                        commands[-1] += ' ' + ' '.join(pair(p) for p in points)
                    else:
                        commands.append('C' + ' '.join(pair(p) for p in points))
                else:
                    commands.append('L' + pair(points[1]) + ' ' + pair(points[2]))
            paths.append((node.sign, ''.join(commands) + 'Z'))
            pointer = node.next
        return paths
    finally:
        if state:
            potrace.potrace_state_free(state)
        potrace.potrace_param_free(params)


def collect_paths(parts, token):
    runs = []
    for sign, d in parts:
        if sign == ord('+') or not runs:
            runs.append(d)
        else:
            runs[-1] += d
    collected = []
    current = ''
    for run in runs:
        if len(run) > 5988:
            raise ValueError(f'Oversize connected trace for {token}: {len(run)}')
        if len(run) + len(current) > 5988:
            collected.append(current)
            current = ''
        current += run
    if current:
        collected.append(current)
    return [{'type': 'path', 'd': d, 'fill': token} for d in collected]


def trace_shapes(mask, token, tolerance, tiny, precision):
    try:
        return collect_paths(path_parts(mask,tolerance,tiny,precision),token)
    except ValueError:
        ys,xs=np.nonzero(mask)
        if not len(xs):
            return []
        axis=0 if ys.max()-ys.min() >= xs.max()-xs.min() else 1
        extent=ys if axis==0 else xs
        low,high=int(extent.min()),int(extent.max())
        if high-low <= 4:
            raise
        mid=(high+low)//2
        first=mask.copy()
        second=mask.copy()
        if axis==0:
            first[mid+1:,:]=False
            second[:mid,:]=False
        else:
            first[:,mid+1:]=False
            second[:,:mid]=False
        return trace_shapes(first,token,tolerance,tiny,precision)+trace_shapes(second,token,tolerance,tiny,precision)


def tone_regions(image, visible):
    colors = np.array(image.convert('RGB'))
    training = colors[visible].astype(np.float64)
    factor = np.array([0.95, 1.14, 0.8])
    green = (training[:, 1] > training[:, 0] + 12) & (training[:, 1] > training[:, 2] + 20)
    green_colors = training[green]
    pins = np.array([
        [24, 16, 21], [252, 231, 201],
        np.median(green_colors, axis=0) if len(green_colors) else [90, 122, 52],
        [37, 57, 29]
    ], dtype=np.float64)
    rng = np.random.default_rng(1758)
    sample = training[rng.choice(len(training), min(36000, len(training)), replace=False)]
    # Fit 20 image-specific swatches while retaining two greens for the small iris areas.
    selected = [sample.mean(axis=0)]
    for _ in range(19):
        dist = cdist(sample * factor, np.array([*pins, *selected]) * factor, 'sqeuclidean').min(axis=1)
        total = dist.sum()
        selected.append(sample[rng.choice(len(sample), p=dist / total if total else None)])
    palette = np.concatenate([pins, np.array(selected)])
    for _ in range(23):
        labels = cdist(sample * factor, palette * factor, 'sqeuclidean').argmin(axis=1)
        for index in range(4, 24):
            cluster = sample[labels == index]
            if len(cluster):
                palette[index] = cluster.mean(axis=0)
    palette = np.round(palette).astype(int)
    indices = np.zeros(visible.shape,dtype=np.uint8)
    swatches = palette * factor
    indices[visible] = np.concatenate([
        cdist(training[start:start + 16384] * factor, swatches, 'sqeuclidean').argmin(axis=1)
        for start in range(0, len(training), 16384)
    ])
    return palette, indices


def make_geometry(source, size, detail):
    # Fit the image to a square canvas without stretching the reference.
    scale = size / max(source.size)
    fit = tuple(max(1, round(length * scale)) for length in source.size)
    image = Image.new('RGBA', (size, size))
    image.paste(source.resize(fit, Image.Resampling.LANCZOS),
                ((size - fit[0]) // 2, (size - fit[1]) // 2))
    visible = np.array(image.getchannel('A')) > 125
    visible = ndimage.binary_opening(np.pad(visible,1,mode='edge'))[1:-1,1:-1]
    if not visible.any():
        raise ValueError('No visible subject remains after alpha cleanup.')
    if not detail:
        array=np.array(image)
        weight=visible.astype(float)
        blur=ndimage.gaussian_filter(weight,1.2)
        for channel in range(3):
            premultiplied=ndimage.gaussian_filter(array[:,:,channel].astype(float)*weight,1.2)
            array[:,:,channel][visible]=np.rint(premultiplied[visible]/blur[visible])
        image=Image.fromarray(array)
    colors, indices = tone_regions(image, visible)
    tokens = ['outline','highlight','gem','pupil','metal','shadow','trim','cloth','wood','leather']
    tokens.extend(f'tone_{i}' for i in range(len(tokens), 24))
    palette = {token: '#' + ''.join(f'{value:02X}' for value in color) for token,color in zip(tokens,colors)}
    ranked = np.bincount(indices[visible],minlength=24).argsort()[::-1]
    background_index = int(ranked[0])
    choices=[(.44,8,1)] if detail else [(.85,15,0),(1.1,23,0),(1.5,29,0),(2,40,0),(3,52,0),(4,64,0)]
    for tolerance,tiny,precision in choices:
        shapes=trace_shapes(visible,tokens[background_index],tolerance,tiny,precision)
        for index in ranked:
            if index == background_index:
                continue
            mask = (indices == index) & visible
            if index not in (0,2,3):
                mask = ndimage.binary_dilation(mask) & visible
            shapes += trace_shapes(mask,tokens[index],tolerance,min(tiny,5) if index in (2,3) else tiny,precision)
        layers=[{'id':f'tones-{start // 64}', 'role':'body','shapes':shapes[start:start+64]}
                for start in range(0,len(shapes),64)]
        geometry={'palette':palette,'view':{'mode':'custom','layers':layers}}
        encoded=json.dumps(geometry,separators=(',',':'))
        if detail:
            if len(encoded) > 2 * 1024**2 - 8192 or len(shapes) > 512:
                raise ValueError('Trace exceeds detailed limits. Try --resolution 384 or compact mode.')
            pairs = sum(len(re.findall(r'\d+(?:\.\d+)?', shape['d'])) // 2 for shape in shapes)
            if pairs > 150_000:
                raise ValueError('Trace exceeds 150,000 coordinate pairs. Try --resolution 384.')
        if detail or (len(encoded) < 124000 and len(shapes) <= 384):
            ys, xs = np.nonzero(visible)
            bounds = [round(edge * 256 / size, 2)
                      for edge in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)]
            return geometry, len(shapes), tolerance, tiny, bounds
    raise RuntimeError('The trace could not fit the current companion limits')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Transparent PNG reference')
    parser.add_argument('output', type=Path, help='New portrait draft JSON file')
    parser.add_argument('--mode', choices=('detailed', 'compact'), default='detailed')
    parser.add_argument('--resolution', type=int, choices=(256, 384, 512),
                        help='Tracing resolution. Defaults to 512 detailed or 256 compact.')
    args = parser.parse_args()
    detail = args.mode == 'detailed'
    size = args.resolution or (512 if detail else 256)
    start = time.perf_counter()
    try:
        with args.source.open('rb') as handle:
            raw = handle.read(8 * 1024**2 + 1)
        if len(raw) > 8 * 1024**2:
            raise ValueError('PNG exceeds 8 MiB.')
        with Image.open(BytesIO(raw), formats=('PNG',)) as original:
            if original.width * original.height > 16_000_000 or original.n_frames != 1:
                raise ValueError('Use a single-frame PNG of at most 16 megapixels.')
            source = original.convert('RGBA')
        low, high = source.getchannel('A').getextrema()
        if low >= 126 or high < 126:
            raise ValueError('Use a PNG with a visible subject and a transparent background.')
        geometry, shapes, tolerance, tiny, bounds = make_geometry(source, size, detail)
        draft = {
            'schemaVersion': 'portrait-draft/1.0.0',
            'sourceSha256': sha256(raw).hexdigest(),
            'alphaBounds': bounds,
            'trace': {'mode': args.mode, 'resolution': size, 'tolerance': tolerance,
                      'minimumArea': tiny, 'engine': 'potracelib 1.16'},
            **geometry,
        }
        encoded = json.dumps(draft, separators=(',', ':'))
        with args.output.open('x', encoding='utf-8') as handle:
            handle.write(encoded)
    except (OSError, ValueError, RuntimeError, Image.DecompressionBombError) as error:
        parser.exit(1, f'Trace failed: {error}\n')
    print(json.dumps({'shapes': shapes, 'palette': len(geometry['palette']), 'draftBytes': len(encoded),
                      'traceSeconds': round(time.perf_counter() - start, 3)}))


if __name__ == '__main__':
    sys.exit(main())
