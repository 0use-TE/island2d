// 角色画风对比：几种不同比例 / 描边方式的角色，排版和游戏里的一样（7 帧 × 4 方向，每帧 16×32）
import { charSheet as oldSheet } from './art.js';
import { tmplSheet, FARM5, EYES, EYES_WIDE } from './farmer.js';
export { EYES, EYES_WIDE };
import { dark, light, mix } from './util.js';

// ---------------- Q 版大头：头占一半，大眼睛带高光，腮红
const CHIBI = {
  r0: 2, legRow: 24,
  body: {
    D: ['....SSSSSSSS....', '...SSSSSSSSSS...', '..SSSSSSSSSSSS..', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.',
      '.SSSWESSSSWESSs.', '.SSSEESSSSEESSs.', '.SSSEESSSSEESSs.', '.SRRSSSSSSSSRRs.', '.SSSSSSMMSSSSSs.', '..SSSSSSSSSSSs..', '...sSSSSSSSSs...', '.....ssssss.....',
      '....CCCCCCCc....', '...ACCCCCCCcA...', '...ACCCCCCCcA...', '...NCCCCCCCcN...', '....PPPPPPPp....', '....PPPPPPPp....'],
    U: ['....SSSSSSSS....', '...SSSSSSSSSS...', '..SSSSSSSSSSSS..', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.',
      '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.', '..SSSSSSSSSSSs..', '...sSSSSSSSSs...', '.....ssssss.....',
      '....CCCCCCCc....', '...ACCCCCCCcA...', '...ACCCCCCCcA...', '...NCCCCCCCcN...', '....PPPPPPPp....', '....PPPPPPPp....'],
    L: ['.....SSSSSSS....', '...SSSSSSSSSS...', '..SSSSSSSSSSSS..', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSS.', '.SSSSSSSSSSSSSs.', '.SSSSSSSSSSSSSs.',
      '.SWESSSSSSSSSSs.', '.SEESSSSSSSSSs..', '.SEESSSSSSSSSs..', '.SSRRSSSSSSSSs..', '.MSSSSSSSSSSs...', '..SSSSSSSSSSs...', '...sSSSSSSSs....', '.....sssss......',
      '.....CCCCCc.....', '.....CCAaCc.....', '.....CCAaCc.....', '.....CCNnCc.....', '.....PPPPPp.....', '.....PPPPPp.....'],
  },
  hair: {
    short: {
      F: ['................', '....HHHHHHHH....', '..HHHHLLHHHHHH..', '.HHHHLLHHHHHHHH.', '.HHHLLHHHHHHHHH.', '.HHLLHHHHHHHHDH.', '.HHLHHHHHHHHHDH.', '.HHHHDHHHHDHHHH.',
        '.HHHD.DHHD.DHHH.', '.HHD...HD...DHH.', '.HH..........HH.', '.HD..........DH.', '.H............H.'],
      S: ['................', '.....HHHHHHH....', '...HHHHLLHHHHH..', '..HHHLLHHHHHHHH.', '.HHHLLHHHHHHHHH.', '.HHLHHHHHHHHHHH.', '.HDHHDHHHHHHHHH.', '.D..D.DHHHHHHHH.',
        '.......DHHHHHHH.', '........HHHHHHH.', '.........D.HHHH.', '...........HHHD.', '...........HHD..'],
      B: ['................', '....HHHHHHHH....', '..HHHHLLHHHHHH..', '.HHHHLLHHHHHHHH.', '.HHHLLHHHHHHHHH.', '.HHLLHHHHHHHHHH.', '.HHHHHHHHHHHHHH.', '.HHHHHHHHHHHHHH.',
        '.HHHHHHHHHHHHHH.', '.HHDHHHDHHHDHHH.', '.HHHHHHHHHHHHHH.', '.HHHHHHHHHHHHHH.', '.HDHHHDHHHDHHDH.', '..HHHHHHHHHHHH..', '...HHHHHHHHHH...'],
    },
    long: { F: [1, 14, 10, 24], B: [1, 14, 13, 24], S: [8, 14, 9, 24] },
  },
};
// ---------------- 修长写实：小头、宽肩、长腿，细胳膊
const TALL = {
  r0: 2, legRow: 24,
  body: {
    D: ['......SSSS......', '.....SSSSSS.....', '....SSSSSSSS....', '....SSSSSSSs....', '....SSESSESs....', '....SSESSESs....', '....SSSSSSSs....', '.....SSSSSs.....',
      '......ssss......', '......ssss......', '....CCCWWCCc....', '...ACCCCCCCca...', '...ACCCCCCCca...', '...ACCCCCCCca...', '...KCCCCCCCck...', '...KCCCCCCCck...',
      '...KccccccccK...', '...NPPPPPPPpN...', '...nPPPPPPPpn...', '....PPPPPPPp....', '....PPp..PPp....', '....PPp..PPp....'],
    U: ['......SSSS......', '.....SSSSSS.....', '....SSSSSSSS....', '....SSSSSSSs....', '....SSSSSSSs....', '....SSSSSSSs....', '....SSSSSSSs....', '.....SSSSSs.....',
      '......ssss......', '......ssss......', '....CCCCCCCc....', '...ACCCCCCCca...', '...ACCCCCCCca...', '...ACCCCCCCca...', '...KCCCCCCCck...', '...KCCCCCCCck...',
      '...KccccccccK...', '...NPPPPPPPpN...', '...nPPPPPPPpn...', '....PPPPPPPp....', '....PPp..PPp....', '....PPp..PPp....'],
    L: ['......SSSS......', '.....SSSSSS.....', '....SSSSSSSS....', '...SSSSSSSSs....', '...SESSSSSSs....', '..SSESSSSSSs....', '...SSSSSSSs.....', '....SSSSSSs.....',
      '.....ssss.......', '......sss.......', '.....CCCCc......', '....CCCCCCc.....', '....CCAaCCc.....', '....CCAaCCc.....', '....CCKkCCc.....', '....CCKkCCc.....',
      '....ccKkccc.....', '.....PNnPPp.....', '.....PPPPPp.....', '.....PPPPPp.....', '.....PPPPp......', '.....PPPPp......'],
  },
  hair: {
    short: {
      F: ['................', '......HHHH......', '.....HHLLHH.....', '....HHLHHHHH....', '...HHLHHHHHHH...', '...HHHHDHHDHH...', '...HD.......H...', '...H........H...'],
      S: ['................', '......HHHH......', '.....HHLLHH.....', '....HHLHHHHH....', '...HHLHHHHHHH...', '...HDHHDHHHHH...', '........HHHHH...', '.........HHH....'],
      B: ['................', '......HHHH......', '.....HHLLHH.....', '....HHLHHHHH....', '...HHLHHHHHHH...', '...HHHHHHHHHH...', '...HHDHHHDHHH...', '....HHHHHHHH....', '.....HHDHHH.....', '......HHHH......'],
    },
    long: { F: [3, 12, 6, 17], B: [4, 11, 7, 17], S: [8, 12, 5, 17] },
  },
};

// ---------------- 写实田园：小头、偏写实的比例，衣服头发三四层明暗，颜色压暗一点（更泥土气）
const FARM2 = {
  r0: 3, legRow: 24,
  body: {
    D: ['......SSSS......', '.....SSSSSS.....', '....SSSSSSSS....', '....SSSSSSSs....', '....SSSSSSSs....', '....SSESSESs....', '....SSESSESs....',
      '....SSSSsSSs....', '....sSSSSSss....', '.....sSSSSs.....', '......ssss......', '......sxxs......', '....YCCWWCCc....', '..AaYCCCCCCcAa..',
      '..AaYCCCCCCcAa..', '..AaCCCCCcCcAa..', '..KkCCCCCCccKk..', '..KkCCcCCCccKk..', '..KkcccccccXKk..', '..NnPPPPPPpqNn..', '..nnPPPPPPpqnn..'],
    U: ['......SSSS......', '.....SSSSSS.....', '....SSSSSSSS....', '....SSSSSSSs....', '....SSSSSSSs....', '....SSSSSSSs....', '....SSSSSSSs....',
      '....SSSSSSSs....', '....sSSSSSss....', '.....sSSSSs.....', '......ssss......', '......sxxs......', '....YCCCCCCc....', '..AaYCCCCCCcAa..',
      '..AaYCCCCCCcAa..', '..AaCCCcCCCcAa..', '..KkCCCCCCccKk..', '..KkCCCCcCccKk..', '..KkcccccccXKk..', '..NnPPPPPPpqNn..', '..nnPPPPPPpqnn..'],
    L: ['......SSSS......', '.....SSSSSS.....', '....SSSSSSSS....', '...SSSSSSSSs....', '...SSSSSSSSs....', '...SESSSSSSs....', '..SSESSSSSSs....',
      '...SSSSSSSs.....', '....sSSSSss.....', '.....SSSss......', '......sss.......', '......xss.......', '.....YCCCc......', '.....YCAaCc.....',
      '.....YCAaCc.....', '.....CCAaCX.....', '.....CCKkcX.....', '.....CCKkcX.....', '.....ccNncX.....', '.....PPPPpq.....', '.....PPPPpq.....'],
  },
  hair: {
    short: {
      F: ['................', '......HHHH......', '....HHLLHHHh....', '...HHLLHHHHHh...', '...HLHHHHHHHh...', '...HHHHhHHHhh...', '...HhHh.HhHHh...', '...Hh......Hh...', '...h........h...'],
      S: ['................', '......HHHH......', '....HHLLHHHh....', '...HHLLHHHHHh...', '...HLHHHHHHHHh..', '...HhHHhHHHHHh..', '...h.h.HHHHHHh..', '.......hHHHHh...', '........h.HHh...', '..........hh....'],
      B: ['................', '......HHHH......', '....HHLLHHHh....', '...HHLLHHHHHh...', '...HLHHHHHHHh...', '...HHHHHHHHHh...', '...HHhHHHhHHh...', '...HHHHhHHHHh...', '...hHHHHHHHhh...', '....hHHhHHhh....', '.....hhhhhh.....'],
    },
    long: { F: [3, 12, 8, 18], B: [3, 12, 9, 18], S: [8, 12, 7, 18] },
  },
};

// ---------------- 浓郁描边：深色硬描边、胳膊和身体分开描、头发蓬松带亮高光，暗部偏紫、亮部偏暖
const FARM3 = {
  r0: 3, legRow: 24, eyes: true,
  body: {
    D: ['.....SSSSSS.....', '....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...',
      '...SSSSSSSSSs...', '...SSSSSSSSss...', '....sSSSSSss....', '.....ssssss.....', '......xxxx......', '..AAYCCWWCCcAA..', '.Aa.YCCCCCCc.Aa.',
      '.Aa.YCCCCCcc.Aa.', '.Aa.CCCCCcCc.Aa.', '.Kk.CCCCCCcX.Kk.', '.Kk.CccCCccX.Kk.', '.Nn.cccccccX.Nn.', '.nn.PPPPPPpq.nn.', '....PPPPPPpq....'],
    U: ['.....SSSSSS.....', '....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...',
      '...SSSSSSSSSs...', '...SSSSSSSSss...', '....sSSSSSss....', '.....ssssss.....', '......xxxx......', '..AAYCCCCCCcAA..', '.Aa.YCCCCCCc.Aa.',
      '.Aa.YCCCCCcc.Aa.', '.Aa.CCCcCCCc.Aa.', '.Kk.CCCCCCcX.Kk.', '.Kk.CCcCCccX.Kk.', '.Nn.cccccccX.Nn.', '.nn.PPPPPPpq.nn.', '....PPPPPPpq....'],
    L: ['......SSSSS.....', '.....SSSSSSS....', '....SSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '..SSSSSSSSSSs...', '..SSSSSSSSSSs...',
      '.SSSSSSSSSSs....', '..SSSSSSSSss....', '...sSSSSSss.....', '.....ssss.......', '......xxs.......', '.....YCCCc......', '....YCCCCcX.....',
      '....YCCCCcX.....', '....CCCCccX.....', '....CCCcccX.....', '....cccccXX.....', '....cccccXX.....', '.....PPPPpq.....', '.....PPPPpq.....'],
  },
  armS: ['......OOO.......', '.....OAaO.......', '.....OAaO.......', '.....OKkO.......', '.....OKkO.......', '.....ONnO.......', '......OO........'], armRow: 15,
  hair: {
    short: {
      F: ['................', '.....HHHHHH.....', '...HHHLLLHHHh...', '..HHLLVLLHHHHh..', '..HLLVLHHHHHHh..', '.HHLHHHHHHHHhhh.', '.HHHHHHhHHHHHhh.', '.HhHhHhHHhHhHhh.',
        '..Hh........hH..', '..Hh........hH..', '..h..........h..'],
      S: ['................', '......HHHHH.....', '....HHHLLLHHh...', '...HHLLVLLHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHhh.', '.HHHHhHHHHHHHhh.', '.Hh.HhhHHHHHHhh.',
        '..h..h.hHHHHHh..', '........hHHHHh..', '.........hHHh...', '..........hh....'],
      B: ['................', '.....HHHHHH.....', '...HHHLLLHHHh...', '..HHLLVLLHHHHh..', '..HLLVLHHHHHHh..', '.HHLHHHHHHHHhhh.', '.HHHHHHhHHHHHhh.', '.HHhHHHHHhHHHhh.',
        '.HHHHhHHHHHhHhh.', '..HhHHHhHHHHhh..', '..hHHhHHHhHHhh..', '...hhHHHHHHhh...', '.....hhhhhh.....'],
    },
    long: { F: [1, 14, 9, 20], B: [2, 13, 11, 20], S: [8, 13, 8, 20] },
  },
};

// ---------------- 大头侧分：头更大更宽、身子更短，刘海斜着扫过额头，两格宽的眼睛 + 鼻子嘴巴
const FARM4 = {
  r0: 2, legRow: 24, eyes: true, eyeSet: 'wide', eyeF: [4, 11], eyeS: 3, eyeY: 9,
  face: { F: [[7, 11, 'x'], [7, 12, 'M'], [8, 12, 'M']], S: [[2, 12, 'M'], [1, 11, 'x']] },
  body: {
    D: ['....SSSSSSSS....', '...SSSSSSSSSS...', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSs..', '..SSSSSSSSSSSs..', '..SSSSSSSSSSSs..',
      '..SSSSSSSSSSSs..', '..SSSSSSSSSSss..', '...SSSSSSSSss...', '....sSSSSSss....', '.....ssssss.....', '......xxxx......', '..AAYCCWWCCcAA..', '.Aa.YCCCCCCc.Aa.',
      '.Aa.YCCCCCcc.Aa.', '.Kk.CCCCCCcX.Kk.', '.Nn.cccccccX.Nn.', '.nn.PPPPPPpq.nn.', '....PPPPPPpq....', '....PPPPPPpq....'],
    U: ['....SSSSSSSS....', '...SSSSSSSSSS...', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSs..', '..SSSSSSSSSSSs..', '..SSSSSSSSSSSs..',
      '..SSSSSSSSSSSs..', '..SSSSSSSSSSss..', '...SSSSSSSSss...', '....sSSSSSss....', '.....ssssss.....', '......xxxx......', '..AAYCCCCCCcAA..', '.Aa.YCCCCCCc.Aa.',
      '.Aa.YCCCcCcc.Aa.', '.Kk.CCCCCCcX.Kk.', '.Nn.cccccccX.Nn.', '.nn.PPPPPPpq.nn.', '....PPPPPPpq....', '....PPPPPPpq....'],
    L: ['.....SSSSSSS....', '....SSSSSSSSS...', '...SSSSSSSSSSS..', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSS..', '..SSSSSSSSSSSs..', '.SSSSSSSSSSSSs..', '.SSSSSSSSSSSSs..',
      '.SSSSSSSSSSSs...', '..SSSSSSSSSss...', '...SSSSSSSss....', '....sSSSSss.....', '......ssss......', '......xxs.......', '.....YCCCc......', '....YCCCCcX.....',
      '....CCCCccX.....', '....CCCcccX.....', '....cccccXX.....', '.....PPPPpq.....', '.....PPPPpq.....', '.....PPPPpq.....'],
  },
  armS: ['......OOO.......', '.....OAaO.......', '.....OAaO.......', '.....OKkO.......', '.....ONnO.......', '......OO........'], armRow: 16,
  hair: {
    short: {
      F: ['................', '....HHHHHHH.....', '...HHLLLHHHHH...', '..HHLLVLLHHHHh..', '.HHLLVLLHHHHHhh.', '.HLLHHHHHHHHHHh.', '.HHHHHHHHHHHhHh.', '.HHHHHHHHHhhSHh.',
        '.HHHHHHhhSSSSHh.', '.HHhSSSSSSSSShh.', '.Hh..........Hh.', '.Hh..........Hh.', '.h............h.'],
      S: ['................', '.....HHHHHH.....', '...HHHLLLHHHH...', '..HHLLVLLHHHHh..', '.HHLLVLLHHHHHHh.', '.HLLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '.HHhHHHHHHHHHHh.',
        '..hShhHHHHHHHHh.', '....S.hHHSSHHh..', '.......hHSSHh...', '........hhHh....'],
      B: ['................', '....HHHHHHH.....', '...HHLLLHHHHH...', '..HHLLVLLHHHHh..', '.HHLLVLLHHHHHhh.', '.HLLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '.HHHHhHHHHhHHHh.',
        '.HHHHHHHhHHHHhh.', '.HHhHHHHHHHHhHh.', '.HHHHHhHHHHHHhh.', '..HhHHHHHhHHhh..', '...hhHHHHHHhh...', '....hhhhhhhh....'],
    },
    long: { F: [1, 14, 10, 21], B: [2, 13, 13, 21], S: [8, 14, 9, 21] },
  },
};


export const STYLES = [
  { id: 'farm', name: '① 田园描边（现在的）', desc: '窄身子、大圆头、点状眼睛，用相邻颜色的深色描边。发型和服装选项最全。', sheet: l => oldSheet(l) },
  { id: 'soft', name: '② 柔和无描边', desc: '和 ① 同样的比例，但去掉描边，颜色直接贴着背景，看起来更软、更像水彩小人。', sheet: l => oldSheet(l, { outline: 'none' }) },
  { id: 'chibi', name: '③ Q 版大头', desc: '头占身高一半，大眼睛带白色高光，有腮红和小嘴。更可爱、更像动森那种感觉。', sheet: l => tmplSheet(CHIBI, l) },
  { id: 'toon', name: '④ 粗黑描边卡通', desc: '和 ③ 同样的大头，但用纯黑描边、平涂颜色，像卡通贴纸，远看最清楚。', sheet: l => tmplSheet(CHIBI, l, { outline: 'black', flat: true, eyeDark: true }) },
  { id: 'tall', name: '⑤ 修长写实', desc: '小头、宽肩、长腿、细胳膊，接近七头身的比例，气质更成熟。', sheet: l => tmplSheet(TALL, l) },
  { id: 'farm5', eyes: 'wide', hairs: true, clothes: true, name: '⑩ 田园比例（新）', desc: '按参考图量的比例：头 : 身子 : 腿 ≈ 12 : 9 : 8，头约 12 格宽，身子窄（8 格），胳膊垂到胯，脚上是 5 行高的厚靴子；头发分缕带发丝；衣服六种花样（T 恤口袋、格子衬衫、背心、条纹、背带裤、连衣裙）；八种发型：侧分、长发、丸子头、刺猬头、波波头、马尾、寸头、卷发。', sheet: l => tmplSheet(FARM5, l, { outline: 'dark', hue: true }) },
  { id: 'farm4', eyes: 'wide', name: '⑨ 大头侧分（新）', desc: '在 ⑧ 的基础上：头更大更宽、身子更短，刘海斜着扫过额头，两侧垂下鬓发；眼睛两格宽（上沿深色，下面眼白 + 眼珠颜色），加了鼻子和嘴。', sheet: l => tmplSheet(FARM4, l, { outline: 'dark', hue: true }) },
  { id: 'farm3', eyes: 'dot', name: '⑧ 浓郁描边（新）', desc: '深色硬描边，胳膊和身体之间也描一道线；头发蓬松、比脸宽，顶上有很亮的高光；颜色鲜艳，暗部偏紫、亮部偏暖黄；脚下有影子。', sheet: l => tmplSheet(FARM3, l, { outline: 'dark', hue: true }) },
  { id: 'farm2', name: '⑦ 写实田园（新）', desc: '照着星露那类游戏的方向画的原创角色：头小一些、比例偏写实，衣服头发有三四层明暗和褶皱，颜色压暗、偏泥土色，不那么卡通。', sheet: l => tmplSheet(FARM2, l, { muted: true }) },
  { id: 'tall2', name: '⑥ 修长无描边', desc: '⑤ 的比例去掉描边，更安静、更像插画。', sheet: l => tmplSheet(TALL, l, { outline: 'none' }) },
];
STYLES.unshift(...STYLES.splice(STYLES.findIndex(s => s.id === 'farm2'), 1)); STYLES.unshift(...STYLES.splice(STYLES.findIndex(s => s.id === 'farm3'), 1)); STYLES.unshift(...STYLES.splice(STYLES.findIndex(s => s.id === 'farm4'), 1)); STYLES.unshift(...STYLES.splice(STYLES.findIndex(s => s.id === 'farm5'), 1));   // 新的放最前面
