// 宠物目录（纯数据）：种类 → 品类、装扮、宠物窝。
// 只描述“是什么”，不含任何游戏状态或 DOM 操作；改数值不用碰逻辑。

export const SPECIES = {
  dog: { name: '狗', blurb: '热情好动，喜欢跟着主人到处跑。', slots: ['head', 'neck', 'back'] },
  cat: { name: '猫', blurb: '有自己的小脾气，舒服的窝比什么都重要。', slots: ['head', 'neck', 'back'] },
  hedgehog: { name: '刺猬', blurb: '害羞的小夜行客，喜欢安静、昏暗的角落。', slots: ['head', 'neck'] },
  bird: { name: '鸟', blurb: '爱唱歌也爱照镜子，需要高处和新鲜空气。', slots: ['head', 'neck', 'back'] },
  snake: { name: '蛇', blurb: '喜欢独处，晒太阳和温暖干燥的地方最合心意。', slots: ['head', 'neck'] },
};

export const RARITY = { 1: '常见', 2: '少见', 3: '稀有' };

// 环境 / 窝舍标签的中文名。户外标签由当前位置实时计算，室内标签来自选中的宠物窝。
export const TAGS = {
  grass: '草地', yard: '家门口', beach: '沙滩', waterside: '水边', stone: '石地', shade: '树荫', forest: '林间',
  sun: '晴天', rain: '雨天', night: '夜晚',
  soft: '柔软', cozy: '舒适', dry: '干燥', warm: '温暖', dark: '昏暗', high: '高处', airy: '通风',
};

export const SLOTS = { head: '头饰', neck: '颈饰', back: '背饰' };

// 食物名称只用于提示；真正的物品结算仍然使用游戏现有的 ITEMS / 背包。
export const FOOD_NAMES = {
  fish: '小鱼', bigfish: '大鱼', apple: '苹果', coconut: '椰子', flower: '野花', shell: '贝壳', berry: '草莓',
  radish: '萝卜', carrot: '胡萝卜', tomato: '番茄', pumpkin: '南瓜', corn: '玉米',
  grilledfish: '烤鱼', veggiesoup: '蔬菜汤', jam: '草莓酱', pie: '南瓜派', roastcorn: '烤玉米', cocodrink: '椰汁',
  radishseed: '萝卜种子', carrotseed: '胡萝卜种子', berryseed: '草莓种子', tomatoseed: '番茄种子', pumpkinseed: '南瓜种子', cornseed: '玉米种子',
};

const B = [
  {
    id: 'dog.corgi', species: 'dog', name: '柯基', rarity: 1, price: 380, tame: 0.62, metabolism: 1.15,
    desc: '短腿小牧牛，精力旺盛，最喜欢迈着小短腿跟在你身后。',
    diet: { foods: ['fish', 'apple', 'corn', 'grilledfish'], favorites: ['grilledfish'] },
    habitat: { outdoor: ['grass', 'yard'], indoor: ['soft', 'cozy'], avoid: ['rain'] },
    hobbies: ['捡球', '追飞盘'], social: { min: 6, max: 16, lonely: 3.2 },
    effect: { type: 'speed', value: 0.06, label: '小短腿带路：移动速度 +6%' },
    colors: { main: '#d99755', dark: '#9c6336', light: '#f3d6a1', belly: '#fff3da', accent: '#ffffff', eye: '#2d2118', nose: '#2d2118' },
    pattern: 'corgi',
  },
  {
    id: 'dog.shiba', species: 'dog', name: '柴犬', rarity: 2, price: 520, tame: 0.5, metabolism: 1.1,
    desc: '表情淡定、内心热情，喜欢在林间小路上散步。',
    diet: { foods: ['fish', 'apple', 'carrot', 'grilledfish', 'coconut'], favorites: ['grilledfish'] },
    habitat: { outdoor: ['grass', 'forest'], indoor: ['cozy', 'dry'], avoid: ['rain'] },
    hobbies: ['散步', '拔河'], social: { min: 5, max: 14, lonely: 2.6 },
    effect: { type: 'gather', items: ['wood'], chance: 0.15, label: '叼来木柴：采集木材 15% 概率 +1' },
    colors: { main: '#c88343', dark: '#8c572d', light: '#f0d1a1', belly: '#fff0d3', accent: '#fff5e4', eye: '#302218', nose: '#1f1712' },
    pattern: 'shiba',
  },
  {
    id: 'dog.labrador', species: 'dog', name: '拉布拉多', rarity: 2, price: 620, tame: 0.55, metabolism: 1.2,
    desc: '温柔的大胃王，最爱水边，乐于帮主人把鱼叼上岸。',
    diet: { foods: ['fish', 'bigfish', 'apple', 'corn', 'pie', 'veggiesoup'], favorites: ['bigfish'] },
    habitat: { outdoor: ['waterside', 'beach', 'grass'], indoor: ['soft', 'warm'], avoid: ['stone'] },
    hobbies: ['游泳', '巡回捡球'], social: { min: 7, max: 18, lonely: 3.5 },
    effect: { type: 'gather', items: ['fish', 'bigfish'], chance: 0.18, label: '捕鱼帮手：钓到鱼时 18% 概率 +1' },
    colors: { main: '#e2bd77', dark: '#ad8350', light: '#f8e4ba', belly: '#fff2d5', accent: '#5a3924', eye: '#2c2118', nose: '#201713' },
    pattern: 'labrador',
  },
  {
    id: 'cat.orange', species: 'cat', name: '橘猫', rarity: 1, price: 320, tame: 0.58, metabolism: 1.0,
    desc: '圆滚滚的晒太阳专家，橘色皮毛下藏着十足的贪吃心。',
    diet: { foods: ['fish', 'bigfish', 'coconut', 'grilledfish'], favorites: ['fish'] },
    habitat: { outdoor: ['yard', 'sun'], indoor: ['soft', 'warm'], avoid: ['rain'] },
    hobbies: ['逗猫棒', '晒太阳'], social: { min: 3, max: 9, lonely: 2.2 },
    effect: { type: 'gather', items: ['radish', 'carrot', 'berry', 'tomato', 'pumpkin', 'corn'], chance: 0.15, label: '菜园巡逻：收获作物 15% 概率 +1' },
    colors: { main: '#e49a47', dark: '#b16a2e', light: '#f6cc8a', belly: '#fff0d1', accent: '#fff5e5', eye: '#3b2a19', nose: '#e8958f' },
    pattern: 'orange',
  },
  {
    id: 'cat.tabby', species: 'cat', name: '狸花猫', rarity: 1, price: 380, tame: 0.52, metabolism: 1.0,
    desc: '机灵独立的捕猎小能手，最喜欢在树影和石缝间探险。',
    diet: { foods: ['fish', 'bigfish', 'apple', 'grilledfish'], favorites: ['bigfish'] },
    habitat: { outdoor: ['grass', 'forest', 'shade'], indoor: ['high', 'dry'], avoid: ['rain'] },
    hobbies: ['追激光', '爬架子'], social: { min: 2, max: 8, lonely: 1.8 },
    effect: { type: 'gather', items: ['stone', 'gem', 'fossil'], chance: 0.15, label: '石缝寻宝：采石/宝石/化石 15% 概率 +1' },
    colors: { main: '#8a8f88', dark: '#4d534e', light: '#c6c3b2', belly: '#dfe0cf', accent: '#5e645d', eye: '#262b24', nose: '#d39a8e' },
    pattern: 'tabby',
  },
  {
    id: 'cat.ragdoll', species: 'cat', name: '布偶猫', rarity: 3, price: 880, tame: 0.36, metabolism: 0.95,
    desc: '软乎乎的大美人，很黏人，需要很多很多的陪伴。',
    diet: { foods: ['bigfish', 'grilledfish', 'coconut', 'pie'], favorites: ['pie'] },
    habitat: { outdoor: ['yard', 'shade'], indoor: ['soft', 'cozy'], avoid: ['rain', 'night'] },
    hobbies: ['抱抱', '逗猫棒'], social: { min: 10, max: 22, lonely: 4.2 },
    effect: { type: 'gather', items: ['fish', 'bigfish'], chance: 0.2, label: '鱼缘很好：钓到鱼时 20% 概率 +1' },
    colors: { main: '#f2e8d8', dark: '#baa78e', light: '#fffaf0', belly: '#fffaf0', accent: '#7b6657', eye: '#4c8fbf', nose: '#e2a9a2' },
    pattern: 'ragdoll',
  },
  {
    id: 'hedgehog.african', species: 'hedgehog', name: '非洲迷你刺猬', rarity: 1, price: 260, tame: 0.55, metabolism: 0.95,
    desc: '胆小又好奇的小夜行客，喜欢在树荫和暮色里嗅来嗅去。',
    diet: { foods: ['apple', 'berry', 'carrot', 'tomato', 'corn', 'radish'], favorites: ['berry'] },
    habitat: { outdoor: ['forest', 'shade', 'night'], indoor: ['dark', 'cozy'], avoid: ['rain', 'sun'] },
    hobbies: ['嗅嗅探索', '滚小球'], social: { min: 1, max: 4, lonely: 1.0 },
    effect: { type: 'gather', items: ['radish', 'carrot', 'berry', 'tomato', 'pumpkin', 'corn'], chance: 0.15, label: '菜园小帮手：收获作物 15% 概率 +1' },
    colors: { main: '#8e6b4d', dark: '#5e4632', light: '#c8a987', belly: '#ecd6b1', accent: '#e6d5b8', eye: '#201711', nose: '#1c1511' },
    pattern: 'african',
  },
  {
    id: 'hedgehog.apricot', species: 'hedgehog', name: '杏色刺猬', rarity: 2, price: 520, tame: 0.42, metabolism: 0.95,
    desc: '柔和杏色的小刺球，比同类更爱宁静，讨厌被打扰。',
    diet: { foods: ['apple', 'berry', 'pie', 'corn', 'radish'], favorites: ['apple'] },
    habitat: { outdoor: ['grass', 'shade', 'night'], indoor: ['soft', 'cozy', 'dark'], avoid: ['rain', 'sun'] },
    hobbies: ['钻落叶堆', '滚小球'], social: { min: 1, max: 3, lonely: 0.8 },
    effect: { type: 'gather', items: ['apple', 'berry', 'coconut', 'radish', 'carrot'], chance: 0.2, label: '果园拾宝：收获果实和根茎 20% 概率 +1' },
    colors: { main: '#d6a674', dark: '#a1764d', light: '#f2d7b0', belly: '#fff0d1', accent: '#fff1d6', eye: '#2a1d13', nose: '#211812' },
    pattern: 'apricot',
  },
  {
    id: 'bird.budgie', species: 'bird', name: '虎皮鹦鹉', rarity: 1, price: 340, tame: 0.58, metabolism: 1.25,
    desc: '吱吱喳喳的小话痨，喜欢成群结伴，也爱对着镜子梳毛。',
    diet: { foods: ['berry', 'apple', 'corn', 'carrot', 'tomato'], favorites: ['berry'] },
    habitat: { outdoor: ['forest', 'yard', 'sun'], indoor: ['high', 'airy'], avoid: ['rain', 'night'] },
    hobbies: ['学说话', '照镜子'], social: { min: 5, max: 12, lonely: 3.0 },
    effect: { type: 'gather', items: ['radishseed', 'carrotseed', 'berryseed', 'tomatoseed', 'pumpkinseed', 'cornseed'], chance: 0.3, label: '眼尖找种子：收获种子 30% 概率 +1' },
    colors: { main: '#62b85a', dark: '#2e7c42', light: '#b6e36a', belly: '#e9f4b8', accent: '#f5dd4e', eye: '#1f241b', nose: '#e2b64a' },
    pattern: 'budgie',
  },
  {
    id: 'bird.cockatiel', species: 'bird', name: '玄凤鹦鹉', rarity: 2, price: 560, tame: 0.45, metabolism: 1.2,
    desc: '顶着可爱冠羽的歌手，心情好时会站在你肩头哼歌。',
    diet: { foods: ['apple', 'berry', 'corn', 'pie', 'veggiesoup'], favorites: ['apple'] },
    habitat: { outdoor: ['yard', 'sun'], indoor: ['high', 'warm'], avoid: ['rain', 'night'] },
    hobbies: ['唱歌', '荡秋千'], social: { min: 5, max: 12, lonely: 3.0 },
    effect: { type: 'speed', value: 0.04, label: '站在肩头指路：移动速度 +4%' },
    colors: { main: '#b8b7ae', dark: '#797c78', light: '#e9e3ce', belly: '#f4eedd', accent: '#f0cd4e', eye: '#281d17', nose: '#d9c6a1' },
    pattern: 'cockatiel',
  },
  {
    id: 'bird.java', species: 'bird', name: '文鸟', rarity: 1, price: 420, tame: 0.5, metabolism: 1.15,
    desc: '红嘴白脸的小精灵，喜欢水边草地和清脆的风铃。',
    diet: { foods: ['berry', 'apple', 'corn', 'tomato', 'pie'], favorites: ['corn'] },
    habitat: { outdoor: ['grass', 'waterside', 'sun'], indoor: ['cozy', 'airy'], avoid: ['rain', 'night'] },
    hobbies: ['啄谷粒', '玩铃铛'], social: { min: 4, max: 11, lonely: 2.6 },
    effect: { type: 'gather', items: ['radish', 'carrot', 'berry', 'tomato', 'pumpkin', 'corn'], chance: 0.12, label: '田间小帮手：收获作物 12% 概率 +1' },
    colors: { main: '#8e8277', dark: '#5b5049', light: '#d8d0c2', belly: '#f2ecdf', accent: '#c74035', eye: '#211a17', nose: '#e7b7a1' },
    pattern: 'java',
  },
  {
    id: 'snake.corn', species: 'snake', name: '玉米蛇', rarity: 2, price: 420, tame: 0.5, metabolism: 0.55,
    desc: '温顺的晒太阳爱好者，喜欢在暖石上把身体盘成一圈。',
    diet: { foods: ['fish', 'bigfish'], favorites: ['bigfish'] },
    habitat: { outdoor: ['stone', 'sun'], indoor: ['warm', 'dry'], avoid: ['rain', 'night'] },
    hobbies: ['盘绕晒太阳', '探索隧道'], social: { min: 0, max: 3, lonely: 0.6 },
    effect: { type: 'gather', items: ['fish', 'bigfish'], chance: 0.18, label: '冷血猎手：钓到鱼时 18% 概率 +1' },
    colors: { main: '#c96d45', dark: '#863f2c', light: '#e7a670', belly: '#f4d9a5', accent: '#f4cf6d', eye: '#241613', nose: '#2a1915' },
    pattern: 'corn',
  },
  {
    id: 'snake.ball', species: 'snake', name: '球蟒', rarity: 3, price: 760, tame: 0.36, metabolism: 0.5,
    desc: '安静的夜猫子，害怕强光，最喜欢躲进温暖的暗处。',
    diet: { foods: ['fish', 'bigfish', 'grilledfish'], favorites: ['bigfish'] },
    habitat: { outdoor: ['forest', 'shade'], indoor: ['warm', 'dark'], avoid: ['sun', 'rain'] },
    hobbies: ['蜷着休息', '盘树枝'], social: { min: 0, max: 2, lonely: 0.4 },
    effect: { type: 'gather', items: ['wood', 'stone'], chance: 0.2, label: '地脉感应：采集木材/石头 20% 概率 +1' },
    colors: { main: '#bd9d58', dark: '#705a35', light: '#e5d09a', belly: '#f0e2be', accent: '#6e4e2e', eye: '#241b12', nose: '#3a2d22' },
    pattern: 'ball',
  },
  {
    id: 'snake.king', species: 'snake', name: '加州王蛇', rarity: 2, price: 580, tame: 0.45, metabolism: 0.55,
    desc: '黑白相间的巡田小猎手，爱钻隧道，也爱追踪各种气味。',
    diet: { foods: ['fish', 'bigfish'], favorites: ['fish'] },
    habitat: { outdoor: ['grass', 'stone', 'sun'], indoor: ['dry', 'warm'], avoid: ['rain', 'night'] },
    hobbies: ['钻隧道', '追踪气味'], social: { min: 1, max: 4, lonely: 0.8 },
    effect: { type: 'gather', items: ['wood', 'stone'], chance: 0.15, label: '巡田小猎手：采集木材/石头 15% 概率 +1' },
    colors: { main: '#2e2c2f', dark: '#171618', light: '#77706d', belly: '#d8d0ba', accent: '#f3e9c4', eye: '#141011', nose: '#0f0c0d' },
    pattern: 'king',
  },
];

export const BREEDS = Object.fromEntries(B.map(b => [b.id, b]));
export const BREED_LIST = B;
export const SPECIES_ORDER = ['dog', 'cat', 'hedgehog', 'bird', 'snake'];

export function breedsOf(species) { return B.filter(b => b.species === species); }
export function foodName(id) { return FOOD_NAMES[id] || id; }

// ---------------------------------------------------------------- 装扮
// slots：能戴在哪些槽位；species：哪些种类能戴（不写 = 所有种类）；buy / craft 至少有一个。
export const OUTFITS = {
  collar_red: { id: 'collar_red', name: '红绳项圈', slot: 'neck', style: 'collar', color: '#d6493b', species: ['dog', 'cat'], buy: 80, craft: { flower: 2 }, desc: '手工编的红绳项圈，狗和猫戴上都很精神。' },
  scarf_leaf: { id: 'scarf_leaf', name: '叶子小围巾', slot: 'neck', style: 'scarf', color: '#5da449', species: null, buy: 120, craft: { flower: 4, wood: 1 }, desc: '用叶片缝成的小围巾，风一吹就轻轻飘。' },
  bell_gold: { id: 'bell_gold', name: '金色小铃铛', slot: 'neck', style: 'bell', color: '#f4c542', species: ['dog', 'cat'], buy: 160, craft: { shell: 3, stone: 1 }, desc: '走起路来叮当响，狗和猫专用。' },
  hat_straw: { id: 'hat_straw', name: '小草帽', slot: 'head', style: 'straw', color: '#e8c477', species: null, buy: 180, craft: { wood: 3, flower: 2 }, desc: '遮阳又透气的小草帽，谁戴都合适。' },
  bow_pink: { id: 'bow_pink', name: '粉红蝴蝶结', slot: 'head', style: 'bow', color: '#f29ab5', species: null, buy: 140, craft: { flower: 3 }, desc: '系在头顶的小蝴蝶结，可可爱爱。' },
  crown_flower: { id: 'crown_flower', name: '花环', slot: 'head', style: 'wreath', color: '#ef7a8a', species: null, buy: 260, craft: { flower: 6, berry: 2 }, desc: '编满小野花的花环，是岛上最受欢迎的装扮。' },
  back_satchel: { id: 'back_satchel', name: '小挎包', slot: 'back', style: 'satchel', color: '#b67945', species: ['dog', 'cat', 'hedgehog', 'bird'], buy: 220, craft: { wood: 4, stone: 2 }, desc: '能装一点小零食的迷你挎包，蛇不适合背。' },
};

// ---------------------------------------------------------------- 宠物窝
// 留在家里的宠物按所选的窝判定“室内栖息地”；玩家可以自由选择，适不适合由标签匹配算出。
export const BEDS = {
  basket: { id: 'basket', name: '藤编软窝', tags: ['soft', 'cozy', 'dry'], buy: 120, craft: { wood: 6, flower: 2 }, desc: '铺了干草的藤编窝，软乎乎又透气。' },
  kennel: { id: 'kennel', name: '木制小屋', tags: ['cozy', 'dry', 'warm'], buy: 220, craft: { wood: 10, stone: 4 }, desc: '遮风挡雨的小木屋，暖和有安全感。' },
  cattree: { id: 'cattree', name: '猫爬架', tags: ['high', 'soft', 'cozy'], buy: 280, craft: { wood: 8, stone: 2 }, desc: '带软垫的高台，喜欢登高的宠物会很喜欢。' },
  mossnest: { id: 'mossnest', name: '苔藓暗巢', tags: ['dark', 'cozy', 'dry'], buy: 180, craft: { wood: 4, flower: 6 }, desc: '藏在树荫里的苔藓窝，昏暗又安静。' },
  perch: { id: 'perch', name: '栖木架', tags: ['high', 'airy', 'dry'], buy: 200, craft: { wood: 8, flower: 2 }, desc: '通风的高位栖木，适合爱站在高处的宠物。' },
  terrarium: { id: 'terrarium', name: '暖石饲养箱', tags: ['warm', 'dry', 'dark'], buy: 320, craft: { stone: 10, wood: 4 }, desc: '铺了暖石的箱窝，温暖、干燥又避光。' },
  plushnest: { id: 'plushnest', name: '绒布暖窝', tags: ['soft', 'warm', 'cozy'], buy: 360, craft: { flower: 6, wood: 4, stone: 1 }, desc: '厚厚的绒布暖窝，最适合怕冷的小家伙。' },
};

export const OUTFIT_LIST = Object.values(OUTFITS);
export const BED_LIST = Object.values(BEDS);

export function outfitAllowed(outfit, species) { return !!outfit && (!outfit.species || outfit.species.includes(species)); }
