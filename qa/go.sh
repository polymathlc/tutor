#!/usr/bin/env bash
# qa/go.sh "message"  — push this worktree's qa/ branch, wait for the run, print its log, save its pictures.
# Pictures land in ./qa/out/<run>/  (git-ignored).  Log in ./qa/out/<run>/log.txt
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
b=$(git branch --show-current); [[ $b == qa/* ]] || { echo "not a qa/ branch"; exit 1; }
git add -A; git commit -qm "${1:-qa run}" --allow-empty
for i in 1 2 3 4 5 6 7 8; do git push -q -f origin "$b" 2>/tmp/push.$$ && break || { sleep $((i*3+RANDOM%5)); [[ $i == 8 ]] && { cat /tmp/push.$$; exit 1; }; }; done
sha=$(git rev-parse HEAD); id=""
for i in $(seq 40); do id=$(gh api "repos/polymathlc/tutor/actions/runs?head_sha=$sha&per_page=5" --jq '[.workflow_runs[]|select(.name=="QA lab")][0].id // empty' 2>/dev/null || true); [[ $id =~ ^[0-9]+$ ]] && break; id=""; sleep 3; done
[[ -n $id ]] || { echo "no run appeared for $sha"; exit 1; }
echo "run $id"
for i in $(seq 180); do s=$(gh api "repos/polymathlc/tutor/actions/runs/$id" --jq .status 2>/dev/null || true); [[ $s == completed ]] && break; sleep 6; done
job=$(gh api "repos/polymathlc/tutor/actions/runs/$id/jobs" --jq '.jobs[0].id'); out="qa/out/$id"; mkdir -p "$out"
for i in 1 2 3 4 5; do gh api "repos/polymathlc/tutor/actions/jobs/$job/logs" > "$out/raw.txt" 2>/dev/null && [[ -s $out/raw.txt ]] && break; sleep 4; done
python3 -I - "$out" <<'P'
import sys,re,base64,os
out=sys.argv[1]; txt=[]; name=None; buf=[]
for line in open(out+'/raw.txt',encoding='utf-8-sig',errors='replace'):
    line=re.sub(r'^\S+Z ','',line.rstrip('\n'))
    if line.startswith('@@SHOT '): _,n,e=line.split(' ',2); name=re.sub(r'[^\w.-]','_',n)+e; buf=[]
    elif line.startswith('@@DATA '): buf.append(line[7:])
    elif line.startswith('@@END') and name: open(os.path.join(out,name),'wb').write(base64.b64decode(''.join(buf))); txt.append('[picture] '+out+'/'+name); name=None
    else: txt.append(line)
body='\n'.join(txt); open(out+'/log.txt','w').write(body)
i=body.find('######## '); 
j=body.find('######## TOTAL'); k=body.find('\n',j)
print((body[i:k] if j>=0 else body[i:]) if i>=0 else body[-6000:])
print('\n'.join(t for t in txt if t.startswith('[picture]')))
P
rm -f "$out/raw.txt"
