// 数据库结构的升级脚本。启动时自动执行还没执行过的那些，执行过的记在 schema_migrations 表里。
//
// 规则（多人开发时尤其要守）：
// - 只往 MIGRATIONS 末尾加新的一条，编号接着往下；已经发出去的那条永远不改、不删、不调顺序。
// - 一条一件事，名字写清楚做了什么。每条在一个事务里执行，失败就整条回滚，服务器拒绝启动。
// - 加列要给默认值或允许为空，这样旧数据不用改；删列、改名分两步走（先加新的、代码改用新的，下次再删旧的）。
// - 开发期也照这个写：练熟了，上线后就不会手忙脚乱。
export const MIGRATIONS = [
  { id: 1, name: '初始结构：设置、账号、岛屿、管理员登录、素材验收', sql: `
CREATE TABLE IF NOT EXISTS settings (
  id    smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data  jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  key        text PRIMARY KEY,              -- 小写账号
  name       text NOT NULL,                 -- 英文账号（保留大小写）
  nick       text,
  salt       text NOT NULL,
  hash       text NOT NULL,
  look       jsonb,
  pets       jsonb,
  home       text,
  banned     boolean NOT NULL DEFAULT false,
  tokens     jsonb NOT NULL DEFAULT '[]',   -- [{ h: 令牌哈希, exp }]
  created    bigint NOT NULL,
  last_seen  bigint
);
CREATE TABLE IF NOT EXISTS islands (
  id          text PRIMARY KEY,
  kind        text NOT NULL,
  owner       text,
  name        text NOT NULL,
  state       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS islands_owner ON islands (owner);
CREATE TABLE IF NOT EXISTS admin_sessions (
  hash  text PRIMARY KEY,                 -- 令牌的 sha256，不存明文
  exp   bigint NOT NULL,
  k     text NOT NULL                     -- 登录时管理员账号密码的指纹；.env 里改了密码，旧登录全部作废
);
CREATE TABLE IF NOT EXISTS studio_reviews (
  id       text PRIMARY KEY,
  history  jsonb NOT NULL
);
` },
];

export async function migrate(pool) {
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (id int PRIMARY KEY, name text NOT NULL, at timestamptz NOT NULL DEFAULT now())');
  const { rows } = await pool.query('SELECT id FROM schema_migrations');
  const done = new Set(rows.map(r => r.id)), applied = [];
  const top = Math.max(0, ...done);
  if (top > MIGRATIONS.at(-1).id) throw new Error(`数据库结构是第 ${top} 版，比代码（第 ${MIGRATIONS.at(-1).id} 版）还新：请先更新代码`);
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query(m.sql);
      await c.query('INSERT INTO schema_migrations (id, name) VALUES ($1, $2)', [m.id, m.name]);
      await c.query('COMMIT');
      applied.push(m.id);
    } catch (e) {
      await c.query('ROLLBACK').catch(() => { });
      throw new Error(`数据库升级第 ${m.id} 条「${m.name}」失败：${e.message}`);
    } finally { c.release(); }
  }
  return applied;
}

// 自检：编号从 1 开始连续、不重复（测试里调用）
export function checkMigrations(list = MIGRATIONS) {
  const bad = [];
  list.forEach((m, n) => { if (m.id !== n + 1) bad.push(`第 ${n + 1} 条的编号是 ${m.id}，应该是 ${n + 1}`); if (!m.name || !m.sql) bad.push(`第 ${m.id} 条缺名字或 SQL`); });
  return bad;
}
