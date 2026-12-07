"""Check measured speech against decoded audio, including sentence endings."""
from array import array
from math import sqrt
import subprocess

RATE = 24000
TAIL_SECONDS = .4
MIN_TAIL_RMS = .004
MAX_END_SHORTFALL = .05


def decoded_pcm(source):
    path = "pipe:0" if isinstance(source, (bytes, bytearray)) else str(source)
    input_data = bytes(source) if path == "pipe:0" else None
    return subprocess.run(
        ["ffmpeg", "-v", "error", "-xerror", "-i", path, "-ar", str(RATE),
         "-ac", "1", "-f", "s16le", "-"],
        input=input_data, stdout=subprocess.PIPE, check=True,
    ).stdout


def samples_from(pcm):
    samples = array("h")
    samples.frombytes(pcm)
    return samples


def rms(samples):
    return sqrt(sum(n*n for n in samples)/len(samples))/32768 if samples else 0.0


def speech_bounds(words, start=0):
    first = start + words[0]["offset"] / 1e7
    last = start + (words[-1]["offset"] + words[-1]["duration"]) / 1e7
    return first, last


def check_clip_duration(samples, words, label):
    duration = len(samples) / RATE
    _, end = speech_bounds(words)
    if duration < end - MAX_END_SHORTFALL:
        raise ValueError(f"{label}: decoded {duration:.3f}s, last word ends at {end:.3f}s "
                         f"(short by {end-duration:.3f}s)")
    return duration


def check_sentence_tail(samples, start, end, label):
    left = max(0, round(max(start,end-TAIL_SECONDS)*RATE))
    right = round(end*RATE)
    # Missing PCM is included as silence in the denominator.
    span = samples[left:right]
    level = rms(span) * sqrt(len(span)/max(1,right-left))
    if level <= MIN_TAIL_RMS:
        raise ValueError(f"{label}: final {TAIL_SECONDS:.1f}s speech window RMS {level:.6f} "
                         f"must exceed {MIN_TAIL_RMS:.3f}")
    return level
