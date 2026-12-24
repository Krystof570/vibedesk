"""Public documentation excerpts and model metadata only. No account or inference calls."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.request import urlopen
from pathlib import Path
import json,re
sources = {
    'groq-alt':'https://console.groq.com/docs/rate-limits.md',
    'router-alt':'https://openrouter.ai/docs/api/reference/limits',
    'router-llm':'https://openrouter.ai/docs/api/reference/limits.mdx',
    'agy-headless':'https://antigravity.google/docs/cli/headless',
    'codex-auth':'https://developers.openai.com/codex/auth/',
    'nvidia-terms':'https://www.nvidia.com/en-us/data-center/products/ai-enterprise/terms/',
    'claude-free':'https://support.claude.com/en/articles/8602283-does-claude-ai-have-any-message-limits',
    'groq':'https://console.groq.com/docs/rate-limits',
    'groq-models':'https://console.groq.com/docs/models',
    'groq-structured':'https://console.groq.com/docs/structured-outputs',
    'nvidia':'https://build.nvidia.com/explore/discover',
    'nvidia-faq':'https://build.nvidia.com/faq',
    'nvidia-api':'https://integrate.api.nvidia.com/v1/models',
    'router':'https://openrouter.ai/docs/api-reference/limits',
    'router-api':'https://openrouter.ai/api/v1/models',
    'gemini':'https://ai.google.dev/gemini-api/docs/rate-limits',
    'regions':'https://ai.google.dev/gemini-api/docs/available-regions',
    'agy':'https://antigravity.google/docs/cli',
    'agy-plan':'https://antigravity.google/pricing',
    'codex':'https://developers.openai.com/codex/noninteractive/',
    'plus':'https://help.openai.com/en/articles/11369540-codex-in-chatgpt',
    'claude':'https://claude.com/pricing',
    'cloudflare':'https://developers.cloudflare.com/workers-ai/platform/pricing/',
    'qwen':'https://huggingface.co/api/models/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF?blobs=true'
}
class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip=False
        self.lines=[]
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style'): self.skip=True
    def handle_endtag(self,tag):
        if tag in ('script','style'): self.skip=False
    def handle_data(self,data):
        if not self.skip and data.strip(): self.lines.append(data.strip())
def check(item):
    key,url=item
    try:
        with urlopen(url,timeout=22) as response:
            raw=response.read(12_000_000).decode('utf-8','replace')
        if key=='qwen':
            doc=json.loads(raw)
            result=doc['sha']+' '+str(doc['cardData'].get('license'))+' '+str([x for x in doc['siblings'] if 'q4_k_m' in x['rfilename'].lower()])
        elif key.endswith('-api'):
            result='\n'.join(str(m['id']) for m in json.loads(raw)['data'] if key=='nvidia-api' or str(m['pricing'].get('prompt'))=='0' and str(m['pricing'].get('completion'))=='0')
        else:
            parser=Text()
            parser.feed(raw)
            result='\n'.join(x[:450] for x in parser.lines if key=='agy-headless' or re.search('tier|free|plan|limits?|credit|prototype|pricing|paid|development|Czech|authentication|non-interactive|per day|gpt-oss|qwen|nemotron|deepseek|quotas?|plus|paid|billing|token|rpm|neuron|api key|rate|structured|stream|^\\d',x,re.I))
        print(key,len(result),result[:470] if key=='qwen' else '')
        Path('catalog-check',key+'.txt').write_text(url+'\n'+result[:42000])
    except Exception as e:
        print(key,type(e).__name__,getattr(e,'code',''))
Path('catalog-check').mkdir(exist_ok=True)
with ThreadPoolExecutor(5) as pool:list(pool.map(check,sources.items()))
