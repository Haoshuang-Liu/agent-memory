"""Local-only sentence embeddings. Never download weights or persist questions."""
import os, sys, json
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
import torch
from transformers import AutoTokenizer, AutoModel
from functools import lru_cache

torch.set_num_threads(2)
name = "shibing624/text2vec-base-chinese"
tokenizer = AutoTokenizer.from_pretrained(name, local_files_only=True)
model = AutoModel.from_pretrained(name, local_files_only=True, use_safetensors=True).eval()

@lru_cache(maxsize=512)
@torch.inference_mode()
def encode(text):
    inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=96)
    return torch.nn.functional.normalize(model(**inputs).last_hidden_state.mean(1))[0]

for line in sys.stdin:
    try:
        query, *texts = json.loads(line)
        vector = encode(query)
        print(json.dumps([float(vector @ encode(t)) for t in texts]), flush=True)
    except Exception:
        print("null", flush=True)
