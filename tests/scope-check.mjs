// 越界检查：一个任务只该改自己模块的文件。改到别处不算错，但要人看过才能合并。
//   node tests/scope-check.mjs <模块 id> [对比的分支，默认 main]
//   不写模块 id 时只检查「核心」和「共享文件」有没有被改。
// 用法见 docs/协作开发.md。
import { execSync } from 'node:child_process';

const [mod, base = 'main'] = process.argv.slice(2);
const sh = c => execSync(c, { encoding: 'utf8' }).split('\n').filter(Boolean);
const branch = sh('git rev-parse --abbrev-ref HEAD')[0];
// 和 base 分叉以来的提交 + 还没提交的改动 + 新文件
const files = new Set([
  ...(branch !== base ? sh(`git diff --name-only ${base}...HEAD`) : []),
  ...sh('git diff --name-only HEAD'),
  ...sh('git ls-files --others --exclude-standard'),
]);

// 核心：改了要单独评审（所有模块都靠它）
const CORE = [/^src\/js\/core\//, /^src\/server\/migrations\.mjs$/, /^src\/server\/db\.mjs$/, /^package\.json$/, /^CLAUDE\.md$/, /^docs\/模块约定\.md$/, /^docs\/协作开发\.md$/];
// 共享文件：老代码还没拆完，很多模块都会碰；改了要说明为什么
const SHARED = [/^src\/js\/(game|actions|render|world|ui|art|net|main)\.js$/, /^src\/server\/server\.mjs$/, /^src\/index\.html$/];
// 模块自己的地方
const mine = f => mod && (f.startsWith(`src/js/features/${mod}/`) || f.startsWith(`tests/${mod}`) || f.startsWith(`docs/任务/`) || f === `src/server/features/${mod}.mjs`);

const out = { core: [], shared: [], other: [], ok: [] };
for (const f of files) {
  if (mine(f)) out.ok.push(f);
  else if (f === 'src/js/features/index.js') out.ok.push(f + '（登记一行，没问题）');
  else if (CORE.some(r => r.test(f))) out.core.push(f);
  else if (SHARED.some(r => r.test(f))) out.shared.push(f);
  else out.other.push(f);
}
const show = (t, a) => { if (a.length) console.log(t + '\n' + a.map(f => '  ' + f).join('\n')); };
console.log(`越界检查：${mod ? '模块 ' + mod : '没指定模块'}，分支 ${branch}，对比 ${base}，共 ${files.size} 个文件有改动`);
show('✔ 本模块', out.ok);
show('⚠ 核心（必须单独评审）', out.core);
show('⚠ 共享的老代码（合并说明里写清楚为什么改）', out.shared);
if (mod) show('⚠ 其他模块或别处（确认是不是改错地方了）', out.other);
const warn = out.core.length + out.shared.length + (mod ? out.other.length : 0);
console.log(warn ? `\n有 ${warn} 个文件在本模块以外，合并前请人看一眼。` : '\n没有越界。');
process.exitCode = process.env.SCOPE_STRICT && warn ? 1 : 0;   // 设了 SCOPE_STRICT=1 时越界直接算失败
