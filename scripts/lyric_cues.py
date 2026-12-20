"""Offline Soundroom line cue estimator. Requires node, ffmpeg, numpy, scipy.

Native times are authoritative. vocal-lines.json stores the offline matches
between the recording and the supplied lyric sheet. The remaining takes
use the verified beat grid or a coarse estimate. Run from any directory
to rebuild docs/cues.js. A missing line stays available in the full text.
"""
import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"

from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
import re
import subprocess

import numpy as np
from scipy.fft import rfft
from scipy.ndimage import gaussian_filter1d, uniform_filter1d, maximum_filter1d

ROOT = Path(__file__).resolve().parents[1]
RATE = 8000
FPS = 25


def catalogue():
    js = """global.window = global
    for (const n of ['music', 'dance', 'ring', 'night', 'party', 'street', 'tape', 'snow', 'star']) require('./docs/' + n + '.js')
    console.log(JSON.stringify([...SONGS,...PARTY_SONGS,...STREET_SONGS,...TAPE_SONGS,...SNOW_SONGS,...STAR_SONGS]))"""
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))


def audio(url):
    pcm = subprocess.check_output([
        'ffmpeg', '-nostdin', '-loglevel', 'error', '-threads', '1', '-i',
        str(ROOT / 'docs' / url), '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'
    ])
    return np.frombuffer(pcm, np.float32).reshape(-1, 2)


def norm(x):
    return np.clip((x - np.median(x)) / (x.std() + 1e-7), -3, 3)


def features(pcm):
    # Accent center-panned voices over stereo backing and sustained tones.
    hop = RATE // FPS
    win = np.hanning(hop * 2).astype(np.float32)
    def spectrum(x):
        frames = np.lib.stride_tricks.sliding_window_view(np.pad(x, hop), len(win))[::hop]
        return np.abs(rfft(frames * win, axis=1)[:, 10:290])

    mid = spectrum(pcm[:, 0] + pcm[:, 1])
    side = spectrum(pcm[:, 0] - pcm[:, 1])
    clean = np.maximum(mid - 1.15 * side, mid * .12)
    clean -= np.minimum(clean * .84, uniform_filter1d(clean, FPS * 3, axis=0) * .72)
    # Suppress narrow drum transients. Retain the sustained vowels immediately
    # following consonants to identify phrase starts after a brief breath.
    bands = (clean ** 1.6).reshape(len(mid), 40, 7).sum(axis=2)
    energy = np.log(bands[:, 2:32].sum(axis=1) + .0001)
    energy = np.maximum(energy, np.percentile(energy, 85) - 6)
    voice = norm(gaussian_filter1d(energy, 1.1))
    ahead = uniform_filter1d(voice, 6, origin=-3)
    behind = uniform_filter1d(voice, 6, origin=2)
    onsets = norm(ahead - behind)
    strength = norm(uniform_filter1d(voice, 18, origin=-9))
    # Use a log spectral profile for coarse phrase matching.
    profile = np.log(bands + .04 * np.median(bands) + 1e-8)
    profile -= profile.mean(axis=1, keepdims=True)
    profile -= profile.mean(axis=0)
    profile /= np.linalg.norm(profile, axis=1, keepdims=True) + 1e-6
    return voice, onsets, strength, profile


def repeated_lines(words):
    best = (0, 0, 0)
    for i in range(len(words)):
        for j in range(i + max(4, len(words) // 4), len(words)):
            n = 0
            while j+n < len(words) and words[i+n] == words[j+n]:
                n += 1
            if n > best[0]:
                best = (n, i, j)
    return best


def chorus_anchors(words, stamps, profile, hook, span):
    # Search the expected two chorus regions for a matching run of spectra.
    n, a, b = repeated_lines(words)
    if n < 3:
        return {}
    dt = np.median(np.diff(stamps))
    window = min(stamps[a+n] - stamps[a], n*dt, span or 30) * .82
    stride = 4
    hz = FPS / stride
    f = uniform_filter1d(profile, stride, axis=0)[::stride]
    f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-6
    width = max(8, round(window * hz))
    r = min(12, dt * 3.7)
    def region(i):
        return np.arange(max(0, round((stamps[i]-r)*hz)),
                         min(len(f)-width, round((stamps[i]+r)*hz)))
    x, y = region(a), region(b)
    if not len(x) or not len(y):
        return {}
    sim = np.zeros((len(x), len(y)))
    for k in range(width):
        sim += f[x+k] @ f[y+k].T
    sim /= width
    # Preview offsets occasionally mark a solo or verse. They are only a
    # weak tie-breaker when the recording also supports a chorus match.
    score = sim - .035 * (((x[:, None]/hz-stamps[a])/r)**2 + ((y/hz-stamps[b])/r)**2)
    if hook:
        score += .016 * (np.exp(-((x[:, None]/hz-hook)/1.4)**2) + np.exp(-((y/hz-hook)/1.4)**2))
    score[(y[None, :] - x[:, None]) < width] = -10
    i, j = np.unravel_index(np.argmax(score), score.shape)
    if sim[i, j] < max(.22, np.median(sim) + .10) or score[i, j] < 0:
        return {}
    weight = min(.92, sim[i, j]*1.55)
    return {a: (x[i]/hz, weight), b: (y[j]/hz, weight)}


def syllables(line):
    return max(1, sum(ord(c) >= 0x3000 and c.isalnum() for c in line) +
               len(re.findall('[aeiouy]+', line.lower())) + .55*len(re.findall(r'\d+', line)))


def estimate(pcm, duration, words, breaks, hook, span):
    voice, peaks, strength, profile = features(pcm)
    count = len(words)
    dt = duration / count
    t = np.arange(len(peaks)) / FPS
    # Constrain the first and final cues to audible regions of the file.
    voiced = np.where(voice > -.45)[0]
    first, last = t[voiced[0]], t[voiced[-1]]
    begin = max(0, first - .12)
    end = min(duration-.15, last + .2)
    # Treat silences as less lyric-bearing time, leaving space for breaks.
    mass = np.cumsum(.30 + .70 / (1 + np.exp(-1.6*(voice+.72)))) / FPS
    length = np.array([syllables(w) for w in words], float)
    weight = np.clip((length/np.median(length))**(.33 if dt<3 else .55), .5, 1.8)
    weight[breaks] += .20
    pos = np.r_[0, weight.cumsum()]/weight.sum()
    start = begin + min(dt*.64, (end-begin)*.04)
    finish = end - min(dt*1.12, (end-begin)*.055)
    bounds = np.interp([start, finish], t, mass)
    stamps = np.interp(bounds[0] + pos*np.diff(bounds)[0], mass, t)
    anchors = chorus_anchors(words, stamps, profile, hook, span)
    if anchors:
        ids = [0, *anchors, count]
        nudges = [0, *[(target-stamps[i])*conf for i,(target,conf) in anchors.items()], 0]
        if ids[1] == 0:
            ids, nudges = ids[1:], nudges[1:]
        adjusted = stamps + np.interp(stamps, stamps[ids], nudges)
        if np.min(np.diff(adjusted)) > .3:
            stamps = adjusted
    # Select a monotone path through phrase onsets using a regularized
    # duration cost. This permits rubato, without placing lines on every beat.
    salience = .82*peaks + .32*strength + .12*voice
    hot = salience == maximum_filter1d(salience, 6)
    indices, links = [], []
    for i, target in enumerate(stamps[:-1]):
        radius = min(dt*2, 8)
        valid = (t >= max(begin-.12, target-radius)) & (t <= min(end-.18, target+radius))
        ix = np.where(valid & (hot | (np.arange(len(t)) % 6 == 0)))[0]
        assert ix.size
        score = salience[ix] - .60*((t[ix]-target)/dt)**2
        if i == 0:
            score -= .55*((t[ix]-begin)/dt)**2
        if i in anchors:
            score -= .8*((t[ix]-target)/dt)**2
        if i:
            lag = t[ix, None] - t[indices[-1]]
            expected = stamps[i] - stamps[i-1]
            cost = prev - 2.8*((lag-expected)/max(.8, expected))**2
            cost[lag < max(.32, expected*.30)] = -np.inf
            links.append(cost.argmax(axis=1))
            score += cost.max(axis=1)
        indices.append(ix)
        prev = score
    p = np.argmax(prev)
    result = []
    for i in range(count-1, -1, -1):
        result.append(max(0., t[indices[i][p]] - .035))
        if i:
            p = links[i-1][p]
    return result[::-1], bool(anchors)


def valid(array, version, duration):
    return (array and len(array) == len(version['lyrics']) and
            0 <= array[0] < duration and array[-1] < duration and
            all(a < b for a, b in zip(array, array[1:])))


def build(args):
    song, version = args
    url = version['url']
    pcm = audio(url)
    duration = min(version['len'], len(pcm)/RATE)
    lyrics = version['lyrics']
    ids = [i for i, line in enumerate(lyrics) if line[0].strip()]
    words = [lyrics[i][0] for i in ids]
    breaks = np.where(np.diff(ids) > 1)[0]
    grid = re.fullmatch(r'nn(\d+)', song['id'])
    if grid and 64 <= int(grid[1]) <= 144:
        # The electronic vocal arrangement has a 5.5 s introduction and
        # 5 s outro. Confirm the grid against the recorded preview offset.
        step = (round(duration)-10.5)/len(words)
        assert abs(song['hook'] - (5.5+10*step)) < .002, url
        times = 5.5 + step*np.arange(len(words))
        method = 'grid'
    else:
        times, repeated = estimate(pcm, duration, words, breaks, song.get('hook'), song.get('span'))
        method = 'acoustic+repeat' if repeated else 'acoustic'
    result = np.interp(range(len(lyrics)), ids, times).round(3).tolist()
    assert valid(result, version, duration), (url, result)
    return url, result, method, duration


def write_cues(mapping, jobs):
    # Vocal matches are tied to a particular take and original line order.
    # Their time slots for skipped lines and spacers are indexing aids only.
    aligned = json.loads((ROOT/'scripts'/'vocal-lines.json').read_text())
    versions = {v['url']: v for s, v in jobs}
    assert set(mapping) == set(versions)
    for url, meta in aligned.items():
        v = versions[url]
        starts = mapping[url] = meta.pop('times')
        assert valid(starts, v, v['len']), url
        actual = {i for i, row in enumerate(v['lyrics']) if any(row)}
        skip = set(meta['skip'])
        assert skip < actual and len(skip) == len(meta['skip']), url
        sung = sorted(actual - skip)
        for k, stop in meta['ends'].items():
            i = int(k)
            assert i in sung, (url, i)
            j = sung.index(i) + 1
            assert starts[i] < stop < (starts[sung[j]] if j < len(sung) else v['len']), (url, i)
    def table(rows):
        return '{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':'))
                                   for k,v in rows.items()) + '\n}'
    (ROOT/'docs'/'cues.js').write_text(
        '// Lyric times in seconds. Generated by scripts/lyric_cues.py.\n'
        'window.SR_CUES=' + table(mapping) + ';\n'
        'window.SR_ALIGNMENT=' + table(aligned) + ';\n')
    print('Timed versions:', len(mapping), 'Updated:', len(aligned),
          'Partial:', sum(bool(r['skip']) for r in aligned.values()))


if __name__ == '__main__':
    jobs = [(s, v) for s in catalogue() for v in s['versions']
            if v.get('lyrics') and not valid(v.get('times'), v, v['len'])]
    known = json.loads((ROOT/'scripts'/'vocal-lines.json').read_text())
    pending = [(s, v) for s, v in jobs if v['url'] not in known]
    with ProcessPoolExecutor(max_workers=4) as workers:
        tracks = list(workers.map(build, pending))
    mapping = {v['url']: None for s, v in jobs}
    mapping.update({url: times for url, times, _, _ in tracks})
    write_cues(mapping, jobs)
