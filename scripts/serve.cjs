const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const root = fs.realpathSync(path.resolve(__dirname, '../creator/dist'))
const types = {'.png':'image/png','.webp':'image/webp','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff':'font/woff','.svg':'image/svg+xml','.txt':'text/plain','.csv':'text/csv'}
const port = Number(process.env.PORT || 3000)
const host = process.env.CODESPACES === 'true' ? '0.0.0.0' : '127.0.0.1'
http.createServer((req,res) => {
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
  try {
    let name = decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if (name.endsWith('/')) name += 'index.html'
    const file = fs.realpathSync(path.resolve(root, '.'+name))
    if (!file.startsWith(root+path.sep) || !fs.statSync(file).isFile()) throw Error()
    res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'})
    if(req.method === 'HEAD') return res.end()
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  } catch { res.writeHead(404).end('Not found') }
}).listen(port,host,()=>console.log('Formwright on http://localhost:'+port))
