'use strict';
const http = require('node:http');
const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const server = http.createServer((req,res) => {
  const ok = (req.method === 'GET' || req.method === 'HEAD') && req.url === '/health';
  const body = JSON.stringify(ok ? {status:'ok', service:'set-cloud'} : {error:'not_found'});
  res.writeHead(ok ? 200 : 404, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(req.method === 'HEAD' ? undefined : body);
});
server.listen(port,'0.0.0.0');
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>process.exit(0)));
