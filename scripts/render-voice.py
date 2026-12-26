"""Records missing lines with the same Kokoro Heart voice as Phonics Word Cards.

  node scripts/missing-voice.mjs > missing.json
  python scripts/render-voice.py missing.json --model kokoro-q8.onnx --out voice

A line it cannot say well is skipped. The page then uses the device's own voice for it.
"""
import argparse, hashlib, json, os, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

DATA = Path(__file__).resolve().parent / "voice"
MODEL_SHA = "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478"
RATE, STYLE = 24000, 256
DURATIONS = b"/encoder/Clip_output_0"
state = {}


def field(number, body):
    assert len(body) < 128
    return bytes([number << 3 | 2, len(body)]) + body


def with_lengths(model):
    """Turns the model's own sound lengths into an input, so only the words are slowed. From phonics-word-cards."""
    planned = DURATIONS.replace(b"Clip", b"Plan")
    assert model.count(field(2, DURATIONS)) == 1
    model = model.replace(field(2, DURATIONS), field(2, planned))
    numbers = field(2, field(1, bytes([1 << 3, 1])))
    return model + field(7, field(11, field(1, DURATIONS) + numbers)) + field(7, field(12, field(1, planned)))


def setup(model, threads):
    import numpy as np
    import onnxruntime as ort
    from misaki import en, espeak
    options = ort.SessionOptions()
    options.intra_op_num_threads = threads
    state["np"] = np
    state["voice"] = ort.InferenceSession(with_lengths(Path(model).read_bytes()), options, providers=["CPUExecutionProvider"])
    state["vocab"] = json.loads((DATA / "kokoro-vocab.json").read_text("utf-8"))["vocab"]
    state["styles"] = np.fromfile(DATA / "heart.bin", dtype="<f4")
    # Names that are not in the dictionary still get said.
    state["phones"] = en.G2P(trf=False, british=False, fallback=espeak.EspeakFallback(british=False))


def record(job):
    import lameenc
    np = state["np"]
    phones, _ = state["phones"](job["text"])
    if "\u2753" in phones or any(phone not in state["vocab"] for phone in phones) or not 0 < len(phones) < 500:
        return f"skipped: {job['text']} ({phones})"
    offset = len(phones) * STYLE
    given, planned = DURATIONS.decode(), DURATIONS.decode().replace("Clip", "Plan")
    inputs = {
        "input_ids": np.array([[0, *(state["vocab"][phone] for phone in phones), 0]], dtype=np.int64),
        "style": state["styles"][offset:offset + STYLE].reshape(1, STYLE),
        "speed": np.array([job["speed"]], dtype=np.float32),
    }
    ones = np.ones((1, inputs["input_ids"].size), dtype=np.float32)
    plan = lambda speed: state["voice"].run([planned], {**inputs, "speed": np.array([speed], dtype=np.float32), given: ones})[0].copy()
    lengths = plan(job["speed"])
    lengths[0, 0] = plan(1.0)[0, 0]  # A stretched lead-in adds a stray vowel.
    sound = state["voice"].run(["waveform"], {**inputs, given: lengths})[0].ravel()
    peak = float(np.abs(sound).max())
    if not 0.02 < peak or len(sound) < RATE * 0.3:
        return f"skipped, no sound: {job['text']}"
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(32)
    encoder.set_in_sample_rate(RATE)
    encoder.set_channels(1)
    encoder.set_quality(2)
    encoder.silence()
    data = encoder.encode((sound * min(0.89 / peak, 3) * 32767).astype("<i2").tobytes()) + encoder.flush()
    target = Path(job["out"]) / f"{job['name']}.mp3"
    target.with_suffix(".part").write_bytes(data)
    target.with_suffix(".part").replace(target)
    return None


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    args = argparse.ArgumentParser()
    args.add_argument("list")
    args.add_argument("--model", required=True)
    args.add_argument("--out", required=True)
    args.add_argument("--workers", type=int, default=1)
    args = args.parse_args()
    if hashlib.sha256(Path(args.model).read_bytes()).hexdigest() != MODEL_SHA:
        sys.exit("The voice model is not the expected file.")
    Path(args.out).mkdir(parents=True, exist_ok=True)
    jobs = [{**job, "out": args.out} for job in json.loads(Path(args.list).read_text("utf-8"))]
    # Many small workers beat 1 big one: 8 at 1 thread do 2 lines a second, 1 at 8 threads does fewer than 1.
    threads = max(1, (os.cpu_count() or 2) // 2 // args.workers)
    done = 0
    with ProcessPoolExecutor(args.workers, initializer=setup, initargs=(args.model, threads)) as pool:
        for problem in pool.map(record, jobs, chunksize=4):
            if problem:
                print(problem, flush=True)
            else:
                done += 1
    print(f"Recorded {done} of {len(jobs)} lines.")


if __name__ == "__main__":
    main()
