// 游戏里的角色（⑩ 田园比例）：16×32 一帧，7 帧 × 4 方向，和 art.js 的旧角色排版一样
import { P, LOOK_DEF } from './art.js';
import { dark, light, mix } from './util.js';

export const LEGS = {
  F: [['....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....BBb..BBb....', '...BBBb..BBBb...', '...bbbb..bbbb...'],
      ['....PPp..PPp....', '....PPp..PPp....', '...BBBb..PPp....', '...bbbb..PPp....', '.........BBBb...', '.........bbbb...'],
      ['....PPp..PPp....', '....PPp..PPp....', '....PPp..BBBb...', '....PPp..bbbb...', '...BBBb.........', '...bbbb.........']],
  S: [['.....PPPPp......', '.....PPPPp......', '.....PPPPp......', '....BBBBBb......', '...BBBBBBb......', '...bbbbbbb......'],
      ['.....PPPPp......', '....PPp.PPp.....', '...PPp...PPp....', '..BBBb...PPp....', '.BBBBb...BBBb...', '.bbbbb...bbbb...'],
      ['.....PPPPp......', '.....PPpPp......', '....PPp.PPp.....', '...BBBb.BBBb....', '..BBBBb.BBBb....', '..bbbbb.bbbb....']],
};

// 眼睛样式：以左眼为准（右眼镜像），dx/dy 相对眼睛位置；E 瞳孔 I 虹膜 W 眼白/高光 B 眉毛 l 眼皮
export const EYES = [
  { n: '圆眼', px: [[0, 0, 'E'], [0, 1, 'I'], [1, 1, 'W'], [-1, -1, 'B'], [0, -1, 'B']] },
  { n: '睫毛', px: [[-1, 0, 'E'], [0, 0, 'E'], [-1, -1, 'E'], [0, 1, 'I'], [1, 1, 'W']] },
  { n: '笑眼', px: [[-1, 1, 'E'], [0, 0, 'E'], [1, 1, 'E'], [-1, -1, 'B'], [0, -1, 'B']] },
  { n: '大眼', px: [[0, -1, 'E'], [1, -1, 'E'], [0, 0, 'W'], [1, 0, 'I'], [0, 1, 'I'], [1, 1, 'E']] },
  { n: '困倦', px: [[-1, 0, 'l'], [0, 0, 'l'], [1, 0, 'l'], [0, 1, 'E'], [1, 1, 'I'], [-1, -1, 'B'], [0, -1, 'B']] },
  { n: '锐利', px: [[-1, 0, 'E'], [0, 0, 'E'], [1, 0, 'E'], [0, 1, 'I'], [-1, -1, 'B'], [0, -1, 'B'], [1, -1, 'B'], [-2, -1, 'B']] },
]

// 眉毛（左眼为准，往右是鼻梁那一侧；dy 相对眼睛那一行）：自然 粗眉 细眉 挑眉 八字眉 无
export const BROWS = [[[0, -1], [1, -1]], [[-1, -1], [0, -1], [1, -1], [-1, -2], [0, -2]], [[-1, -2], [0, -2]], [[-1, -2], [0, -2], [1, -1]], [[-1, -1], [0, -1], [1, -2]], []];
// 两格宽的眼睛（左眼为准，往右是鼻梁那一侧）
export const EYES_WIDE = [
  { n: '圆眼', px: [[0, 0, 'E'], [1, 0, 'E'], [0, 1, 'W'], [1, 1, 'I']] },
  { n: '睫毛', px: [[-1, -1, 'E'], [-1, 0, 'E'], [0, 0, 'E'], [1, 0, 'E'], [0, 1, 'W'], [1, 1, 'I']] },
  { n: '笑眼', smile: 1, px: [[-1, 1, 'E'], [0, 0, 'E'], [1, 1, 'E']] },
  { n: '大眼', px: [[0, -1, 'E'], [1, -1, 'E'], [0, 0, 'W'], [1, 0, 'I'], [0, 1, 'I'], [1, 1, 'E']] },
  { n: '困倦', px: [[0, 0, 'l'], [1, 0, 'l'], [0, 1, 'E'], [1, 1, 'I']] },
  { n: '锐利', px: [[-1, 0, 'E'], [0, 0, 'E'], [1, 0, 'E'], [0, 1, 'W'], [1, 1, 'I']] },
];

// ---------------- 田园比例：头约 12 格宽、占身高四成多；身子窄（8 格），胳膊垂到胯；八种发型
export const FARM5 = {
  extras: true,   // 帽子、配饰、动作帧
  longHs: [1, 10, 15],   // 身后还有一大片长发的发型
  r0: 4, legRow: 23, hairDy: -1, legSideDx: 1, hairTex: true, clothes: true, eyes: true, eyeSet: 'wide', eyeF: [5, 10], eyeS: 3, eyeY: 9,
  face: { F: [], S: [[5, 11, 'r']] },
  sideEye: [[4, 9, 'E'], [4, 10, 'I'], [5, 9, 'W'], [5, 10, 'W']], lash: { hs: [1, 2, 4, 5], S: [[4, 8, 'E'], [5, 8, 'E'], [6, 8, 'E']], F: [[4, 8, 'E'], [11, 8, 'E']] },
  body: {'D': ['....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...sSSSSSSSss...', '....sSSSSSss....', '.....ssssss.....', '......xxxx......', '...AYCCWWCCca...', '...AaCCCCCcaa...', '...AaYCCCCcaa...', '..Aa.CCCCCc.aa..', '..Aa.CCCCcc.aa..', '.Aa..CCcCcc..aa.', '.NN..cccccc..NN.', '.Nn.PPPPPPPp.nn.'], 'U': ['....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '...sSSSSSSSss...', '....sSSSSSss....', '.....ssssss.....', '......xxxx......', '...AYCCCCCCca...', '...AaCCCCCcaa...', '...AaCCcCCcaa...', '..Aa.CCCCCc.aa..', '..Aa.CCCCcc.aa..', '.Aa..CcCCcc..aa.', '.NN..cccccc..NN.', '.Nn.PPPPPPPp.nn.'], 'L': ['......SSSSSS....', '.....SSSSSSSS...', '....SSSSSSSSSs..', '....SSSSSSSSSs..', '...SSSSSSSSSSs..', '...SSSSSSSSSSs..', '...SSSSSSSSSs...', '...SSSSSSSSSs...', '....SSSSSSSs....', '......ssss......', '......xxss......', '.....YCCCCc.....', '.....YCCCcX.....', '.....CCCCcX.....', '.....CCCCcX.....', '.....CCCccX.....', '.....CCcccX.....', '.....ccccXX.....', '.....PPPPPq.....']},
  armS: ['......AaX.......', '......AaX.......', '......AaX.......', '......AaX.......', '......AaX.......', '......AaX.......', '......NN........', '......Nn........'], armRow: 15,
  legs: {'F': [['....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....BBb..BBb....', '....bbb..bbb....'], ['....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....BBb..PPp....', '....bbb..BBb....', '.........bbb....'], ['....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....PPp..BBb....', '....BBb..bbb....', '....bbb.........']], 'S': [['.....PPPPq......', '.....PPPPq......', '.....PPPPq......', '.....PPPPq......', '.....PPPPq......', '....BBBBBb......', '....bbbbbb......'], ['.....PPPPq......', '....PPq.PPq.....', '....PPq.PPq.....', '...PPq...PPq....', '...PPq...PPq....', '..BBBBb..BBBb...', '..bbbbb..bbbb...'], ['.....PPPPq......', '.....PPqPq......', '.....PPqPq......', '....PPq.PPq.....', '....PPq.PPq.....', '...BBBBbBBBb....', '...bbbbbbbbb....']]},
  hairs: [{'F': ['................', '................', '......HHHHH.....', '....HHLLLHHHH...', '...HLLVLLHHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHHHHHhHh.', '..HHHHHHHHHh.Hh.', '..HHHHHHhh...Hh.', '..HHh........Hh.', '..Hh..........h.', '..h.............'], 'S': ['................', '................', '................', '.....HHHHHH.....', '...HHLLLHHHHH...', '..HLLVLLHHHHHh..', '..HLVLHHHHHHHHh.', '.HHLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '..HHhHHhHHHHHHh.', '..Hh..hHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHh..', '........hHHHh...', '.........hhh....'], 'B': ['................', '................', '......HHHHH.....', '....HHLLLHHHH...', '...HLLVLLHHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHhHHHHHhh.', '..HHHHHHHhHHHhh.', '..HHhHHHHHHHhHh.', '..HHHHHhHHHHHhh.', '..HhHHHHHHHhHhh.', '...hHHHHHHHHhh..', '....hhHHHHhh....', '......hhhh......']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLHHHHHH...', '..HHLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHh.hHHHhh.', '..HHhh.....hHHh.', '..Hh........hH..', '..Hh........hH..', '..h..........h..'], 'S': ['................', '................', '................', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '.HHhhhHHHHHHHHh.', '..h...hHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHh..', '........hHHHh...', '.........hhh....'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '..HLLHHHHLLHHHh.', '..HLHHHHHLHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHHhHHHHhh.', '..HHhHHHhHHhHhh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '....hhhhhhhhh...']}, {'F': ['......HHHH......', '.....HLLHHh.....', '.....HHHHHH.....', '...HHLLHHHHHH...', '..HHLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHh.hHHHhh.', '..HHhh.....hHHh.', '..Hh........hH..', '..Hh........hH..', '..h..........h..'], 'S': ['................', '.........HHH....', '........HLHHh...', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '.HHhhhHHHHHHHHh.', '..h...hHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHh..', '........hHHHh...', '.........hhh....'], 'B': ['......HHHH......', '.....HLLHHh.....', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '..HLLHHHHLLHHHh.', '..HLHHHHHLHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHHhHHHHhh.', '..HHhHHHhHHhHhh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '....hhhhhhhhh...']}, {'F': ['................', '....H..H..H.....', '...HH.HHHHHH.H..', '..HHHLHHLHHHHH..', '..HLLVLLHHHHHHh.', '.HHLHHHHHHHHHHhh', '..HHHHHHHHHHHHh.', '..HHHHHHHHHHHhh.', '..HhHhHHhHhHHhh.', '..H.h.h..h.h.Hh.', '..h..........h..'], 'S': ['................', '................', '................', '.....HHHHH.H....', '...HHLLLHHHHH.H.', '..HLLVLLHHHHHHh.', '..HLVLHHHHHHHHHh', '.HHLHHHHHHHHHHh.', '.HHHHHHHHHHHHHHh', '..HhHhHhHHHHHHh.', '..h..h.hHHHHHHHh', '.......hHHHHHHh.', '.......hHHHHHh..', '........hHHhh...'], 'B': ['................', '....H..H..H.....', '...HH.HHHHHH.H..', '..HHHLHHLHHHHH..', '..HLLVLLHHHHHHh.', '.HHLHHHHHHHHHHhh', '..HHHHHhHHHHHHh.', '..HHHHHHHhHHHhh.', '..HHhHHHHHHHhHh.', '..HhHHHhHHHHHhh.', '...hHhHHHhHHhh..', '....hhHhHhhh....', '......h..h......']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLHHHHHH...', '..HHLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHh.hHHHhh.', '..HHhh.....hHHh.', '..Hh........hH..', '.HHHhh.....hHHh.', '.HHh........hHH.', '.HHh........hHH.', '.HHh........hHH.', '.HHh........hHH.', '.HHh........hHH.', '.hhh........hhh.', '................'], 'S': ['................', '................', '................', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '.HHhhhHHHHHHHHh.', '..h...hHHHHHHHh.', '.......hHHHHHHh.', '......hHHHHHHHh.', '......hHHHHHHHh.', '......hHHHHHHHh.', '.......hhhhhhhh.'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '..HLLHHHHLLHHHh.', '..HLHHHHHLHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHHhHHHHhh.', '..HHhHHHhHHhHhh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '.HHhHHHHHhHHHHh.', '.HHHHHhHHHHhHHh.', '.HHhHHHHHhHHHHh.', '.HHHHHhHHHHhHHh.', '.hhhhhhhhhhhhhh.']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLHHHHHH...', '..HHLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHh.hHHHhHh', '..HHhh.....hHHHh', '..Hh........hHHh', '..Hh........hHHh', '..h..........hH.', '..............h.', '..............h.', '................', '................', '................', '................'], 'S': ['................', '................', '................', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '.HHHHHHHHHHHHHh.', '.HHhhhHHHHHHHHh.', '..h...hHHHHHHHHh', '.......hHHHHHHHh', '.......hHHHHHHHh', '........hHHHhHHh', '.........hhhHHh.', '............HHh.', '............Hh..', '............h...'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '..HLLHHHHLLHHHh.', '..HLHHHHHLHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHHhHHHHhh.', '..HHhHHHhHHhHhh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '....hhhHLhhhh...', '.......HL.......', '.......HL.......', '.......Hh.......', '.......Hh.......', '.......hh.......', '.......hh.......']}, {'F': ['................', '................', '................', '.....HHHHHH.....', '...HHHLHHHHHH...', '...HLHHHHHHHh...', '..HHHHHHHHHHhh..', '..Hh........hH..', '..h..........h..'], 'S': ['................', '................', '................', '................', '.......HHHH.....', '.....HHLHHHHh...', '....HLHHHHHHHh..', '....HHHHHHHHHh..', '....h..HHHHHHh..', '.......hHHHHHh..', '........hHHHh...', '.........hhh....'], 'B': ['................', '................', '................', '.....HHHHHH.....', '...HHHLHHHHHH...', '...HLHHHHHHHh...', '..HHHHHHHHHHhh..', '..HHHHHHHHHHhh..', '..HHHHHHHHHHhh..', '..hHHHHHHHHHhh..', '...hHHHHHHHhh...', '....hhhhhhhh....']}, {'F': ['................', '.....HH.HH......', '...HHHHHHHHHH...', '..HHLLHHLLHHHH..', '.HHLVLHLVLHHHHh.', '.HHHHHHHHHHHHHh.', '.HLHHLHHLHHLHHhh', '.HHHHHHHHHHHHHh.', '.HHhHHhHHhHHhHh.', '.HH.h..h..h..Hh.', '.HHh........hHh.', '.HHh........hHh.', '..hh........hh..'], 'S': ['................', '................', '......HH.HH.....', '....HHHHHHHHH...', '...HHLLHHLLHHH..', '..HHLVLHLVLHHHh.', '..HHHHHHHHHHHHHh', '.HLHHLHHLHHLHHHh', '.HHHHHHHHHHHHHHh', '.HHhHHhHHHHHHHHh', '..h..h.hHHHHHHHh', '.......hHHHHHHh.', '.......hHHHHHHh.', '........hhhhhh..'], 'B': ['................', '.....HH.HH......', '...HHHHHHHHHH...', '..HHLLHHLLHHHH..', '.HHLVLHLVLHHHHh.', '.HHHHHHHHHHHHHh.', '.HLHHLHHLHHLHHhh', '.HHHHHHHHHHHHHh.', '.HHhHHHhHHHhHHh.', '.HLHHLHHLHHLHHh.', '.HHHHHHHHHHHHHh.', '.HHhHHhHHhHHhHh.', '..hHHHHHHHHHHh..', '...hhhhhhhhhh...']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHHLHHLHHH...', '..HHLVLHHLVLHh..', '..HLLHHhhHHLHHh.', '..HLHHh..hHHHHh.', '..HHHh....hHHHh.', '..HHh......hHHh.', '..HHh......hHHh.', '..HH........HHh.', '..HH........HHh.', '..HHh......hHHh.', '...h........hh..'], 'S': ['................', '................', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLhHHHHHHHHHh.', '..Hh.hHHHHHHHHh.', '..h...hHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '........hHHHHh..', '.........hhhh...'], 'B': ['................', '................', '.....HHHHHH.....', '...HHHLHHLHHH...', '..HHLVLHHLVLHh..', '..HLLHHhHHLHHHh.', '..HLHHHhHHHHHHh.', '..HHHHHhHHHHHhh.', '..HHHHHhHHHHHhh.', '..HHhHHhHHHhHhh.', '..HHHHHhHHHHHhh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '....hhhhhhhh....']}, {'F': ['................', '................', '......HHHHH.....', '....HHLLLHHHH...', '...HLLVLLHHHHh..', '..HLLVLLHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..HHhhHHHHHHHhh.', '..Hh..hhHHHh.Hh.', '..Hh.........Hh.', '..h...........h.'], 'S': ['................', '................', '.......HHHHH....', '.....HHLLLHHH...', '....HLLVLLHHHh..', '...HLLVLHHHHHHh.', '...HLHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..HhHhHHHHHHHHh.', '...h..hHHHHHHhh.', '.......hHHHHHh..', '.......hHHHHh...', '........hHHh....', '.........hh.....'], 'B': ['................', '................', '......HHHHH.....', '....HHLLLHHHH...', '...HLLVLLHHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHhHHHHHhh.', '..HHHHHHHhHHHhh.', '..HHhHHHHHHHhHh.', '..HHHHHhHHHHHhh.', '..HhHHHHHHHhHhh.', '...hHHHHHHHHhh..', '....hhHHHHhh....', '......hhhh......']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLLHHHHH...', '..HHLVVLLHHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..HhDhDhDhDhDhh.', '..HH........HHh.', '..HH........HHh.', '..HH........HHh.', '..HH........HHh.', '..HH........HHh.', '..Hh........hHh.', '..h..........h..'], 'S': ['................', '................', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..hDhhHHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '........hhhhhh..'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '..HLLHHHHLLHHHh.', '..HLHHHHHLHHHHh.', '..HHHHHHhHHHHhh.', '..HHHHHHhHHHHhh.', '..HHhHHHhHHhHhh.', '..HHHHHHHHHHHhh.', '..HHHHHHHHHHHhh.', '..HHHHHHHHHHHhh.', '..HHhHHHHHHhHhh.', '..hhhhhhhhhhhhh.']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLLHHHHH...', '..HHLVLLHHHHHh..', 'DHHLLVLHHHHHHhHD', 'HDHLHHHHHHHHHhDh', 'HL.HHHHHHHHHHh.h', 'HL.HhhHHHHhhHh.h', 'HL.h........h..h', 'HL.h........h..h', 'HL............Hh', 'HL............Hh', 'HL............Hh', 'HH............hh', 'HH............hh', 'Hh............hh', '.h............h.'], 'S': ['................', '................', '.......HHHHH....', '.....HHLLLHHH...', '....HLLVLLHHHhH.', '...HLLVLHHHHHHHh', '...HLHHHHHHHHHHh', '..HHHHHHHHHHHHHh', '..HhHhHHHHHHHHHh', '...h..hHHHHHHHHh', '.......hHHHHHHHh', '.......hHHHHHhHh', '........hHHh.HHh', '.........hh..HHh', '.............Hh.', '.............h..'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', 'DHHLLHHHHLLHHHHD', 'HDHLHHHHHLHHHhDh', 'HL.HHHHHhHHHHh.h', 'HL.HHHHHhHHHHh.h', 'HL.HhHHHhHHhHh.h', 'HL.HHHHHHHHHHh.h', 'HL..hHHHHHHHh..h', 'HL...hhhhhhh...h', 'HL............Hh', 'HH............hh', 'HH............hh', 'Hh............hh', '.h............h.']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLHHHLHH...', '..HHLVLHHLVLHh..', '.HHLLHHHHHLHHHh.', '.HLHHHHHHHHHHHh.', '.HHHHHHhHHHHHHh.', '.HHhHhh.hhHhHHh.', '.HH.h.h..h.h.HH.', '.HHh.........HHh', '..Hh.........Hh.', '..HH........HHh.', '..Hh........hH..', '..h..........h..'], 'S': ['................', '................', '......HHHHHH....', '....HHLLHHHHHH..', '...HLVLHHHHHHHh.', '..HLLHHHHHHHHHHh', '..HLHHHHHHHHHHHh', '.HHHHHHHHHHHHHh.', '.HhHhhHHHHHHHHHh', '..h..h.hHHHHHHh.', '.......hHHHHHHHh', '.......hHHHHHHh.', '.......hHHHHHHHh', '........hHHHHHh.', '........hHhHhh..', '.........h.h....'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '.HHLLHHHHLLHHHh.', '.HLHHHHHHLHHHHhh', '.HHHHHHhHHHHHhh.', '.HHHHHHHhHHHHhhh', '.HHhHHHHhHHhHhh.', '.HHHHHHHHHHHHhhh', '..HHHHHHHHHHHhh.', '..HhHhHHHHhHhHh.', '...hHhHhhHhHhh..', '....h.h..h.h....']}, {'F': ['................', '................', '................', '....HHHHHHHH....', '...HLLLLLLLLHh..', '..HLVVVVVVLLHHh.', '..HHLLLLLLLHHHh.', '..HHh......hHHh.', '..Hh........hHh.', '..h..........h..'], 'S': ['................', '................', '................', '.....HHHHHHH....', '....HLLLLLLHHh..', '...HVVVVVLLHHHh.', '...HLLLLLLHHHHh.', '...hhHHHHHHHHHh.', '......hHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHHh.', '........hHHHHh..', '.........hhhh...'], 'B': ['................', '................', '................', '....HHHHHHHH....', '...HLLLLLLLLHh..', '..HLLHHHHHHLHHh.', '..HHHLLLLLLHHHh.', '..HHHHHHHHHHHhh.', '..HHLLLLLLLLHhh.', '..HHHHHHHHHHHhh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '....hhhhhhhh....']}, {'F': ['.....HHHHH......', '...HHLLLLHHH....', '..HLVVVLLLHHh...', '..HLLLLLHHHHHh..', '..HHHHHHHHHHHh..', '..HHHHHHHHHHHHh.', '..HHh......hHHh.', '..Hh........hHh.', '..h..........h..'], 'S': ['...HHHHH........', '..HLLLLHHH......', '..HVVLLHHHHH....', '...HLLHHHHHHHh..', '....HHHHHHHHHHh.', '....hHHHHHHHHHh.', '.....hhHHHHHHHh.', '.......hHHHHHHh.', '.......hHHHHHh..', '........hHHHh...', '.........hhh....'], 'B': ['................', '.....HHHHHH.....', '...HHLLLLLLHH...', '..HLLVVVVLLHHh..', '..HHLLLLLLHHHHh.', '..HHHHHHHHHHHHh.', '..HHHHHHHHHHHhh.', '..HHHHHhHHHHHhh.', '..HHhHHHHHHHhHh.', '..HHHHHHHHHHHhh.', '...hHHHHHHHHhh..', '....hhhhhhhh....']}, {'F': ['................', '................', '.....HHHHHH.....', '...HHLLHHHHHH...', '..HHLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHhHHHHHh.', '..HHHHHh.hHHHHh.', '.HHHHh....hhHHh.', '.HHHh......hHHHh', '..HHh.......hHHh', '.HHh........HHh.', '.HHh........hHHh', '..HHh.......HHh.', '.HHh.......hHHh.', '.HHh........HHh.', '..Hh.......hHh..', '..h.........h...'], 'S': ['................', '................', '......HHHHH.....', '....HHLLHHHHH...', '...HLVLHHHHHHh..', '..HLLHHHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HhHHHHHHHHHHh.', '..h.hHHHHHHHHHHh', '......hHHHHHHHh.', '.......hHHHHHHHh', '......hHHHHHHHh.', '.......hHHHHHHHh', '......hHHHHHHHh.', '.......hHHHHHHh.', '........hHhHhh..'], 'B': ['................', '................', '.....HHHHHH.....', '...HHLLHHLLHH...', '..HHLVLHHLVLHh..', '..HLLHHHHLLHHHh.', '..HLHHHHHLHHHHh.', '..HHHHHHhHHHHhh.', '.HHHHHHHhHHHHhhh', '..HHhHHHhHHhHhh.', '.HHHHHHHHHHHHhhh', '..HHHHHHHHHHHhh.', '.HHhHHHHHHHhHhhh', '..HHHHHHHHHHHhh.', '.HhHhHhHhHhHhHh.', '..h.h.h..h.h.h..']}, {'F': ['....HHHHHHHH....', '..HHLHHVHHLHHH..', '.HHLVHHLHHHHHHh.', 'HHLHHVHHHLHHHhHh', 'HLHHLHHHHHHLHHhh', 'HHVHHHHLHHHHHHHh', 'HHHHHLHHHHHLHHhh', 'HHHhHHHhhHHHhHHh', 'HHHh........hHHh', 'HHh..........hHh', '.Hh..........hh.', '.h............h.'], 'S': ['.....HHHHHHH....', '...HHLHHVHHLHH..', '..HLVHHLHHHHHHh.', '.HLHHVHHHLHHHHhh', '.HHHLHHHHHHLHHHh', '.HVHHHHLHHHHHHHh', '.HHHHLHHHHHLHHhh', '..hhHHHHHHHHHHHh', '.....hHHHHHHHHhh', '.......hHHHHHHh.', '.......hHHHHHhh.', '........hhhhh...'], 'B': ['....HHHHHHHH....', '..HHLHHVHHLHHH..', '.HHLVHHLHHHHHHh.', 'HHLHHVHHHLHHHhHh', 'HLHHLHHHHHHLHHhh', 'HHVHHHHLHHHHHHHh', 'HHHHHLHHHHHLHHhh', 'HHLHHHHHHLHHHHHh', 'HHHHHLHHHHHHHHhh', '.HHHHHHHLHHHHhh.', '..hHHHHHHHHHhh..', '....hhhhhhhh....']}],
  hair: { short: {'F': ['................', '................', '......HHHHH.....', '....HHLLLHHHH...', '...HLLVLLHHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHHHHHHhHh.', '..HHHHHHHHHh.Hh.', '..HHHHHHhh...Hh.', '..HHh........Hh.', '..Hh..........h.', '..h.............'], 'S': ['................', '................', '.......HHHHH....', '.....HHLLLHHH...', '....HLLVLLHHHh..', '...HLLVLHHHHHHh.', '...HLHHHHHHHHHh.', '..HHHHHHHHHHHHh.', '..HHHhHHHHHHHHh.', '...h.hhHHHHHHhh.', '.......hHHHHHh..', '.......hHHHHh...', '........hHHh....', '.........hh.....'], 'B': ['................', '................', '......HHHHH.....', '....HHLLLHHHH...', '...HLLVLLHHHHh..', '..HLLVLHHHHHHHh.', '..HLHHHHHHHHHHh.', '..HHHHHhHHHHHhh.', '..HHHHHHHhHHHhh.', '..HHhHHHHHHHhHh.', '..HHHHHhHHHHHhh.', '..HhHHHHHHHhHhh.', '...hHHHHHHHHhh..', '....hhHHHHhh....', '......hhhh......']}, long: { F: [2, 13, 9, 21], B: [2, 13, 12, 21], S: [8, 13, 9, 21] } },
};

// 让头发不那么圆滑：刘海分成尖尖的几缕，边上翘几撮，下半截加暗色发丝
function roughHair(hm, view, top) {
  const at = (x, y) => x >= 0 && x < 16 && y >= 0 && y < 32 ? hm[y * 16 + x] : null;
  const set = (x, y, k) => { if (x >= 0 && x < 16 && y >= 0 && y < 32) hm[y * 16 + x] = k; };
  let y0 = 32; hm.forEach((k, i) => { if (k) y0 = Math.min(y0, Math.floor(i / 16)); });
  const add = [];
  const sideV = view === 'S';
  for (let y = 0; y < 31; y++) for (let x = 0; x < 16; x++) {
    const k = at(x, y); if (!k) continue;
    // 刘海尖：额头那几行，下面不是头发的格子，隔一格往下多垂一格
    if (view === 'F' && y >= top + 1 && y <= top + 5 && !at(x, y + 1) && x >= 3 && x <= 12 && (x + y) % 2 === 0) add.push([x, y + 1, 'h']);
    // 两侧翘起的小撮
    if (!sideV && y >= y0 + 3 && y <= y0 + 9 && (y - y0) % 3 === 0) { if (view !== 'S' && !at(x - 1, y) && x > 0 && at(x + 1, y)) add.push([x - 1, y, 'h']); if (!at(x + 1, y) && x < 15 && at(x - 1, y)) add.push([x + 1, y, 'h']); }
    // 发丝：下半截有规律的暗线
    if (k === 'H' && y >= y0 + 3 && (x + (y >> 1)) % 3 === 0 && at(x, y - 1)) set(x, y, 'D');
  }
  // 头顶翘两根
  if (!sideV) { add.push([6, y0 - 1, 'H']); add.push([9, y0 - 1, 'h']); }
  for (const [x, y, k] of add) if (!at(x, y)) set(x, y, k);
}
// 衣服花样：按 ss（T 恤 / 长袖格子 / 背心 / 条纹 / 背带裤 / 连衣裙）在衣服和裤子的格子上重新上色
function dressUp({ g, kk, put, lk, C, sk, sh, pa, so, sd, view, side, back, t0, pantsY, legY }) {
  const ss = (lk.ss | 0) % 6, cream = '#efe2c4', creamD = '#cdbb98', brass = '#e8c45a';
  const shade = k => ({ C: 1, A: 1, Y: 1.12, W: 1, c: .8, a: .8, X: .64 })[k] ?? 1;
  const tone = (base, k) => { const f = shade(k); return f > 1 ? mix(base, '#fff6d0', .25) : f < 1 ? sd(base, f) : base; };
  const isShirt = k => 'CcAaYWX'.includes(k), isArm = k => k === 'A' || k === 'a';
  for (let y = t0; y < t0 + 7; y++) for (let x = 0; x < 16; x++) {
    const i = y * 16 + x, k = kk[i]; if (!k || !isShirt(k)) continue;
    const ty = y - t0, arm = isArm(k) || (side && x >= 6 && x <= 8 && k !== 'C' && k !== 'c' && k !== 'Y' && k !== 'X' ? false : false);
    let c = sh;
    if (ss === 0) {           // T 恤：罗纹领口、胸前小口袋、短袖
      if (k === 'W') c = sd(sh, .7);
      if (arm && ty >= 3) { g[i] = ty === 3 ? sd(sk, .86) : sk; continue; }
      if (arm && ty === 2) c = sd(sh, .72);
      if (!side && !back && ty === 2 && (x === 9 || x === 10)) c = sd(sh, .7);
    } else if (ss === 1) {    // 长袖格子衬衫
      const v = x % 3 === 0, h = ty % 3 === 1;
      c = v && h ? sd(sh, .5) : v || h ? sd(sh, .74) : (x + ty) % 4 === 0 ? mix(sh, cream, .25) : sh;
      if (k === 'W') c = cream;
    } else if (ss === 2) {    // 背心：里面浅色衬衫，前襟两颗扣子
      if (arm) { g[i] = ty <= 2 ? (ty === 2 ? creamD : cream) : sk; continue; }
      if (!side && !back && (x === 7 || x === 8)) { c = ty === 0 ? cream : creamD; g[i] = c; continue; }
      if (!side && !back && x === 6 && (ty === 2 || ty === 4)) { g[i] = brass; continue; }
      if (k === 'W') c = cream;
    } else if (ss === 3) {    // 条纹衫
      c = ty % 2 ? cream : sh; if (k === 'W') c = sd(sh, .7);
      if (arm && ty >= 4) { g[i] = sk; continue; }
    } else if (ss === 4) {    // 背带裤：胸前一块裤子布、两根背带、铜扣
      const bibX = side ? x >= 4 && x <= 8 : x >= 5 && x <= 10;
      if (arm && ty >= 3) { g[i] = sk; continue; }
      if (!arm && ((bibX && ty >= 2) || (!side && (x === 5 || x === 10) && ty < 2) || (side && x === 7 && ty < 2))) {
        c = pa; if (!side && !back && ty === 2 && (x === 5 || x === 10)) { g[i] = brass; continue; }
        if (!side && !back && ty === 4 && (x === 7 || x === 8)) c = sd(pa, .7);
      }
      if (k === 'W') c = cream;
    } else {                  // 连衣裙：白领子、腰带，下摆盖到膝盖
      if (k === 'W' || (!back && ty === 0 && x >= 6 && x <= 9)) { g[i] = cream; continue; }
      if (ty === 6) c = sd(sh, .62);
      if (arm && ty >= 3) { g[i] = sk; continue; }
    }
    g[i] = tone(c, k);
  }
  // 裤腰：皮带 + 铜扣（连衣裙变成裙摆）
  const ps = lk.ps | 0, skirt = ss === 5 || ps === 2, skirtC = ss === 5 ? sh : pa;
  for (let x = 0; x < 16; x++) {
    const i = pantsY * 16 + x, k = kk[i]; if (!k || !'Ppq'.includes(k)) continue;
    g[i] = skirt ? tone(skirtC, k === 'P' ? 'C' : 'c') : (!side && !back && x === 7 ? brass : x % 3 === 1 ? '#3a2418' : '#4a3020');
  }
  for (let y = legY; y < legY + 7; y++) for (let x = 0; x < 16; x++) {
    const i = y * 16 + x, k = kk[i]; if (!k) continue;
    if ('Ppq'.includes(k)) {
      if (skirt) continue;
      if (ps === 1 && y > legY + 1) g[i] = k === 'P' ? sk : sd(sk, .86);   // 短裤
    } else if (k === 'B' && (x + y) % 5 === 0) g[i] = mix(so, '#f0d8a8', .22);   // 鞋面一点高光
  }
  if (skirt) {   // 裙摆：盖住大腿，下沿一圈浅色
    // 侧面裙子从腰的前沿开始（女生第 6 列、男生第 5 列），只有裙摆最下面往前放 1 格
    const x0 = side ? 5 : 3, x1 = side ? 10 : 12;
    for (let y = pantsY; y <= legY + 2; y++) for (let x = (side ? x0 - (y === legY + 2 ? 1 : 0) : x0 + (y === pantsY ? 1 : 0)); x <= x1 - (!side && y === pantsY ? 1 : 0); x++) {
      if (y === pantsY && kk[y * 16 + x] && 'Nn'.includes(kk[y * 16 + x])) continue;   // 手挡在裙子前面
      const edge = x === x1 - (!side && y === pantsY ? 1 : 0);
      put(x, y, y === legY + 2 ? (ss === 5 ? cream : sd(skirtC, .7)) : edge ? sd(skirtC, .74) : skirtC, 'k');
    }
  }
}

// ---- 帽子：1 草帽 2 毛线帽 3 发带
function drawHat(put, hat, { sh, view, oy, hm }) {
  const side = view === 'S';
  if (hat === 1) {
    const st = '#e6c46a', sl = '#f4dc94', dk = '#b8913c', rb = dark(sh, .85);
    for (let i = -1; i <= 16; i++) { put(i, 5 + oy, i < 3 ? sl : i > 12 ? dk : st); if (i > -1 && i < 16) put(i, 6 + oy, dk); }
    for (let j = 1; j < 5; j++) for (let i = 3; i <= 12; i++) if (!(j === 1 && (i < 5 || i > 10))) put(i, j + oy, j === 4 ? rb : i < 6 ? sl : i > 10 ? dk : (i + j) % 3 === 0 ? dk : st);
  } else if (hat === 2) {
    const hc = mix(sh, '#f0e6d0', .35), hd = dark(hc, .75), hl = light(hc, .3);
    for (let j = 1; j < 6; j++) for (let i = 2; i <= 13; i++) if (!(j === 1 && (i < 4 || i > 11))) put(i, j + oy, (i + j) % 3 === 0 ? hl : i > 11 ? hd : hc);
    for (let i = 2; i <= 13; i++) put(i, 6 + oy, i % 2 ? hd : hc);
    put(7, oy, hl); put(8, oy, hl);
  } else if (hat === 3) {
    const hb = mix(sh, '#ffffff', .15);
    let row = 4 + oy; for (let i = 1; i <= 14; i++) if (hm[row * 16 + i]) put(i, row, i > 11 ? dark(hb, .75) : hb);
    if (view === 'F') { put(12, row - 1, hb); put(13, row - 1, light(hb, .3)); } else if (side) { put(13, row - 1, hb); put(14, row - 1, light(hb, .3)); }
  }
}
// ---- 配饰：1 眼镜 2 墨镜 3 雀斑 4 胡子
function drawAcc(put, acc, { view, oy, C, hr, sd }) {
  if (!acc || view === 'B') return;
  const side = view === 'S', p = (x, y, c) => put(x, y + oy, c);
  if (acc === 1 || acc === 2) {
    const fr = acc === 2 ? '#2a2430' : '#6a4a42', ln = '#2e2e44', gl = '#7a7aa8';
    const box = (x0) => {
      if (acc === 2) { for (let x = x0; x <= x0 + 3; x++) { p(x, 9, x === x0 ? gl : ln); p(x, 10, ln); } return; }
      for (let x = x0; x <= x0 + 3; x++) { p(x, 8, fr); p(x, 11, light(fr, .15)); } p(x0, 9, fr); p(x0, 10, fr); p(x0 + 3, 9, fr); p(x0 + 3, 10, fr);
    };
    if (side) { box(3); for (let x = 7; x <= 9; x++) p(x, 9, fr); } else { box(4); box(8); }
  } else if (acc === 3) {
    for (const [x, y] of side ? [[4, 11], [6, 11]] : [[4, 11], [6, 11], [9, 11], [11, 11]]) p(x, y, C.x);
  } else if (acc === 4) {
    const b = hr, bd = sd(hr, .8);
    if (side) { for (let x = 6; x <= 8; x++) p(x, 11, b); for (let x = 4; x <= 9; x++) p(x, 12, x % 2 ? bd : b); for (let x = 6; x <= 9; x++) p(x, 13, bd); }
    else { for (const x of [3, 12]) { p(x, 10, b); p(x, 11, b); } for (let x = 4; x <= 11; x++) p(x, 12, x === 7 || x === 8 ? bd : b); for (let x = 5; x <= 10; x++) p(x, 13, x % 2 ? bd : b); }
  }
}
// ---- 动作帧：4 双手举过头（挥工具前）5 往前劈下 6 招手
function drawAction(put, g, kk, f, { view, oy, sh, sk, C, ss, ax: [l, r] }) {
  if (f < 4) return;
  const side = view === 'S';
  const slv = ss === 2 ? '#efe2c4' : sh, slvD = dark(slv, .78), skD = dark(sk, .86);
  const clear = (cols, y0 = 15) => { for (const c of cols) for (const x of [c - 2, c - 1, c, c + 1, c + 2, c + 3]) for (let y = y0; y <= 22; y++) { const i = (y + oy) * 16 + x; if (kk[i] && 'AaKkNn'.includes(kk[i])) { g[i] = null; kk[i] = null; } } };
  const nD = dark(sk, .8);
  // 按像素表画一条胳膊：A 袖子 a 袖子暗面 K 皮肤 k 皮肤暗面 N 手 n 手暗面
  const arm = (pts) => { for (const [x, y, k] of pts) put(x, y, { A: slv, a: slvD, K: sk, k: skD, N: sk, n: nD }[k], k); };
  // 正面举起的胳膊：从肩膀斜着往上，手举过头顶两侧
  const upL = [[3, 15, 'A'], [2, 15, 'A'], [2, 14, 'A'], [1, 14, 'a'], [1, 13, 'A'], [2, 13, 'a'], [1, 12, 'K'], [2, 12, 'k'], [1, 11, 'K'], [2, 11, 'k'], [1, 10, 'K'], [2, 10, 'k'], [1, 8, 'N'], [2, 8, 'N'], [1, 9, 'N'], [2, 9, 'n']];
  const upR = upL.map(([x, y, k]) => [15 - x, y, k === 'A' ? 'a' : k === 'K' ? 'k' : k === 'N' && x === 1 ? 'n' : k]);
  if (!side) {
    // 举手时肩膀（第 15–17 行）留着，只擦掉下半截胳膊，身子不会变窄
    // 胳膊挪开后腰两边会露出空隙，用同一行身子的颜色补上，和肩膀一样 8 格宽
    const fillWaist = (left, right) => {
      for (let y = 18; y <= 21; y++) for (let x = 4; x <= 11; x++) {
        if ((x < 8 && !left) || (x >= 8 && !right)) continue;
        const i = y * 16 + x; if (g[i]) continue;
        let n = x; while (n > 0 && n < 15 && !g[y * 16 + n]) n += x < 8 ? 1 : -1;
        if (g[y * 16 + n]) { g[i] = g[y * 16 + n]; kk[i] = kk[y * 16 + n]; }
      }
    };
    if (f === 4) { clear([l, r], 18); fillWaist(1, 1); arm(upL); arm(upR); }
    else if (f === 6) { clear([r], 18); fillWaist(0, 1); arm(upR); }
    else {
      clear([l, r]); fillWaist(1, 1);      // 双手合在身前：先把腰补成和肩一样宽，再画胳膊
      for (const x of [l, l + 1, r, r + 1]) { put(x, 15, x > 8 ? slvD : slv); put(x, 16, x > 8 ? slvD : slv); put(x, 17, x > 8 ? slvD : slv); }
      for (const x of [l + 1, l + 2, r - 1, r]) put(x, 18, x > 8 ? slvD : slv);
      for (let x = l + 2; x <= r - 1; x++) put(x, 19, x <= l + 3 ? slv : x >= r - 2 ? slvD : x > 7 ? skD : sk);
      for (let x = 6; x <= 9; x++) { put(x, 20, sk); put(x, 21, skD); }
    }
  } else if (f === 4 || f === 6) {
    // 侧面举起：胳膊从肩膀往后上方抬，手在后脑勺上面（工具也画在那边）
    arm([[8, 16, 'A'], [9, 16, 'a'], [9, 15, 'A'], [10, 15, 'a'], [10, 14, 'A'], [11, 14, 'a'], [11, 13, 'K'], [12, 13, 'k'], [12, 12, 'K'], [13, 12, 'k'], [12, 11, 'K'], [13, 11, 'k'], [13, 9, 'N'], [14, 9, 'n'], [13, 10, 'N'], [14, 10, 'n']]);
  } else {
    // 侧面挥下去：胳膊斜着往前下方伸，手握在身前
    arm([[7, 16, 'A'], [8, 16, 'a'], [6, 17, 'A'], [7, 17, 'a'], [5, 18, 'A'], [6, 18, 'a'], [4, 19, 'K'], [5, 19, 'k'], [3, 20, 'N'], [4, 20, 'N'], [3, 21, 'N'], [4, 21, 'n']]);
  }
}

export function tmplSheet(T, look, o = {}) {
  const lk = Object.assign({}, LOOK_DEF, look);
  const mu = c => o.muted ? mix(c, '#7a6a56', .16) : c;
  const sd = (c, k) => o.hue ? mix(dark(c, k), '#3a2470', (1 - k) * .55) : dark(c, k), hl = (c, k) => o.hue ? mix(light(c, k), '#fff2b0', .35) : light(c, k);
  const flat = !!o.flat, sk = mu(lk.skin), hr = mu(lk.hair), sh = mu(lk.shirt), pa = mu(lk.pants), so = mu(lk.shoes);
  const C = {
    S: sk, s: flat ? sk : dark(sk, .86), E: o.eyeDark ? '#1a1416' : dark(lk.eye, .6), W: '#ffffff', R: mix(sk, '#f06a6a', .4), M: mix(sk, '#a04040', .5),
    C: sh, c: flat ? sh : dark(sh, .78), A: sh, a: flat ? sh : dark(sh, .78), K: sk, k: flat ? sk : dark(sk, .86), N: sk, n: flat ? sk : dark(sk, .86),
    P: pa, p: flat ? pa : dark(pa, .78), B: so, b: dark(so, .7),
    H: hr, L: flat ? hr : light(hr, .22), D: flat ? dark(hr, .88) : dark(hr, .72), h: dark(hr, .64),
    X: dark(sh, .62), Y: light(sh, .14), x: dark(sk, .72), q: dark(pa, .62), V: light(hr, .5), O: '#24181c',
  };
  if (o.hue) Object.assign(C, { s: sd(sk, .86), x: sd(sk, .72), c: sd(sh, .78), a: sd(sh, .78), X: sd(sh, .6), Y: hl(sh, .18), k: sd(sk, .86), n: sd(sk, .86), p: sd(pa, .76), q: sd(pa, .58), b: sd(so, .65), L: hl(hr, .26), V: hl(hr, .55), D: sd(hr, .7), h: sd(hr, .66), E: '#22161a' });
  const kind = (T.longHs || [1]).includes(lk.hs | 0) ? 'long' : 'short', PAD = o.pad | 0, FW = 16 + PAD * 2, PADY = PAD, FH = 32 + PADY;
  const frame = (dir, f) => {
    const g = new Array(16 * 32).fill(null), kk = new Array(16 * 32).fill(null), ext = new Map(), put = (x, y, c, k) => { if (!c || y < -PADY || y >= 32) return; if (y >= 0 && x >= 0 && x < 16) { g[y * 16 + x] = c; kk[y * 16 + x] = k || null; } else if (x >= -PAD && x < 16 + PAD) ext.set((y + PADY) * FW + x + PAD, c); };
    const side = dir === 'L', back = dir === 'U', view = side ? 'S' : back ? 'B' : 'F';
    const oy = f === 1 || f === 3 ? 1 : 0, step = f === 1 ? 1 : f === 3 ? 2 : 0;
    const rect = ([x0, x1, y0, y1], strand) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (y >= y1 - 1 && (x + y) % 3 === 0) continue; put(x, y + oy, (x + Math.floor(y / 3)) % 4 === 0 ? C.D : strand && x === x0 + 1 && y < y1 - 3 ? C.L : C.H); } };
    if (kind === 'long' && !back) rect(T.hair.long[view === 'S' ? 'S' : 'F']);     // 身后的长发
    const bodyRows = T.body[side ? 'L' : back ? 'U' : 'D'] /* 男女同一种体型 */, legSet = side ? (T.legs || LEGS).S : (T.legs || LEGS).F;
    const ldx = side ? T.legSideDx || 0 : 0;   // 侧面腿往后挪一点，后沿和后背齐平
    legSet[back ? [0, 2, 1][step] : step].forEach((r, j) => { for (let i = 0; i < 16; i++) if (r[i] !== '.') put(i + ldx, T.legRow + j, C[r[i]], r[i]); });
    bodyRows.forEach((r, j) => { for (let i = 0; i < 16; i++) if (r[i] !== '.') put(i, T.r0 + j + oy, C[r[i]], r[i]); });
    if (side && T.armS && !(T.extras && f >= 4)) { const sx = f === 1 ? -1 : f === 3 ? 1 : 0; T.armS.forEach((r, j) => { for (let i = 0; i < 16; i++) if (r[i] !== '.') put(i + sx, T.armRow + j + oy, C[r[i]], r[i]); }); }
    if (T.clothes) dressUp({ g, kk, put, lk, C, sk, sh, pa, so, sd, view, side, back, oy, t0: T.r0 + 11 + oy, pantsY: T.r0 + 18 + oy, legY: T.legRow });
    const hm = new Array(16 * 32).fill(null), hairOut = [];   // hairOut：超出 16×32 的头发（发髻顶、侧面后脑），画到留白里
    (T.hairs ? T.hairs[(lk.hs | 0) % T.hairs.length] : T.hair.short)[view].forEach((r, j) => { for (let i = 0; i < 16; i++) if (r[i] !== '.') { const xx = i + (side ? T.hairSideDx || 0 : 0), yy = j + oy + (T.hairDy || 0); if (xx < 16 && yy >= 0) hm[yy * 16 + xx] = r[i]; else hairOut.push([xx, yy, r[i]]); } });
    if (side && T.sideFill && (lk.hs | 0) !== 6) {   // 侧面：后脑勺头发一直盖到脖子，刘海垂到眼睛上沿
      const top = T.r0 + oy;
      for (let x = 3; x < 16; x++) {
        let y0 = -1; for (let y = 0; y < 32; y++) if (hm[y * 16 + x]) { y0 = y; break; } if (y0 < 0) continue;
        const yEnd = x >= 8 ? top + 8 : x <= 6 ? top + 4 : top + 3;
        for (let y = y0; y <= yEnd; y++) { const k = kk[y * 16 + x]; if (!hm[y * 16 + x] && k && 'Ss'.includes(k)) hm[y * 16 + x] = y === yEnd ? 'h' : 'H'; }
      }
    }
    if (T.hairTex) roughHair(hm, view, T.r0 + oy);
    const hat = T.extras ? lk.hat | 0 : 0;
    if (hat === 1 || hat === 2) for (let i = 0; i < 16 * (hat === 1 ? 5 : 6); i++) if (hat === 1 || (i % 16 >= 2 && i % 16 <= 13)) hm[i] = null;   // 帽子盖住的头发
    hm.forEach((k, idx) => { if (k && idx >= 0) put(idx % 16, Math.floor(idx / 16), C[k]); });
    for (const [x, y, k] of hairOut) if (!(hat === 1 || (hat === 2 && x >= 2 && x <= 13))) put(x, y, C[k]);
    if (hat) drawHat(put, hat, { sh, view, oy, hm });
    if (kind === 'long' && back) rect(T.hair.long.B, true);
    if (T.eyes && !back) {
      const set = T.eyeSet === 'wide' ? EYES_WIDE : EYES, ey = set[(lk.ey | 0) % set.length], EC = { E: '#1e1418', I: dark(lk.eye, .9), W: '#fff8ee', B: o.hue ? sd(hr, .55) : dark(hr, .55), l: o.hue ? sd(sk, .7) : dark(sk, .7), x: C.x, M: C.M, r: mix(sk, '#e87070', .28) };
      const draw = (x0, y0, m) => { for (const [dx, dy, k] of ey.px) put(x0 + dx * m, y0 + dy + oy, EC[k]); };
      const [ex1, ex2] = T.eyeF || [5, 10], eyY = T.eyeY || 9;
      if (side && T.sideEye) { for (const [x, y, k] of ey.smile ? [[3, 10, 'E'], [4, 9, 'E'], [5, 10, 'E']] : T.sideEye) put(x, y + oy, EC[k]); } else if (side) draw(T.eyeS || 3, eyY, 1); else { draw(ex1, eyY, 1); draw(ex2, eyY, -1); }
      if (T.face) for (const [x, y, k] of T.face[side ? 'S' : 'F']) put(x, y + oy, EC[k]);
      if (ey.smile && !side) { put(ex1 - 1, eyY + 2 + oy, EC.r); put(ex2 + 1, eyY + 2 + oy, EC.r); }
      const bw = BROWS[(lk.bs | 0) % BROWS.length], bup = ey.px.some(p => p[1] < 0) ? -1 : 0, BC = lk.brow || EC.B;     // 眉毛：大眼往上挪一格
      for (const [dx, dy] of bw) { if (side) put((T.eyeS || 3) + 1 + dx, eyY + dy + bup + oy, BC); else { put(ex1 + dx, eyY + dy + bup + oy, BC); put(ex2 - dx, eyY + dy + bup + oy, BC); } }
      if (T.lash && (lk.sex | 0) === 1 && !ey.smile) for (const [x, y, k] of T.lash[side ? 'S' : 'F']) put(x, y + oy, EC[k]);
    }
    if (T.extras) { drawAcc(put, lk.acc | 0, { view, oy, C, hr: lk.beard || hr /* 胡子颜色可以单独设，没设就跟发色 */, sd, sk }); drawAction(put, g, kk, f, { view, oy, sh, sk, C, ss: lk.ss | 0, sd, ax: [3, 11] }); }
    const line = new Set(), out = new P(FW, FH), at = (x, y) => { const bx = x - PAD, by = y - PADY; return (by >= 0 && bx >= 0 && bx < 16 && g[by * 16 + bx]) || ext.get(y * FW + x); };
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const c = at(x, y); if (c) { out.set(x, y, c); continue; }
      if (o.outline === 'none') continue;
      let n = null; for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < FW && yy < FH && at(xx, yy)) { n = at(xx, yy); break; } }
      if (n) { out.set(x, y, o.outline === 'black' ? '#1a1416' : o.outline === 'dark' ? '#24181c' : mix(dark(n, .4), '#2b1d1a', .45)); line.add(y * FW + x); }
    }
    // 一像素宽的尖（比如长发分出来的一缕）下面会挂一个孤零零的描边点，看着像多出来的脏点：去掉
    for (const i of line) {
      const x = i % FW, y = (i / FW) | 0, has = (xx, yy) => xx >= 0 && yy >= 0 && xx < FW && yy < FH && (at(xx, yy) || line.has(yy * FW + xx));
      if (at(x, y - 1) && !has(x - 1, y) && !has(x + 1, y) && !has(x, y + 1)) out.d[i] = 0;
    }
    return out;
  };
  const sheet = new P(FW * 7, FH * 4);
  for (let f = 0; f < 7; f++) { sheet.blit(frame('D', f), f * FW, 0); const l = frame('L', f); sheet.blit(l, f * FW, FH); sheet.blit(l.flip(), f * FW, FH * 2); sheet.blit(frame('U', f), f * FW, FH * 3); }
  return sheet.canvas();
}

// 游戏用：⑩ 的角色图
// 每帧 20×34：中间 16×32 是人，左右和上面各留 2 格，给超出去的帽檐、发髻
export const CW = 20, CH = 34;
export function charSheet(look = {}) { return tmplSheet(FARM5, look, { outline: 'dark', hue: true, pad: 2 }); }
