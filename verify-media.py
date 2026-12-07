"""Verify the published audio, caption timing, hashes, and speech signal."""
from hashlib import sha256
import json
import re
from pathlib import Path
import subprocess
from audio_checks import (RATE, decoded_pcm, samples_from, rms, check_clip_duration,
                          check_sentence_tail)

ROOT = Path(__file__).resolve().parent


def run(*args):
    return subprocess.check_output(args)

def millis(timestamp):
    hours,minutes,seconds = timestamp.split(":")
    return int(hours)*3600000 + int(minutes)*60000 + round(float(seconds)*1000)

def check(lang):
    timing = json.loads((ROOT / "authoring" / f"timing-{lang}.json").read_text(encoding="utf-8"))
    audio = ROOT / "media" / f"{lang}.m4a"
    data_text = (ROOT / "js" / f"data-{lang}.mjs").read_text(encoding="utf-8")
    data = json.loads(data_text.strip().removeprefix("export default ").removesuffix(";"))
    digest = sha256(audio.read_bytes()).hexdigest()
    assert timing["audioSha256"] == digest == data["audioSha256"]
    probe = json.loads(run("ffprobe","-v","error","-show_streams","-show_format","-of","json",str(audio)))
    stream, = probe["streams"]
    assert stream["codec_name"] == "aac" and stream["channels"] == 1 and int(stream["sample_rate"]) == RATE
    assert abs(float(probe["format"]["duration"]) - timing["duration"]) < .025
    samples = samples_from(decoded_pcm(audio))
    raw_clips, sentence_checks = {}, []
    observations, parts = [], []
    previous = 0.0
    vtt = (ROOT / "media" / f"{lang}.vtt").read_text(encoding="utf-8")
    vtt_times = [(millis(start),millis(end)) for start,end in
                 re.findall(r"([\d:.]+) --> ([\d:.]+)",vtt)]
    assert vtt_times == [(round(c["start"]*1000),round(c["end"]*1000)) for c in data["captions"]]
    gaps = [next_start-prev_end for (_,prev_end),(next_start,_) in zip(vtt_times,vtt_times[1:])]
    if lang == "en":
        assert len(gaps)>0 and min(gaps)>=250
    for item in timing["utterances"]:
        assert previous <= item["speechStart"] <= item["anchor"] <= item["speechEnd"]
        captions = [c for c in data["captions"] if c["id"].startswith(item["id"]+"-")]
        assert captions and abs(item["speechStart"] - captions[0]["start"]) < .001
        assert abs(item["speechEnd"] - captions[-1]["end"]) < .001
        assert all(c["text"] in vtt for c in captions)
        for caption,part in zip(captions,item["parts"],strict=True):
            assert part["clipStart"] <= part["speechStart"] == caption["start"] < part["speechEnd"] == caption["end"] <= part["clipEnd"]+.025
            clip = ROOT / part["clip"]
            if clip not in raw_clips:
                assert sha256(clip.read_bytes()).hexdigest() == part["sha256"]
                raw = samples_from(decoded_pcm(clip))
                words = json.loads(clip.with_suffix(".json").read_text(encoding="utf-8"))
                duration = check_clip_duration(raw, words, part["clip"])
                raw_clips[clip] = (raw, duration)
            raw, duration = raw_clips[clip]
            first, last = part["speechStart"], part["wordEnd"]
            base = part["wordTimeBase"]
            raw_tail = check_sentence_tail(raw, first-base, last-base, part["clip"])
            final_tail = check_sentence_tail(samples, first, last, f"{lang} {caption['id']} assembled")
            clip_wave=samples[round(part["speechStart"]*RATE):round(part["speechEnd"]*RATE)]
            assert rms(clip_wave)>.008
            sentence_checks.append({"id":caption["id"],"start":first,"wordEnd":last,
                                    "lastWordInClipSeconds":last-base,"decodedClipSeconds":duration,
                                    "rawTailRms":round(raw_tail,6),"assembledTailRms":round(final_tail,6)})
            parts.append(part)
        previous = item["speechEnd"]
        waveform = samples[round(item["speechStart"]*RATE):round(item["speechEnd"]*RATE)]
        level = rms(waveform)
        peak = max(abs(n) for n in waveform) / 32768
        assert level > .012 and peak > .05
        observations.append({"id":item["id"],"rms":round(level,5),"peak":round(peak,5),
                             "boundaryCount":item["wordBoundaries"]})
    silence_intervals=[]
    if lang == "en":
        for left,right in zip(parts,parts[1:]):
            gap = right["clipStart"]-left["clipEnd"]
            assert gap>=.279
            middle=(left["clipEnd"]+right["clipStart"])/2
            near_silent=rms(samples[round((middle-.1)*RATE):round((middle+.1)*RATE)])
            assert near_silent < .004
            silence_intervals.append(gap)
    return {"voice":timing["voice"],"rate":timing["rate"],"codec":stream["codec_name"],
            "decodedDuration":len(samples)/RATE,"duration":timing["duration"],"sha256":digest,
            "clips":len({part["clip"] for part in parts}),"minVttGapMs":min(gaps),
            "verifiedSilentJoins":len(silence_intervals),
            "captions":len(data["captions"]),"utterances":observations,"sentenceChecks":sentence_checks}


if __name__ == "__main__":
    report = {lang:check(lang) for lang in ("zh","en")}
    output = ROOT / "evidence" / "v3.1"
    output.mkdir(parents=True,exist_ok=True)
    (output / "media.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    for lang, result in report.items():
        print(lang,result["voice"],result["duration"],len(result["utterances"]),"utterances")
