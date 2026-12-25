"""Prepare local weights explicitly. Runtime inference stays offline."""
import argparse
import os
from pathlib import Path

from huggingface_hub import snapshot_download
from transformers import AutoModel, AutoModelForSequenceClassification, AutoTokenizer

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="Only validate cached models")
args = parser.parse_args()
encoder = "shibing624/text2vec-base-chinese"
reranker = Path(os.environ.get("USER_RERANK_DIR", "~/.cache/company-agent-memory/mmarco-1427fd65")).expanduser()
if not args.check:
    files = ["config.json", "tokenizer*.json", "special_tokens_map.json",
             "vocab.txt", "sentencepiece.bpe.model", "model.safetensors"]
    snapshot_download(encoder, allow_patterns=files)
    snapshot_download("cross-encoder/mmarco-mMiniLMv2-L12-H384-v1",
                      local_dir=reranker, allow_patterns=files)

for path, cls in [(encoder, AutoModel), (reranker, AutoModelForSequenceClassification)]:
    AutoTokenizer.from_pretrained(path, local_files_only=True)
    cls.from_pretrained(path, local_files_only=True, use_safetensors=True)
    print("OK", path)
