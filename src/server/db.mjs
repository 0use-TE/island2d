// PostgreSQL 存档：账号、岛屿、服务器设置、素材验收记录
// 游戏运行时一切都在内存里，这里只负责启动时读入、改动后写回。
// 岛上的实时状态只能有一个服务器持有，所以同一个数据库同一时间只许一个游戏服务器连（advisory lock）。
import pg from 'pg';

import { migrate } from './migrations.mjs';
const LOCK_KEY = 0x15a2d;   // advisory lock 编号，随便取的固定值

export async function openDB(url, log) {
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  pool.on('error', e => log('数据库连接出错', e.message));
  // 占住锁的连接单独拿着，整个进程不放；连接断了锁就自动释放
  const lockConn = await pool.connect();
  const { rows: [{ ok }] } = await lockConn.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY]);
  if (!ok) { lockConn.release(); await pool.end(); return null; }
  const applied = await migrate(pool);
  if (applied.length) log('数据库结构升级到', applied.at(-1), '（这次执行了', applied.join('、') + '）');
  const q = (sql, args) => pool.query(sql, args);

  const userRow = u => [u.name.toLowerCase(), u.name, u.nick || null, u.salt, u.hash, u.look ? JSON.stringify(u.look) : null,
    u.pets ? JSON.stringify(u.pets) : null, u.home || null, !!u.banned, JSON.stringify(u.tokens || []), u.created || Date.now(), u.lastSeen || null];
  const fromRow = r => {
    const u = { name: r.name, salt: r.salt, hash: r.hash, created: +r.created, tokens: r.tokens || [] };
    if (r.nick) u.nick = r.nick; if (r.look) u.look = r.look; if (r.pets) u.pets = r.pets;
    if (r.home) u.home = r.home; if (r.banned) u.banned = true; if (r.last_seen) u.lastSeen = +r.last_seen;
    return u;
  };

  return {
    async loadSettings() { const { rows } = await q('SELECT data FROM settings WHERE id = 1'); return rows[0]?.data || {}; },
    saveSettings: s => q('INSERT INTO settings (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data', [JSON.stringify(s)]),

    async loadUsers() { const { rows } = await q('SELECT * FROM users'); return rows.map(fromRow); },
    saveUsers: async list => {
      if (!list.length) return;
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        for (const u of list) await c.query(
          `INSERT INTO users (key, name, nick, salt, hash, look, pets, home, banned, tokens, created, last_seen)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
           ON CONFLICT (key) DO UPDATE SET name=$2, nick=$3, salt=$4, hash=$5, look=$6, pets=$7, home=$8, banned=$9, tokens=$10, created=$11, last_seen=$12`, userRow(u));
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK').catch(() => { }); throw e; } finally { c.release(); }
    },
    deleteUser: key => q('DELETE FROM users WHERE key = $1', [key]),

    async loadIslands() { const { rows } = await q('SELECT id, state FROM islands'); return rows; },
    saveIsland: (id, st) => q(
      `INSERT INTO islands (id, kind, owner, name, state, updated_at) VALUES ($1,$2,$3,$4,$5, now())
       ON CONFLICT (id) DO UPDATE SET kind=$2, owner=$3, name=$4, state=$5, updated_at=now()`,
      [id, st.meta.kind, st.meta.owner || null, st.meta.name, JSON.stringify(st)]),
    deleteIsland: id => q('DELETE FROM islands WHERE id = $1', [id]),

    async loadAdminSessions(k) {
      await q('DELETE FROM admin_sessions WHERE k <> $1 OR exp < $2', [k, Date.now()]);
      const { rows } = await q('SELECT hash, exp FROM admin_sessions'); return rows.map(r => [r.hash, +r.exp]);
    },
    saveAdminSession: (hash, exp, k) => q('INSERT INTO admin_sessions (hash, exp, k) VALUES ($1,$2,$3) ON CONFLICT (hash) DO UPDATE SET exp = EXCLUDED.exp', [hash, exp, k]),
    deleteAdminSession: hash => q('DELETE FROM admin_sessions WHERE hash = $1', [hash]),

    async loadReviews() { const { rows } = await q('SELECT id, history FROM studio_reviews'); return Object.fromEntries(rows.map(r => [r.id, r.history])); },
    saveReview: (id, history) => q('INSERT INTO studio_reviews (id, history) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET history = EXCLUDED.history', [id, JSON.stringify(history)]),

    async close() { try { lockConn.release(); await pool.end(); } catch (e) { } },
  };
}
