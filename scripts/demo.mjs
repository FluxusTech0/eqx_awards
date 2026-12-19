// Modo demonstração: `npm run demo`.
// Sobe um Supabase de mentira em memória (mesmas migrations e regras de segurança), preenche com
// dados de exemplo e abre o site apontando para ele. O seu banco real não é tocado, e tudo some
// quando o script é encerrado (Ctrl+C).
import { createServer } from 'node:http';
import { createServer as createSite } from 'vite';
import { createDatabase } from './supabase-stub.mjs';
import { seed } from './demo-data.mjs';

const ADMIN = '00000000-0000-0000-0000-000000000001';
const ADMIN_EMAIL = 'admin@demo.dev';
const ADMIN_PASSWORD = 'demo1234';
const VOTER_CODE = 'DEMO-2026';

console.log('Preparando os dados de demonstração…');
const db = await createDatabase();
const files = new Map();
await seed(db, files, { adminId: ADMIN, adminEmail: ADMIN_EMAIL, voterCode: VOTER_CODE });
let queue = Promise.resolve();

function run(uid, sql, params) {
  const task = queue.then(async () => {
    await db.exec(`set test.uid = '${uid ?? ''}'; set role ${uid ? 'authenticated' : 'anon'};`);
    try {
      return (await db.query(sql, params)).rows;
    } finally {
      await db.exec('reset role');
    }
  });
  queue = task.catch(() => {});
  return task;
}

const ident = (name) => {
  if (!/^[a-z_]+$/.test(name)) throw new Error('bad identifier ' + name);
  return `"${name}"`;
};

async function rest(req, url, uid, body) {
  const [, , , name, fn] = url.pathname.split('/');
  if (name === 'rpc') {
    const keys = Object.keys(body ?? {});
    const args = keys.map((k, i) => `${ident(k)} := $${i + 1}`).join(', ');
    const rows = await run(uid, `select * from public.${ident(fn)}(${args})`, keys.map((k) => body[k]));
    if (fn === 'is_admin') return rows[0].is_admin;
    if (rows[0] && Object.keys(rows[0]).join() === fn) return rows[0][fn] || null;
    return rows;
  }
  const params = [];
  const where = [];
  let columns = '*';
  let order = '';
  let page = '';
  for (const [key, value] of url.searchParams) {
    if (key === 'select') columns = value === '*' ? '*' : value.split(',').map((c) => ident(c.trim())).join(',');
    else if (key === 'order') order = ` order by ${value.split(',').map((v) => ident(v.split('.')[0]))}`;
    else if (key === 'offset' || key === 'limit') page += ` ${key} ${Number(value)}`;
    else if (key !== 'columns') {
      params.push(value.replace(/^eq\./, ''));
      where.push(`${ident(key)} = $${params.length}`);
    }
  }
  const filter = where.length ? ` where ${where.join(' and ')}` : '';
  const table = `public.${ident(name)}`;
  let rows;
  if (req.method === 'GET') rows = await run(uid, `select ${columns} from ${table}${filter}${order}${page}`, params);
  else if (req.method === 'DELETE') rows = await run(uid, `delete from ${table}${filter} returning ${columns}`, params);
  else {
    const keys = Object.keys(body);
    const start = params.length;
    params.push(...keys.map((k) => body[k]));
    const marks = keys.map((_, i) => `$${start + i + 1}`);
    const sql = req.method === 'POST'
      ? `insert into ${table} (${keys.map(ident)}) values (${marks}) returning ${columns}`
      : `update ${table} set ${keys.map((k, i) => `${ident(k)} = ${marks[i]}`)}${filter} returning ${columns}`;
    rows = await run(uid, sql, params);
  }
  return req.headers.accept?.includes('vnd.pgrst.object') ? rows[0] : rows;
}

const api = createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', '*');
  res.setHeader('access-control-allow-methods', '*');
  if (req.method === 'OPTIONS') return res.end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks);
  const url = new URL(req.url, 'http://localhost');
  const json = () => (raw.length ? JSON.parse(raw) : null);
  const send = (status, data) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(data ?? null));
  };
  try {
    const token = req.headers.authorization?.split(' ')[1] ?? '';
    const uid = token.includes('.') ? JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).sub : null;
    if (url.pathname.startsWith('/auth/v1/')) {
      const body = json() ?? {};
      if (url.pathname.endsWith('/logout')) return send(200, {});
      const password = url.pathname.endsWith('/token');
      if (password && (body.email !== ADMIN_EMAIL || body.password !== ADMIN_PASSWORD)) {
        return send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      const id = password ? ADMIN : crypto.randomUUID();
      if (!password) await db.query('insert into auth.users (id) values ($1)', [id]);
      const exp = Math.floor(Date.now() / 1000) + 36000;
      const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
      return send(200, {
        access_token: `${enc({ alg: 'HS256' })}.${enc({ sub: id, exp, role: 'authenticated' })}.x`,
        refresh_token: 'r', expires_at: exp, expires_in: 36000, token_type: 'bearer',
        user: { id, aud: 'authenticated', is_anonymous: !password },
      });
    }
    if (url.pathname.startsWith('/rest/v1/')) return send(200, await rest(req, url, uid, json()));

    const path = decodeURIComponent(url.pathname.replace('/storage/v1/object/', ''));
    if (req.method === 'GET') {
      const file = files.get(path.replace(/^(public|sign)\//, ''));
      if (!file) return send(404, { message: 'not found' });
      res.writeHead(200, { 'content-type': file.type });
      return res.end(file.data);
    }
    if (path === 'copy') {
      const b = json();
      files.set(`${b.destinationBucket}/${b.destinationKey}`, files.get(`${b.bucketId}/${b.sourceKey}`));
      return send(200, { Key: b.destinationKey });
    }
    if (path.startsWith('sign/')) {
      const bucket = path.slice(5);
      return send(200, json().paths.map((p) => ({ path: p, signedURL: `/object/sign/${bucket}/${p}`, error: null })));
    }
    if (req.method === 'DELETE') {
      for (const p of json().prefixes) files.delete(`${path}/${p}`);
      return send(200, []);
    }
    // upload multipart: extrai a parte do arquivo
    const form = await new Request('http://x', { method: 'POST', headers: req.headers, body: raw }).formData();
    const file = [...form.values()].find((v) => typeof v !== 'string');
    files.set(path, { type: file.type, data: Buffer.from(await file.arrayBuffer()) });
    send(200, { Key: path, Id: path });
  } catch (error) {
    console.log(req.method, req.url, error.message);
    send(400, { code: error.code, message: error.message });
  }
});

await new Promise((resolve) => api.listen(0, '127.0.0.1', resolve));

// as variáveis do processo valem mais que o .env: o site nunca fala com o banco real aqui
process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${api.address().port}`;
process.env.VITE_SUPABASE_ANON_KEY = 'chave-de-demonstracao';

const site = await createSite({
  cacheDir: 'node_modules/.vite-demo',
  server: { port: 5180, open: !process.argv.includes('--sem-navegador') },
});
await site.listen();

console.log(`
  DEMONSTRAÇÃO NO AR: ${site.resolvedUrls.local[0]}

  Votar ......... botão "Votar", escolha "Ana" e use o código ${VOTER_CODE}
  Admin ......... ${ADMIN_EMAIL}  /  ${ADMIN_PASSWORD}
  Cerimônia ..... entre como admin, encerre em Admin > Votação e abra "Cerimônia"
  Hall da Fama .. já tem a edição de 2025

  Ctrl+C encerra. Nada é salvo: ao rodar de novo, começa do zero.
`);
