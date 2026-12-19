# 海风小筑

先登录 /studio，再打开 /studio/sandbox?scene=housing.cabin。训练场用独立 iframe 加载房间，退出请用浏览器返回。

- E 进出，室内用 WASD 或方向键走动，B 切换装修。
- 选择物品后点击地面摆放。按 Esc 取消选择，点击已有家具再点击空地即可移动。R 旋转，Ctrl+Z 撤销。
- 清空后可重新划分隔间，恢复模板会替换当前布置。门格禁止放置，未检查全部路径的连通性。
- 当前仅有一栋固定木屋。使用项目美术，家具原型独立绘制。未接入选址、资源消耗、联机或正式存档。
- 无对外事件。仅在本机浏览器 localStorage 的 island2d.housing.prototype.v1 保存 items（k、x、y、r）、roof、floor、rug。与离线文件的存档分开，清除浏览器数据会丢失。
