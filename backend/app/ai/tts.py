"""TTS 语音合成：按页生成 WAV，用于配音与导出。"""

from app.ai.client import tts as _tts


def generate(text: str, voice: str = "mimo_default") -> bytes:
    """合成单段文本，返回 WAV 字节。"""
    return _tts(text, voice)
