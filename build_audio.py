"""Synthesize static tracks and map each action to a measured spoken phrase."""
import argparse
import asyncio
import hashlib
import json
import re
import subprocess
import tempfile
import wave
from array import array
from pathlib import Path
from audio_checks import (RATE, MAX_END_SHORTFALL, decoded_pcm, samples_from, speech_bounds,
                          check_clip_duration, check_sentence_tail)

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "authoring"
VOICES = {"zh": "zh-CN-XiaoyiNeural", "en": "en-GB-SoniaNeural"}
SCENE_TAIL = 0.41
ENGLISH_GAP = 0.28
PLAYER = {
    "zh": {
        "play": "播放", "pause": "暂停", "holdPlay": "暂停计时", "mute": "静音",
        "unmute": "取消静音", "trialIdle": "", "playFail": "无法开始播放。请再按一次播放。",
        "audioError": "音轨加载失败。请确认本地课件服务仍在运行。",
        "question": {"held": "思考计时已暂停", "seekNote": "已定位",
                     "thinking": "秒后揭晓", "explanationPrefix": "", "explanationSuffix": " 秒后继续"},
    },
    "en": {
        "play": "Play", "pause": "Pause", "holdPlay": "Pause timer", "mute": "Mute",
        "unmute": "Unmute", "trialIdle": "", "playFail": "Playback could not start. Try pressing Play again.",
        "audioError": "The audio track could not load. Check that the local lesson server is running.",
        "question": {"held": "Timer paused", "seekNote": "Seek complete",
                     "thinking": "s until reveal", "explanationPrefix": "Continuing in ", "explanationSuffix": " s"},
    },
}


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def normalized(value):
    return re.sub(r"[^\w]+", "", value.casefold())


def phrase_offset(cue, words):
    chars, offsets = [], []
    for word in words:
        text = normalized(word["text"])
        chars.append(text)
        offsets.extend([word["offset"] / 1e7] * len(text))
    location = "".join(chars).find(normalized(cue))
    if location == -1:
        raise ValueError(f"No measured boundary for {cue!r} in {words}")
    return offsets[location]


def split_boundaries(texts, words):
    cursor = 0
    for text in texts:
        expected = normalized(text)
        piece, group = "", []
        while len(piece) < len(expected) and cursor < len(words):
            word = words[cursor]
            cursor += 1
            group.append(word)
            piece += normalized(word["text"])
        if not group or piece != expected:
            raise ValueError(f"Boundary mismatch for {text!r}: {piece!r} != {expected!r}")
        yield group
    if any(normalized(word["text"]) for word in words[cursor:]):
        raise ValueError("Unused spoken word boundaries")


def sentences(text):
    return [part for part in re.split(r"(?<=[。？！])\s*|(?<=[.?!])\s+", text.strip()) if normalized(part)]


def clip_requests(lang, beat):
    if lang == "zh":
        return [(beat["id"],beat["narration"][lang])]
    return [(f"{unit['id']}-{i}",text) for unit in beat["utterances"]
            for i,text in enumerate(sentences(unit[lang]["speechText"]),1)]


def validate_voice(pcm, words, script, label):
    if not pcm or not words:
        raise ValueError(f"{label}: empty voice data or word boundaries")
    signal = samples_from(pcm)
    check_clip_duration(signal, words, label)
    for i, group in enumerate(split_boundaries(sentences(script), words), 1):
        check_sentence_tail(signal, *speech_bounds(group), f"{label}, sentence {i}")
    return pcm


async def voice_clip(lang, clip_id, script, limit, offline):
    voice = VOICES[lang]
    key = digest(f"{voice}\n+0%\nWordBoundary\n{script}".encode())[:14]
    prefix = SOURCE / "clips" / lang / f"{clip_id}-{key}"
    media, metadata = prefix.with_suffix(".mp3"), prefix.with_suffix(".json")
    if media.exists() and metadata.exists():
        try:
            words = json.loads(metadata.read_text(encoding="utf-8"))
            return media, words, validate_voice(decoded_pcm(media), words, script, str(media))
        except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
            if offline:
                raise ValueError(f"Invalid cached voice in offline mode: {error}") from error
            print(f"Rebuilding damaged cache: {error}", flush=True)
    if offline:
        raise RuntimeError(f"Missing cached clip {prefix.name}")
    import edge_tts
    prefix.parent.mkdir(parents=True, exist_ok=True)
    async with limit:
        for attempt in range(3):
            try:
                response = edge_tts.Communicate(script, voice, boundary="WordBoundary")
                data, words = bytearray(), []
                async for event in response.stream():
                    if event["type"] == "audio":
                        data.extend(event["data"])
                    elif event["type"] == "WordBoundary":
                        words.append(event)
                pcm = validate_voice(decoded_pcm(data), words, script, f"{lang} {clip_id}")
                media.write_bytes(data)
                dump(metadata, words)
                print(f"{lang} {clip_id} {len(words)} boundaries", flush=True)
                return media, words, pcm
            except Exception:
                if attempt == 2:
                    raise
                await asyncio.sleep(1.5 * (attempt + 1))


def ffmpeg(*args):
    return subprocess.run(["ffmpeg", "-v", "error", *map(str, args)], check=True, stdout=subprocess.PIPE).stdout


def clip_window(pcm,words,lang):
    """Keep measured speech and nearby audible tails; drop service padding."""
    first,last = (round(t*RATE) for t in speech_bounds(words,0))
    n = len(pcm)//2
    if lang!="en":
        return 0,n
    signal = array("h")
    signal.frombytes(pcm)
    threshold = 160
    first_signal = next((i for i,v in enumerate(signal) if abs(v)>=threshold),first)
    last_signal = next((n-i for i,v in enumerate(reversed(signal)) if abs(v)>=threshold),last)
    start=max(0,min(first,first_signal)-round(.04*RATE))
    end=min(n,max(last,last_signal)+round(.045*RATE))
    return start,end


def vtt_time(time):
    ms = round(time * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}.{ms % 1000:03}"


async def make_language(lang, plan, limit, offline):
    beats = plan["beats"]
    clips = iter(await asyncio.gather(*(voice_clip(lang,*request,limit,offline)
                 for beat in beats for request in clip_requests(lang,beat))))
    scenes, captions, timing, sections = [], [], [], []
    frames = 0
    with tempfile.TemporaryDirectory(dir=ROOT / "media") as temp:
        buffer = Path(temp) / "track.wav"
        with wave.open(str(buffer), "wb") as wav:
            wav.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            def append(media,words,pcm,gap):
                nonlocal frames
                trim,end = clip_window(pcm,words,lang)
                start = frames/RATE
                material=pcm[2*trim:2*end]
                n=end-trim
                wav.writeframesraw(material+bytes(2*round(gap*RATE)))
                frames += n+round(gap*RATE)
                path = media.relative_to(ROOT).as_posix()
                return {"clip":path,"sha256":digest(media.read_bytes()),"clipStart":start,
                        "clipEnd":start+n/RATE,"wordTimeBase":start-trim/RATE}

            for chapter, beat in enumerate(beats, 1):
                assert beat["narration"][lang] == " ".join(line[lang]["speechText"] for line in beat["utterances"])
                scene = {"key": beat["id"], "chapter": chapter, "title": beat["chapter"][lang],
                         "start": frames / RATE, "cues": {}, "params": {"allowTrial": True}}
                if "question" in beat["interaction"]:
                    scene["question"] = beat["interaction"]["question"][lang]
                units = beat["utterances"]
                if lang == "zh":
                    media, words, pcm = next(clips)
                    source = append(media,words,pcm,SCENE_TAIL)
                    groups = split_boundaries([unit[lang]["speechText"] for unit in units],words)
                for i,utterance in enumerate(units):
                    entry = utterance[lang]
                    captions_for_unit = sentences(entry["displayText"])
                    timed_groups = []
                    if lang == "zh":
                        timed_groups = [(group,source) for group in split_boundaries(captions_for_unit,next(groups))]
                    else:
                        spoken = sentences(entry["speechText"])
                        assert len(captions_for_unit)==len(spoken)
                        for j,text in enumerate(spoken):
                            media, group, pcm = next(clips)
                            group, = split_boundaries([text],group)
                            gap = SCENE_TAIL if i==len(units)-1 and j==len(spoken)-1 else ENGLISH_GAP
                            timed_groups.append((group,append(media,group,pcm,gap)))
                    parts=[]
                    for index, (caption,(group,part)) in enumerate(zip(captions_for_unit,timed_groups,strict=True),1):
                        a, word_end = speech_bounds(group,part["wordTimeBase"])
                        b = min(word_end,part["clipEnd"])
                        if not part["clipStart"] <= a < b or word_end-b > MAX_END_SHORTFALL+.001:
                            raise ValueError(f"Sentence timing out of range: {part['clip']}, {utterance['id']}-{index}")
                        captions.append({"id": f"{utterance['id']}-{index}", "start": a, "end": b,
                                         "text": caption})
                        parts.append({**part,"speechStart":a,"speechEnd":b,"wordEnd":word_end,"wordBoundaries":len(group)})
                    def locate(phrase):
                        for group, part in timed_groups:
                            try:
                                return part["wordTimeBase"]+phrase_offset(phrase,group)
                            except ValueError:
                                continue
                        raise ValueError(f"{lang} {utterance['id']}: missing cue {phrase!r}")
                    first,last = parts[0]["speechStart"],parts[-1]["speechEnd"]
                    anchor = locate(entry["cue"])
                    markers = {key:locate(phrase) for key,phrase in entry.get("marks",{}).items()}
                    scene["cues"][utterance["id"]] = {"start":anchor,"end":last,"marks":markers}
                    timing.append({"id": utterance["id"], "speech": entry["speechText"], "cue": entry["cue"],
                                   "speechStart":first,"speechEnd":last,"anchor":anchor,"marks":markers,
                                   "parts":parts,"wordBoundaries":sum(part["wordBoundaries"] for part in parts)})
                if lang == "zh":
                    next(groups,None)
                scene["end"] = frames / RATE
                scenes.append(scene)
                sections.append({"id": chapter, "title": beat["chapter"][lang]})
        audio = ROOT / "media" / f"{lang}.m4a"
        temp_audio = Path(temp) / audio.name
        ffmpeg("-i", buffer, "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", temp_audio)
        temp_audio.replace(audio)
    duration = frames / RATE
    sha = digest(audio.read_bytes())
    data = {"id": "cts-lesson05", "lang": lang, "duration": duration, "audioSha256": sha,
            "title": "均值中位数法" if lang == "zh" else "Method of Means and Medians",
            "scenes": scenes, "chapters": sections, "captions": captions, "ui": PLAYER[lang]}
    (ROOT / "js" / f"data-{lang}.mjs").write_text(
        "export default " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8"
    )
    cues = (f"{c['id']}\n{vtt_time(c['start'])} --> {vtt_time(c['end'])}\n{c['text']}\n" for c in captions)
    (ROOT / "media" / f"{lang}.vtt").write_text("WEBVTT\n\n" + "\n".join(cues), encoding="utf-8")
    dump(SOURCE / f"timing-{lang}.json", {"voice": VOICES[lang], "rate": "+0%", "duration": duration,
                                          "audioSha256": sha, "scenes": scenes, "utterances": timing})
    print(f"{lang} assembled {duration:.3f} seconds", flush=True)


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    plan = json.loads((SOURCE / "lesson-design.json").read_text(encoding="utf-8-sig"))
    limit = asyncio.Semaphore(2)
    for lang in VOICES:
        await make_language(lang, plan, limit, args.offline)


if __name__ == "__main__":
    asyncio.run(main())
