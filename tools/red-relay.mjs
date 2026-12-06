// Relevo del experimento de red (L10): lo que un cliente manda por POST /red/send le llega a todos (él incluido)
// por GET /red/stream (eventos del servidor). Va dentro del servidor de Vite (dev y preview): sin dependencias.
// Autoridad del cliente: cada uno manda dónde está su jugador y el relevo no valida nada.
// shortcut: un POST por mensaje y sin validar posiciones; para jugar en serio, WebSocket o WebRTC con un servidor
// que tenga la autoridad (ver docs/RED.md).
const MAX_BODY = 2048;

export function redRelay() {
  const clients = new Set();
  const handle = (req, res, next) => {
    if (req.url === '/red/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(':\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (req.url === '/red/send' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > MAX_BODY) req.destroy(); });
      req.on('end', () => {
        try { JSON.parse(body); } catch { res.statusCode = 400; return res.end(); }
        for (const c of clients) c.write(`data: ${body}\n\n`);
        res.end();
      });
      return;
    }
    next();
  };
  return {
    name: 'red-relay',
    configureServer(server) { server.middlewares.use(handle); },
    configurePreviewServer(server) { server.middlewares.use(handle); },
  };
}
