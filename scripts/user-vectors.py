"""Local-only sentence embeddings. Never download weights or persist questions."""
import os, sys, json
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
import torch, sqlite3, hashlib, time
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

# Only candidates reach disk. Version the cache by model revision and pooling.
os.makedirs('data/user-workspace',mode=0o700,exist_ok=True)
db=sqlite3.connect(os.environ.get('USER_VECTOR_DB','data/user-workspace/vectors.sqlite'))
db.execute('CREATE TABLE IF NOT EXISTS embeddings(key BLOB PRIMARY KEY, vector BLOB, created INTEGER)')
version=f'{name}:{getattr(model.config,"_commit_hash",None)}:mean96-f16-v1:'
db.execute("DELETE FROM embeddings WHERE created < ?",(int(time.time())-30*86400,))
db.executescript("""
CREATE TABLE IF NOT EXISTS vector_refs(file TEXT,key BLOB,PRIMARY KEY(file,key));
CREATE INDEX IF NOT EXISTS vector_key ON vector_refs(key);
DELETE FROM vector_refs WHERE key NOT IN (SELECT key FROM embeddings);
""")
db.commit()
def remove_file(file):
    with db:
        keys=db.execute('SELECT key FROM vector_refs WHERE file=?',(file,)).fetchall()
        db.execute('DELETE FROM vector_refs WHERE file=?',(file,))
        for (key,) in keys:
            db.execute('DELETE FROM embeddings WHERE key=? AND NOT EXISTS(SELECT 1 FROM vector_refs WHERE key=?)',(key,key))
    encode.cache_clear()


def candidate(text,file=None):
    global hits
    key=hashlib.sha256((version+text).encode()).digest()
    if file:
        db.execute("INSERT OR IGNORE INTO vector_refs VALUES(?,?)",(file,key))
    row=db.execute("SELECT vector FROM embeddings WHERE key=?",(key,)).fetchone()
    if row and len(row[0])==model.config.hidden_size*2:
        hits+=1
        return torch.frombuffer(bytearray(row[0]),dtype=torch.float16).float()
    vector=encode(text)
    with db:
        db.execute("INSERT OR REPLACE INTO embeddings VALUES(?,?,?)",(key,vector.half().numpy().tobytes(),int(time.time())))
    return vector

# Paired inference is local and bounded. Do not cache question pairs on disk.
@lru_cache(maxsize=1)
def cross_model():
    from transformers import AutoModelForSequenceClassification
    path = os.environ.get('USER_RERANK_DIR', os.path.expanduser('~/.cache/company-agent-memory/mmarco-1427fd65'))
    if not os.path.isfile(os.path.join(path, 'model.safetensors')):
        return None
    return (AutoTokenizer.from_pretrained(path, local_files_only=True),
            AutoModelForSequenceClassification.from_pretrained(
                path, local_files_only=True, use_safetensors=True).eval())

@torch.inference_mode()
def rerank(query, candidates):
    if not 1 <= len(candidates) <= 5:
        return None
    pair = cross_model()
    if pair is None:
        return None
    tok, encoder = pair
    batch = tok([query]*len(candidates), candidates, padding=True,
                truncation=True, max_length=384, return_tensors='pt')
    return encoder(**batch).logits.flatten().float().tolist()

# Official deepseek-ai/DeepSeek-V4-Flash tokenizer.json, loaded offline.
@lru_cache(maxsize=1)
def prompt_encoder():
    from tokenizers import Tokenizer
    t = Tokenizer.from_file(os.path.join(os.path.dirname(__file__), 'deepseek-v4-tokenizer.json'))
    t.no_truncation()
    t.no_padding()
    return t

for line in sys.stdin:
    try:
        payload=json.loads(line)
        if 'followUp' in payload:
            qs, targets = payload['followUp'], payload['targets']
            if not 1 <= len(qs) <= 3 or not 1 <= len(targets) <= 64:
                raise ValueError('Invalid follow-up batch')
            # Reuse the in-process LRU only. No private question or summary in SQLite.
            left = torch.stack([encode(q) for q in qs])
            right = torch.stack([encode(t) for t in targets])
            print(json.dumps((left @ right.T).tolist(), allow_nan=False), flush=True)
            continue
        if 'promptParts' in payload:
            t = prompt_encoder()
            print(sum(len(t.encode(part, add_special_tokens=False).ids)
                      for part in payload['promptParts']), flush=True)
            continue
        if 'rerank' in payload:
            print(json.dumps(rerank(payload['query'], payload['rerank']), allow_nan=False), flush=True)
            continue
        if 'delete' in payload:
            remove_file(payload['delete'])
            print('true',flush=True)
            continue
        query,*texts=payload['texts']
        files=payload.get('files') or [None]*len(texts)
        hits=0
        vector=encode(query)
        scores=[float(vector @ candidate(t,file)) for t,file in zip(texts,files)]
        db.commit()
        print(json.dumps(dict(scores=scores,hits=hits,total=len(texts))),flush=True)
    except Exception:
        db.rollback()
        print("null",flush=True)
