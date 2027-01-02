# Sourced. An internal network without a way out, and one small proxy on it that lets HTTPS through to the model APIs only.
IMAGE=$(cat "$C/docker/image")
HOSTS=${C2V_HOSTS:-"api.anthropic.com api.openai.com chatgpt.com"}
net_up() {
  docker network create --internal "c2v-net-$1" >/dev/null
  docker run -d --name "c2v-proxy-$1" --platform linux/amd64 --cap-drop ALL --read-only --user 65534 --memory 256m \
    -v "$C/docker/proxy.py:/proxy.py:ro" "$IMAGE" python3 -I /proxy.py $HOSTS >/dev/null
  docker network connect --alias c2v-proxy "c2v-net-$1" "c2v-proxy-$1"
  local P=http://c2v-proxy:3128
  NET_ENV=(-e "https_proxy=$P" -e "http_proxy=$P" -e "HTTPS_PROXY=$P" -e "HTTP_PROXY=$P" -e "no_proxy=localhost,127.0.0.1" -e "NO_PROXY=localhost,127.0.0.1")
}
net_down() { docker rm -f "c2v-proxy-$1" >/dev/null 2>&1 || true; docker network rm "c2v-net-$1" >/dev/null 2>&1 || true; }
