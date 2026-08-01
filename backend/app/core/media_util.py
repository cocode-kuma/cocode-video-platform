"""媒体工具：WAV 时长解析等。"""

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
