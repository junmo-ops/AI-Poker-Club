// Run alongside the local Pages server. No model credentials are read here.
const http = require('node:http')
const os = require('node:os')
const ip = os
  .networkInterfaces()
  [process.argv[2] || 'en0']?.find(
    (a) =>
      a.family === 'IPv4' &&
      !a.internal &&
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
  )
if (!ip) throw Error('找不到局域网地址，请指定无线网卡名称。')
const asInt = (addr) => addr.split('.').reduce((v, n) => (v << 8) | Number(n), 0)
const local = (addr) =>
  (asInt(addr) & asInt(ip.netmask)) === (asInt(ip.address) & asInt(ip.netmask))
const host = ip.address + ':8788'
const origin = 'http://' + host
const upstream = '127.0.0.1:8788'
http
  .createServer((req, res) => {
    const addr = req.socket.remoteAddress
    function send(code, text) {
      res.writeHead(code, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY',
      })
      res.end(text)
    }
    if (!addr || !local(addr) || req.headers.host !== host || !/^\/(?!\/)/.test(req.url))
      return send(403, '禁止访问')
    const post = req.method === 'POST'
    if (post && req.headers.origin !== origin) return send(403, '来源不匹配')
    if (post ? req.url !== '/api/decision' : !['GET', 'HEAD'].includes(req.method))
      return send(405, '不支持此操作')
    const headers = { host: upstream }
    for (const key of [
      'accept',
      'content-type',
      'content-length',
      'x-pip-profile',
      'range',
      'if-none-match',
      'if-modified-since',
    ]) {
      if (req.headers[key]) headers[key] = req.headers[key]
    }
    if (post) headers.origin = 'http://' + upstream
    const proxy = http.request(
      { hostname: '127.0.0.1', port: 8788, path: req.url, method: req.method, headers },
      (reply) => {
        const h = reply.headers
        if (h.location) h.location = h.location.replace('http://' + upstream, origin)
        delete h['set-cookie']
        res.writeHead(reply.statusCode, h)
        reply.pipe(res)
      },
    )
    res.on('close', () => {
      if (!res.writableEnded) proxy.destroy()
    })
    proxy.on('error', () => {
      if (!res.headersSent) send(502, '请检查电脑上的 Pip 服务。')
      else res.destroy()
    })
    req.pipe(proxy)
  })
  .listen(8788, ip.address, () => console.log(origin + '/game'))
