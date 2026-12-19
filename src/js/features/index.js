// 所有功能模块在这里登记一行。新模块：建 features/<id>/，写 index.js（defineFeature），再在这里加一行 import。
// 这是多人并行开发时唯一需要共同改的文件：只加自己那一行，不动别人的。
import './base/index.js';
import '../pets/manifest.js';
import './wreck/index.js';
import './vitals/index.js';
import './swim/index.js';
import './map/index.js';
import './camp/index.js';
import './forage/index.js';
