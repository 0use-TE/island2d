// 核心：所有功能模块都只通过这里的接口打交道。改这里要单独评审（见 docs/模块约定.md）。
export * from './registry.js';
export * from './events.js';
export * from './features.js';
export * from './save.js';
export * from './sandbox.js';
