"""CPU image/text encoding and v2 int8 quantization."""
import hashlib
import os
from itertools import islice
from random import Random

import numpy as np

from ._upstream import unit_vector
from .labeling import PROMPTS

DIM = 768
MODEL_ID = "Marqo/marqo-fashionSigLIP"
MODEL_REVISION = "c56244cc94f92419e8369fa71efdaf403b124ce8"
FIXTURE_ID = "atelier-fixture-vectors"
TOKENIZER_ID = "timm/ViT-B-16-SigLIP"
TOKENIZER_REVISION = "41f575766f40e752fdd1383e9565b7f02388c1c4"


class FashionEncoder:
    def __init__(self, *, local_files_only=False):
        print(f"Loading {MODEL_ID} on CPU", flush=True)
        import torch
        import open_clip
        import open_clip.tokenizer
        from huggingface_hub import hf_hub_download, snapshot_download
        from tokenizers import Tokenizer

        self.torch = torch
        torch.set_num_threads(min(8, os.cpu_count() or 1))
        model_dir = snapshot_download(
            MODEL_ID, revision=MODEL_REVISION,
            allow_patterns=["open_clip_config.json", "open_clip_model.safetensors"],
            local_files_only=local_files_only,
        )
        self.model, self.preprocess = open_clip.create_model_from_pretrained(f"local-dir:{model_dir}")
        self.model = self.model.cpu().eval()
        self.scale = float(self.model.logit_scale.detach().exp().clamp(max=100).item())
        path = hf_hub_download(TOKENIZER_ID, "tokenizer.json", revision=TOKENIZER_REVISION,
                               local_files_only=local_files_only)
        tokenizer = Tokenizer.from_file(path)
        length = self.model.text.context_length
        tokenizer.enable_truncation(max_length=length)
        tokenizer.enable_padding(length=length, direction="right", pad_id=tokenizer.token_to_id("</s>"), pad_token="</s>")
        clean = open_clip.tokenizer.get_clean_fn("canonicalize")
        self.prototypes = {}
        with torch.inference_mode():
            for field, entries in PROMPTS.items():
                as_text = [clean(prompt) for group in entries.values() for prompt in group]
                tokens = torch.tensor([entry.ids for entry in tokenizer.encode_batch(as_text)], dtype=torch.long)
                pooled = []
                for chunk in tokens.split(16):
                    pooled.append(torch.nn.functional.normalize(self.model.encode_text(chunk).float()))
                vectors = torch.cat(pooled).reshape(len(entries), 2, -1).mean(dim=1)
                self.prototypes[field] = torch.nn.functional.normalize(vectors).numpy()

    def encode(self, entries):
        torch = self.torch
        with torch.inference_mode():
            batch = torch.stack([self.preprocess(image) for _, image in entries])
            matrix = torch.nn.functional.normalize(self.model.encode_image(batch).float()).numpy()
        if matrix.shape != (len(entries), DIM):
            raise ValueError(f"Unexpected model output dimension: {matrix.shape}")
        return matrix


class FixtureEncoder:
    prototypes = {}
    scale = 1.0

    def encode(self, entries):
        vectors = []
        for row, _ in entries:
            seed = int.from_bytes(hashlib.sha256(row["id"].encode()).digest()[:8], "big")
            vector = np.random.default_rng(seed).standard_normal(DIM)
            vectors.append(unit_vector(vector))
        return np.asarray(vectors, dtype=np.float32)


def batched(iterable, size):
    stream = iter(iterable)
    while batch := list(islice(stream, size)):
        yield batch


def quantize(vector):
    normalized = unit_vector(vector)
    if normalized is None or normalized.shape != (DIM,):
        raise ValueError("Invalid input vector")
    return np.rint(normalized * 127).astype(np.int8)


def quantization_audit(original, quantized):
    if len(original) < 2:
        return {"pairs": 0, "max": 0.0, "mean": 0.0, "p95": 0.0}
    rng = Random(146)
    total = min(200, len(original) * (len(original) - 1) // 2)
    pairs = set()
    while len(pairs) < total:
        pairs.add(tuple(sorted(rng.sample(range(len(original)), 2))))
    indices = np.asarray(sorted(pairs))
    i, j = indices.T
    f = np.asarray(original, dtype=np.float32)
    q = np.asarray(quantized, dtype=np.int32)
    distance = np.abs(np.sum(f[i] * f[j], axis=1) - np.sum(q[i] * q[j], axis=1) / 127**2)
    return {
        "pairs": total, "max": float(distance.max()), "mean": float(distance.mean()),
        "p95": float(np.percentile(distance, 95)),
    }


def accepts_quantization(audit):
    return audit["p95"] < 0.01 and audit["max"] < 0.02
