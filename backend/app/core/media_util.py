"""媒体工具：WAV 时长解析和确定性语速处理。"""

import subprocess
import struct


def wav_duration(wav: bytes) -> float:
    """从 WAV 字节估算时长（秒）。"""
    try:
        if len(wav) < 44 or wav[:4] != b"RIFF":
            return 0.0
        sample_rate = struct.unpack("<I", wav[24:28])[0]
        channels = struct.unpack("<H", wav[22:24])[0]
        bits = struct.unpack("<H", wav[34:36])[0]
        data_size = len(wav) - 44
        idx = wav.find(b"data")
        if idx != -1 and idx + 8 <= len(wav):
            data_size = struct.unpack("<I", wav[idx + 4 : idx + 8])[0]
        if sample_rate <= 0 or channels <= 0 or bits <= 0:
            return 0.0
        return data_size / (sample_rate * channels * bits / 8)
    except (struct.error, IndexError):
        return 0.0


def retime_wav(wav: bytes, speed: float) -> bytes:
    """Apply the requested speech rate to WAV bytes without changing pitch."""
    speed = max(0.5, min(2.0, float(speed or 1.0)))
    if abs(speed - 1.0) <= 0.005:
        return wav
    result = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "wav", "-i", "pipe:0", "-filter:a", f"atempo={speed:.4f}", "-f", "wav", "pipe:1"],
        input=wav,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=120,
        check=False,
    )
    if result.returncode or not result.stdout.startswith(b"RIFF"):
        detail = result.stderr.decode("utf-8", errors="replace")[-500:]
        raise RuntimeError(f"配音语速处理失败：{detail or 'FFmpeg 未返回 WAV'}")
    return result.stdout
