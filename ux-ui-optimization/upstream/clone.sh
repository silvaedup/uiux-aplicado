#!/usr/bin/env bash
# Reproduz os clones da auditoria nos commits registrados (somente leitura; nada é executado).
set -euo pipefail
cd "$(dirname "$0")"
while read -r repo sha; do
  d=$(echo "$repo" | tr / _)
  [ -d "$d" ] || git clone -q "https://github.com/$repo.git" "$d"
  git -C "$d" fetch -q --depth 1 origin "$sha" && git -C "$d" checkout -q "$sha"
  echo "$repo @ $sha"
done <<'LIST'
anthropics/skills 6e83444ffacecd38b93d1be8381967de84a427f6
nextlevelbuilder/ui-ux-pro-max-skill 0cc7527f7ab6308c7049d548f4e12e4ab58c09bb
vercel-labs/web-interface-guidelines 434b7f91364665f2f733b310ec54809bf8f37937
pbakaus/impeccable 63469aab280ac4e0829ef97f85f7a224c85569ca
wondelai/skills 436074a61568d7805e94607bdedec4a73784a6da
anthropics/knowledge-work-plugins 93a4bd1e3f6d2fcdb8a826e036fe4a2c2fa006c6
Jeffallan/claude-skills f5612b3eec5d206d442e7ea38a3989e5407c5487
sickn33/agentic-awesome-skills 9e05ce648f142a2231fa2f616bb0928f535e0fd7
aiskillstore/marketplace dafd22f5bfa6caa40c657ddec5d759c54aa619bb
alirezarezvani/claude-skills 40b19f35dbeb989f87fae219f700cbc7af635a61
LIST
