"""Fetch the official Apache-2.0 Qwen coder GGUF, verify every shard before use."""
import json, hashlib, re, subprocess
from urllib.request import urlopen
from pathlib import Path
repo='Qwen/Qwen2.5-Coder-7B-Instruct-GGUF'
with urlopen('https://huggingface.co/api/models/'+repo+'?blobs=true',timeout=30) as data:
    meta=json.load(data)
rev=meta['sha']
assert re.fullmatch('[a-f0-9]{40}',rev) and meta['cardData']['license']=='apache-2.0'
files=sorted((file['rfilename'],file['lfs']['sha256']) for file in meta['siblings']
             if re.fullmatch('qwen2.5-coder-7b-instruct-q4_k_m(-[0-9]{5}-of-[0-9]{5})?\\.gguf',file['rfilename'],re.I))
assert 0<len(files)<=4
for name,sha in files:
    print(rev,name,sha,flush=True)
    subprocess.run(['curl','-fsSL','--retry','2','-o',name,'https://huggingface.co/'+repo+'/resolve/'+rev+'/'+name],check=True)
    with open(name,'rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==sha
Path('model-path').write_text(files[0][0])
