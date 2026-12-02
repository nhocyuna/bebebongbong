"""Create encrypted, silent slideshow copies of the catalog videos."""
import subprocess
import tempfile
from pathlib import Path

import imageio_ffmpeg
import server
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import secrets


def prepare():
    cipher = AESGCM(server.KEY_FILE.read_bytes())
    for item in server.catalog():
        if item["kind"] != "video":
            continue
        ident = item["id"]
        dest = server.VAULT / (ident + ".blur67.enc")
        if dest.exists():
            continue
        packed = (server.VAULT / (ident + ".enc")).read_bytes()
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "input.mp4"
            source.write_bytes(cipher.decrypt(packed[:12], packed[12:], ident.encode()))
            movie = subprocess.check_output([
                imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(source),
                "-map", "0:v:0", "-an", "-vf",
                "fps=20,scale=480:480:force_original_aspect_ratio=decrease:force_divisible_by=2,gblur=sigma=16:steps=3",
                "-threads", "2", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                "-movflags", "frag_keyframe+empty_moov", "-f", "mp4", "pipe:1"])
        nonce = secrets.token_bytes(12)
        temporary = dest.with_suffix(".part")
        temporary.write_bytes(nonce + cipher.encrypt(nonce, movie, (ident + ":blur67").encode()))
        temporary.replace(dest)
        print(ident, flush=True)


if __name__ == "__main__":
    prepare()
