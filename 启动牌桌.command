#!/bin/zsh
cd "${0:A:h}/pip" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
ip=$(ipconfig getifaddr en0)
if [[ -z "$ip" ]]; then
  echo "请先连接 Wi-Fi，再重新打开。"
  exit 1
fi
if [[ ! -f out/game.html || ! -x node_modules/.bin/wrangler ]]; then
  echo "缺少游戏构建或依赖，请检查 pip 目录。"
  exit 1
fi
typeset -a children
function stop_poker_club() {
  for pid in "${children[@]}"; do kill "$pid" 2>/dev/null; done
}
trap stop_poker_club EXIT
trap 'exit 0' INT TERM HUP
function poker_listening() {
  /usr/sbin/lsof -nP -iTCP@"$1" -sTCP:LISTEN -t >/dev/null
}
if ! poker_listening 127.0.0.1:8791; then
  HTTPS_PROXY=http://127.0.0.1:7890 node --env-file=.dev.vars --use-env-proxy --import tsx scripts/openai-local.cjs &
  children+=($!)
fi
if ! poker_listening 127.0.0.1:8788; then
  node_modules/.bin/wrangler pages dev out --ip 127.0.0.1 --port 8788 &
  children+=($!)
fi
if ! poker_listening "$ip:8788"; then
  node ../t03/lan.cjs &
  children+=($!)
fi
for n in {1..30}; do
  if curl --noproxy '*' --max-time 2 -fsSL "http://$ip:8788/game" -o /dev/null; then
    echo "手机和电脑连接同一 Wi-Fi，打开 http://$ip:8788/game"
    if (( ${#children} )); then
      echo '请保持窗口打开，按 Control+C 停止本次启动的服务。'
      wait
    else
      echo '服务已在运行，本窗口可以关闭。'
    fi
    exit 0
  fi
  sleep 1
done
echo "启动超时，请检查上方错误。"
exit 1
