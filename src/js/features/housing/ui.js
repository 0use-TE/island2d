import { catalog, door, hit, size, fits, valid, preset } from './logic.js';
import { garden, room, avatar, furniture, box } from './art.js';
import { ROOFS } from '../../art.js';
document.title = '海风小筑 · 我们的小岛';
document.body.innerHTML = `<style>
*{box-sizing:border-box}body{margin:0;background:#172f32;color:#ffecca;font:15px system-ui,"Microsoft Yahei";display:grid;min-height:100dvh;place-items:center;background-image:radial-gradient(ellipse at 40% 30%,#34534d,transparent 74%)}main{width:min(1150px,96vw);padding:16px 0}header,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:8px}header{margin-bottom:14px}h1{font-size:24px;letter-spacing:3px;margin:0}small{font-size:13px;color:#add1b8}section{display:grid;grid-template-columns:minmax(0,1fr) 252px;gap:16px}article,aside{border:3px solid #34272a;border-radius:12px;box-shadow:0 5px #101f22,inset 0 0 0 3px #c48549;padding:9px;background:#99603b}article{align-self:center}canvas{image-rendering:pixelated;display:block;width:100%}#view{border:3px solid #52352c;border-radius:5px;cursor:crosshair;touch-action:manipulation}aside{background:#ffe9b9;color:#573720;display:flex;flex-direction:column;padding:17px;gap:12px}h2{font-size:20px;margin:0}p{margin:0;line-height:1.7;font-size:14px}button{background:#ffefca;color:#573720;font-family:inherit;font-size:14px;font-weight:650;cursor:pointer;border:2px solid #845433;box-shadow:0 2px #995f35;border-radius:7px;padding:8px 5px}button:hover{filter:brightness(1.07)}button:active{transform:translateY(2px)}button.on,.primary{background:#387264;color:#fff5cf;border-color:#274c43;box-shadow:0 2px #223e37}.primary{padding:12px;font-size:16px;margin-top:auto}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.grid canvas{width:54px;margin:auto}.row button{flex:1}.palette{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.palette button{height:42px}.palette .on{outline:3px solid #fff4ce;outline-offset:-6px}footer{margin-top:18px;color:#ffdf9e}hr{border:0;border-top:2px dashed #cc9860;width:100%;margin:2px 0}#msg{min-height:24px}
@media(max-width:830px){section{grid-template-columns:1fr}aside{gap:9px}.grid{grid-template-columns:repeat(4,1fr)}header,footer{flex-wrap:wrap}h1{font-size:20px}article{padding:5px}main{width:96vw}#view{height:auto}}
aside{gap:8px}.grid{grid-template-columns:repeat(4,1fr);gap:4px}.grid button{font-size:12px;padding:5px 0}.grid canvas{width:44px}.styles button{font-size:13px;padding:6px 0}.styles canvas{width:60px;margin:auto}.styles{gap:5px}.styles button.on{box-shadow:0 0 0 2px #ce903b}aside b{font-size:14px}
</style><main><header><h1>海风小筑</h1><small id="save">小岛家园　·　本机存档</small></header><section><article><canvas id="view" width="320" height="216" aria-label="小木屋场景"></canvas></article><aside></aside></section><footer><span id="msg"></span><small id="help"></small></footer></main>`;
const $ = (s) => document.querySelector(s),
  v = $('#view'),
  c = v.getContext('2d'),
  side = $('aside'),
  key = 'island2d.housing.prototype.v1';
let data = { items: preset(), roof: 0, floor: 0, rug: true },
  inside = false,
  edit = false,
  tool = '',
  moving = -1,
  r = 0,
  hover = null,
  pos = door,
  dir = 3,
  history = [];
try {
  let d = JSON.parse(localStorage.getItem(key));
  if (d && valid(d.items) && ROOFS[d.roof]) data = d;
} catch {}
function msg(t) {
  $('#msg').textContent = t;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    $('#save').textContent = '✓ 已保存到本机';
  } catch {
    $('#save').textContent = '仅本次有效';
  }
}
function change(patch) {
  history.push(data);
  if (history.length > 60) history.shift();
  data = { ...data, ...patch };
  save();
}
function reset() {
  moving = -1;
  tool = '';
  r = 0;
  hover = null;
}
function toggle() {
  stopWalk();
  inside = !inside;
  edit = false;
  pos = door;
  dir = 3;
  reset();
  menu();
}
function mode() {
  stopWalk();
  edit = !edit;
  pos = door;
  reset();
  menu();
}
function undo() {
  if (!history.length) return msg('还没有可撤销的操作');
  data = history.pop();
  reset();
  save();
  menu();
  msg('已撤销上一步');
}
function button(label, fn, cls = '', parent = side) {
  let el = document.createElement('button');
  el.textContent = label;
  el.className = cls;
  el.onclick = fn;
  parent.append(el);
  return el;
}
function group(cls) {
  let el = document.createElement('div');
  el.className = cls;
  side.append(el);
  return el;
}
const choices = {};
const labels = {
  bed: ['海盐', '格纹', '星幕'],
  sofa: ['珊瑚', '青梨', '丝绒'],
  chair: ['原木', '软凳', '高背'],
  plant: ['阔叶', '仙人掌', '风铃花'],
  lamp: ['暖阳', '藤编', '星灯'],
  book: ['满架', '抽屉', '双门'],
  wall: ['木框', '竖栅', '星纹'],
  table: ['咖啡', '竹席', '星盘'],
};
function preview(el, k, style) {
  let icon = document.createElement('canvas');
  icon.width = 64;
  icon.height = 36;
  let ctx = icon.getContext('2d'),
    a = { k, style, r: 0, x: 0, y: 0 },
    [w, h] = size(a),
    scale = Math.min(1.5, 60 / (20 * w), 34 / (20 * h));
  ctx.translate(32 - 10 * w * scale, 18 - 10 * h * scale);
  ctx.scale(scale, scale);
  furniture(ctx, a);
  el.prepend(icon);
}
function menu() {
  side.innerHTML =
    '<h2>' + (!inside ? '海岸小木屋' : edit ? '布置房间' : '木屋里') + '</h2>';
  $('#help').textContent = edit
    ? 'R 旋转　Esc 取消　Ctrl + Z 撤销'
    : 'WASD / 方向键移动（室内）　E 进出';
  if (!inside) {
    side.insertAdjacentHTML(
      'beforeend',
      '<p>小岛南岸　·　木屋 01<br>室外 5 × 3　 /　 室内 13 × 8</p><hr><b>屋顶配色</b>',
    );
    let g = group('palette');
    ROOFS.forEach((col, i) => {
      let el = button(
        '',
        () => {
          change({ roof: i });
          menu();
        },
        data.roof === i ? 'on' : '',
        g,
      );
      el.style.background = col;
      el.title = ['砖红', '海蓝', '松绿', '胡桃', '葡萄', '蜜橙'][i] + '屋顶';
      el.setAttribute('aria-label', el.title);
    });
    side.insertAdjacentHTML(
      'beforeend',
      '<hr><p>进屋后，试试挪动家具，或从空房开始设计自己的家。</p>',
    );
    button('进入木屋　E', toggle, 'primary');
    msg('点击木屋或按 E 进门');
  } else if (!edit) {
    side.insertAdjacentHTML(
      'beforeend',
      '<p>从门口出发，走近窗边看看。想换个布局？进入装修后就可以移动家具。</p><hr>',
    );
    button('布置房间　B', mode, 'primary');
    button('回到庭院　E', toggle);
    msg('用方向键走动，或点击相邻的空地');
  } else {
    let g = group('grid');
    for (let [k, [name]] of Object.entries(catalog)) {
      let el = button(
        name,
        () => {
          reset();
          tool = k;
          menu();
        },
        tool === k ? 'on' : '',
        g,
      );
      preview(el, k, choices[k] ?? 0);
    }
    if (catalog[tool]) {
      const title = document.createElement('b');
      title.textContent =
        catalog[tool][0] + (moving < 0 ? ' · 选择款式' : ' · 原地换款');
      side.append(title);
      const row = group('row styles');
      labels[tool].forEach((label, i) => {
        let el = button(
          label,
          () => {
            choices[tool] = i;
            if (moving >= 0) {
              change({
                items: data.items.map((a, n) =>
                  n === moving ? { ...a, style: i } : a,
                ),
              });
            }
            hover = null;
            menu();
            msg(
              moving >= 0
                ? '已原地换款，Esc 结束选择'
                : '已选择' + label + '，点击空地摆放',
            );
          },
          (choices[tool] ?? 0) === i ? 'on' : '',
          row,
        );
        preview(el, tool, i);
      });
    }
    for (let pair of [
      [
        ['移动', 'move'],
        ['回收', 'erase'],
      ],
      [
        ['旋转', 'rotate'],
        ['撤销', 'undo'],
      ],
      [
        ['换地板', 'floor'],
        ['清空', 'empty'],
      ],
    ]) {
      let row = group('row');
      for (let [name, k] of pair)
        button(name, () => action(k), tool === k ? 'on' : '', row);
    }
    button(data.rug ? '收起地毯' : '铺上地毯', () => {
      change({ rug: !data.rug });
      menu();
    });
    button('恢复木屋模板', () => {
      change({ items: preset(), rug: true, floor: 0 });
      reset();
      menu();
      msg('已套用模板，可撤销');
    });
    button('完成装修', mode, 'primary');
    msg(
      tool === 'erase'
        ? '点击要回收的物品'
        : moving >= 0
          ? '选择空位放下家具'
          : catalog[tool]
            ? '点击空格摆放' + catalog[tool][0] + '，可连续摆放'
            : '点击家具移动，或选一件新品',
    );
  }
  draw();
}
function action(k) {
  if (k === 'undo') return undo();
  if (k === 'rotate') {
    if (!catalog[tool]) return msg('先选一件家具或点选房间里的物品');
    r = (r + 1) % 4;
    draw();
    return msg('朝向 ' + r * 90 + '°');
  }
  reset();
  if (k === 'floor') change({ floor: 1 - data.floor });
  else if (k === 'empty') change({ items: [], rug: false });
  else tool = k;
  menu();
  if (k === 'empty') msg('房间已清空，可撤销');
}
function candidate() {
  return { k: tool, style: choices[tool] ?? 0, x: hover[0], y: hover[1], r };
}
function others() {
  return data.items.filter((_, i) => i !== moving);
}
function draw() {
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (!inside) return garden(c, data.roof);
  room(c, data.floor, data.rug);
  if (edit)
    for (let x = 0; x < 13; x++)
      for (let y = 0; y < 8; y++) box(c, x * 20, y * 20, 19, 19, '#fff9c528');
  for (let a of data.items) {
    let [w, h] = size(a);
    box(c, a.x * 20 + 1, a.y * 20 + 3, w * 20, h * 20, '#55322642');
    furniture(c, a);
  }
  if (moving >= 0) {
    const item = data.items[moving],
      [w, h] = size(item);
    c.strokeStyle = '#fffa98';
    c.lineWidth = 2;
    c.strokeRect(item.x * 20 + 1, item.y * 20 + 1, w * 20 - 2, h * 20 - 2);
  }
  if (!edit) {
    const [x, y] = stride ? stride.from : pos;
    const f = stride?.progress ?? 1;
    avatar(
      c,
      Math.round((x + (pos[0] - x) * f) * 20) + 10,
      Math.round((y + (pos[1] - y) * f) * 20) + 18,
      dir,
      stride && f < 0.65 ? foot : 0,
    );
  } else if (hover) {
    if (catalog[tool]) {
      let a = candidate(),
        [w, h] = size(a);
      c.globalAlpha = 0.68;
      furniture(c, a);
      c.globalAlpha = 1;
      box(
        c,
        a.x * 20,
        a.y * 20,
        w * 20,
        h * 20,
        fits(others(), a) ? '#5aff9877' : '#ff224499',
      );
    } else
      box(
        c,
        hover[0] * 20,
        hover[1] * 20,
        20,
        20,
        tool === 'erase' ? '#ff224477' : '#fff5a288',
      );
  }
}
function coords(e) {
  let rect = v.getBoundingClientRect();
  return [
    Math.floor(((320 * (e.clientX - rect.left)) / rect.width - 30) / 20),
    Math.floor(((216 * (e.clientY - rect.top)) / rect.height - 42) / 20),
  ];
}
v.onpointermove = (e) => {
  if (edit) {
    hover = coords(e);
    draw();
  }
};
v.onpointerleave = () => {
  hover = null;
  draw();
};
let stride = null,
  foot = 3,
  request = 0;
const held = new Map();
function stopWalk() {
  cancelAnimationFrame(request);
  stride = null;
  held.clear();
}
window.onblur = () => {
  stopWalk();
  draw();
};
window.onkeyup = (e) => held.delete(e.key.toLowerCase());
function tick(now) {
  stride.progress = Math.min(1, Math.max(0, (now - stride.start) / 185));
  if (stride.progress < 1) {
    draw();
    request = requestAnimationFrame(tick);
    return;
  }
  stride = null;
  if (held.size) walk(...Array.from(held.values()).at(-1));
  else draw();
}
function walk(dx, dy) {
  if (stride) return;
  const x = pos[0] + dx,
    y = pos[1] + dy;
  dir = dx < 0 ? 1 : dx > 0 ? 2 : dy > 0 ? 0 : 3;
  if (x === 6 && y === 8) return toggle();
  if (
    !(x === door[0] && y === door[1]) &&
    !fits(data.items, { k: 'chair', x, y, r: 0 })
  )
    return draw();
  stride = { from: pos, start: performance.now(), progress: 0 };
  pos = [x, y];
  foot = 4 - foot;
  request = requestAnimationFrame(tick);
  draw();
}
v.onclick = (e) => {
  let [x, y] = coords(e);
  if (!inside) {
    if (x >= 4 && x <= 8 && y >= 0 && y <= 4) toggle();
    return;
  }
  if (!edit) {
    if (Math.abs(x - pos[0]) + Math.abs(y - pos[1]) === 1)
      walk(x - pos[0], y - pos[1]);
    return;
  }
  hover = [x, y];
  if (catalog[tool]) {
    let a = candidate(),
      list = others();
    if (!fits(list, a)) return msg('这里放不下，请避开门口、墙边和其他家具');
    change({ items: [...list, a] });
    if (moving >= 0) {
      reset();
      menu();
    } else hover = null;
    msg('已放好' + catalog[a.k][0]);
  } else {
    let index = data.items.findIndex((a) => hit(a, x, y));
    if (index < 0) return msg('请点选房间里的物品');
    if (tool === 'erase') {
      change({ items: data.items.filter((_, i) => i !== index) });
      msg('已回收，可撤销');
    } else {
      moving = index;
      tool = data.items[index].k;
      r = data.items[index].r;
      choices[tool] = data.items[index].style ?? 0;
      hover = null;
      menu();
    }
  }
  draw();
};
window.onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (e.ctrlKey && k === 'z' && edit) {
    e.preventDefault();
    return undo();
  }
  if (!e.repeat && k === 'e' && !edit) return toggle();
  if (!inside) return;
  if (!e.repeat && k === 'b') return mode();
  if (edit) {
    if (k === 'escape') {
      reset();
      menu();
    }
    if (k === 'r') action('rotate');
    return;
  }
  let d = {
    a: [-1, 0],
    d: [1, 0],
    s: [0, 1],
    w: [0, -1],
    arrowleft: [-1, 0],
    arrowright: [1, 0],
    arrowup: [0, -1],
    arrowdown: [0, 1],
  }[k];
  if (d) {
    e.preventDefault();
    if (!e.repeat) {
      held.set(k, d);
      walk(...d);
    }
  }
};
menu();
