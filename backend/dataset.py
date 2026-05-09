
from __future__ import annotations

import json
import random
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import torch
from PIL import Image
from torch.utils.data import Dataset, WeightedRandomSampler
from torchvision import transforms

try:
    import cv2
except Exception:
    cv2 = None


IMG_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)

FAKE_KEYWORDS = {
    "fake",
    "manipulated",
    "synthesis",
    "synthesized",
    "deepfake",
    "faceswap",
    "face2face",
    "neuraltextures",
}
REAL_KEYWORDS = {"real", "original", "youtube-real", "authentic"}


class AddGaussianNoise:
    def __init__(self, std: float = 0.03) -> None:
        self.std = std

    def __call__(self, tensor: torch.Tensor) -> torch.Tensor:
        return torch.clamp(tensor + torch.randn_like(tensor) * self.std, 0.0, 1.0)


@dataclass
class Sample:
    path: str
    label: int  # 0=Real, 1=Fake


class DeepfakeDataset(Dataset):
    def __init__(
        self,
        samples: list[Sample],
        train: bool,
        use_face_crop: bool = False,
    ) -> None:
        self.samples = samples
        self.train = train
        self.use_face_crop = use_face_crop

        if train:
            self.transform = transforms.Compose(
                [
                    transforms.Resize((224, 224)),
                    transforms.RandomHorizontalFlip(p=0.5),
                    transforms.RandomRotation(degrees=12),
                    transforms.ColorJitter(brightness=0.18, contrast=0.18),
                    transforms.ToTensor(),
                    AddGaussianNoise(std=0.02),
                    transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
                ]
            )
        else:
            self.transform = transforms.Compose(
                [
                    transforms.Resize((224, 224)),
                    transforms.ToTensor(),
                    transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
                ]
            )

        self.face_cascade = None
        if use_face_crop and cv2 is not None:
            self.face_cascade = cv2.CascadeClassifier(
                cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
            )

    def __len__(self) -> int:
        return len(self.samples)

    def _crop_face(self, img: Image.Image) -> Image.Image:
        if self.face_cascade is None:
            return img

        try:
            arr = cv2.cvtColor(np_from_pil(img), cv2.COLOR_RGB2GRAY)
            faces = self.face_cascade.detectMultiScale(
                arr,
                scaleFactor=1.1,
                minNeighbors=5,
                minSize=(40, 40),
            )
            if len(faces) == 0:
                return img

            x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
            m_x = int(w * 0.15)
            m_y = int(h * 0.2)
            x1 = max(0, x - m_x)
            y1 = max(0, y - m_y)
            x2 = min(img.width, x + w + m_x)
            y2 = min(img.height, y + h + m_y)
            return img.crop((x1, y1, x2, y2))
        except Exception:
            return img

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, int]:
        sample = self.samples[idx]
        img = Image.open(sample.path).convert("RGB")

        if self.use_face_crop:
            img = self._crop_face(img)

        x = self.transform(img)
        return x, sample.label


def np_from_pil(img: Image.Image):
    import numpy as np

    return np.array(img)


def _infer_label_from_path(path: Path) -> int | None:
    p = str(path).lower()
    if any(k in p for k in FAKE_KEYWORDS):
        return 1
    if any(k in p for k in REAL_KEYWORDS):
        return 0
    return None


def _discover_from_metadata_json(root: Path) -> list[Sample]:
    """DFDC often stores labels in metadata.json under each folder."""
    out: list[Sample] = []
    for meta_file in root.rglob("metadata.json"):
        try:
            with open(meta_file, "r", encoding="utf-8") as f:
                meta = json.load(f)
        except Exception:
            continue

        for file_name, record in meta.items():
            label_text = str(record.get("label", "")).upper()
            if label_text not in {"REAL", "FAKE"}:
                continue
            p = meta_file.parent / file_name
            if not p.exists():
                continue
            out.append(Sample(str(p), 1 if label_text == "FAKE" else 0))
    return out


def discover_samples(dataset_roots: Iterable[str]) -> list[Sample]:
    """
    Build sample list from multiple datasets.

    Priority:
    1) metadata.json labels (DFDC style)
    2) label inferred from path keywords (FF++, Celeb-DF style)
    """
    samples: list[Sample] = []

    for root_str in dataset_roots:
        root = Path(root_str)
        if not root.exists():
            continue

        samples.extend(_discover_from_metadata_json(root))

        for p in root.rglob("*"):
            if p.suffix.lower() not in IMG_EXTS:
                continue
            inferred = _infer_label_from_path(p)
            if inferred is None:
                continue
            samples.append(Sample(str(p), inferred))

    # Remove duplicate file entries while preserving first occurrence
    seen = set()
    unique: list[Sample] = []
    for s in samples:
        if s.path in seen:
            continue
        seen.add(s.path)
        unique.append(s)

    return unique


def stratified_split(
    samples: list[Sample],
    val_ratio: float = 0.15,
    test_ratio: float = 0.15,
    seed: int = 42,
) -> tuple[list[Sample], list[Sample], list[Sample]]:
    rng = random.Random(seed)
    by_label: dict[int, list[Sample]] = {0: [], 1: []}
    for s in samples:
        by_label[s.label].append(s)

    for label in by_label:
        rng.shuffle(by_label[label])

    train, val, test = [], [], []
    for label, group in by_label.items():
        n = len(group)
        n_test = int(n * test_ratio)
        n_val = int(n * val_ratio)

        test.extend(group[:n_test])
        val.extend(group[n_test : n_test + n_val])
        train.extend(group[n_test + n_val :])

    rng.shuffle(train)
    rng.shuffle(val)
    rng.shuffle(test)
    return train, val, test


def build_balanced_sampler(samples: list[Sample]) -> WeightedRandomSampler:
    labels = [s.label for s in samples]
    counts = Counter(labels)
    weights = [1.0 / counts[l] for l in labels]
    return WeightedRandomSampler(
        weights=torch.tensor(weights, dtype=torch.double),
        num_samples=len(weights),
        replacement=True,
    )


def describe_class_balance(samples: list[Sample]) -> dict[str, int]:
    c = Counter(s.label for s in samples)
    return {"real": c.get(0, 0), "fake": c.get(1, 0), "total": len(samples)}
