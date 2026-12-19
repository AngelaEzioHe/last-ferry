# 港区环境材质 · 06A

在[维修仓库与药房的组装代码](../src/world/surfaces.ts)看两个样板。游戏坐标以米为单位，+Y 向上。仓库看 (-60, -3) 的配电柜和柜后水线，药房从 (71, 46) 斜看右窗，再低头看脚印和雨篷倒影。切换手电检查边缘，退到街上看轮廓。

## 选用哪条路径

- 普通道具走 [World.prop](../src/world/world.ts)，按名称和换色复用模型，在 40 米分区内实例化。静态盒体按 26 米分区合批。[Batch.add](../src/graphics/models.ts) 只保留位置、法线、索引和颜色，合并后无法还原材质槽或印刷 UV。未选中的道具继续用 Engine.metal。
- [便利店](TIDE-MART.md) 的 environment() 独立保留印刷面。Ink、LInk 的 UV 仍映射到 [tidePrint](../src/world/tidePrint.ts) 的 2048² 图集。复用印刷时传已有图集和灯组，保留图格名和 0–1 UV。不要把印刷面送入下面的边缘遮罩，也不要为每个道具重画图集。06A 没有新增印刷面。
- [SurfaceBatch](../src/graphics/weathering.ts) 在合批前按槽写入 finish 和 UV。与便利店共用[参数表、顶点着色器和贴花函数](../src/graphics/environment.ts)、港区光照、噪声和雾。第四分量在这条路径中表示表面类别，便利店仍用它表示印刷覆盖。不同顶点属性的几何不能混批。透明窗、贴地水膜和不透明面分别合批，整座城镇共用一套材质。低画质保留底色、锈蚀、水线、玻璃透明度与水膜，省去细划痕、凝露颗粒和细法线扰动的视觉贡献。

## 参数

前三个数依次为金属度、粗糙度、磨损或遮罩强度。玻璃第三项是基础不透明度。前两项与 [Blender 材质前缀](../blender/environment.py) 对齐。材质名末六位仍是 RGB。

| 语义 | 金属度 | 粗糙度 | 强度 | 作用与范围 |
| --- | ---: | ---: | ---: | --- |
| Metal | 0.85 | 0.28 | 0.55 | 仓库柜壳和背板。边缘掉漆，向下锈蚀，斜划痕露出金属 |
| Resin | 0 | 0.46 | 0.15 | 仓库开关和线缆。接触处磨亮 |
| Concrete | 0 | 0.79 | 0.87 | 柜后混凝土、地面工作区。竖面有水线和盐迹，水平面有湿斑 |
| Glass | 0.05 | 0.12 | 0.10 | 药房两扇临街玻璃。边缘起雾、凝露下垂，掠视时反光增强 |
| Asphalt | 0 | 0.88 | 0.94 | 药房门前 8 × 5 米。沥青颗粒、脚印和积水，复用平面倒影 |
| Wood | 0 | 0.68 | 0.58 | 顺纹条带与横向磨痕，仅定义 |
| Plaster | 0 | 0.93 | 0.73 | 灰泥受潮、局部剥落，仅定义 |
| Wall | 0 | 0.86 | 1 | 通用潮墙，样板未铺设。便利店保留原算法 |
| L | 0 | 0.32 | 0.12 | 柜体指示灯，保留自发光 |

## 接入示例

在分区函数内使用已传入的 materials。以下示例假设已有 w、materials、T 和 SurfaceBatch，坐标是局部坐标。相邻静态件可在 build 前连续加入。用不同矩阵重复同一小件时，优先对 build 返回的 geometry 使用 InstancedMesh。

```ts
const batch = new SurfaceBatch()
batch.surface(new T.BoxGeometry(1.2, 0.8, 0.06), new T.Matrix4(), '46606a', 'Metal')
batch.surface(new T.BoxGeometry(1, 0.08, 0.1), new T.Matrix4().makeTranslation(0, 0, 0.06), '838f91', 'Resin')
const mesh = batch.build(materials.solid)
mesh.position.set(-60, 1, -3)
w.group.add(mesh)
```

- 旧 GLB 按原槽名分类，例见 switchboard()。带 UV 的面使用原坐标，无 UV 的盒状零件按材质槽包围盒投影。一个槽包含多块独立面时，若需要每块单独锈边，应提供逐面 UV。手工模型用正向 0–1 UV，V 朝上。修改旧模型的颜色时同步核对开关、线缆、碎玻璃槽的映射。
- 只在组装时替换可见件。用 w.footprint 保留占地、遮蔽和交互 ID，不再同时调用原 w.prop。药房的 room 最后一个参数是门洞两侧各自让出的窗宽，墙体碰撞与 AI 视线仍覆盖整扇窗。门口走原通道。
- 玻璃用 materials.pane，贴地面用 materials.road，两者设 layers.set(1)，关闭深度写入，不进手电深度和倒影通道。路面先于其他透明物绘制。贴花在 512² 遮罩上使用独立种子 613，红通道控制底色，绿色控制水膜，蓝色控制遮蔽。新增路面时需分配对应遮罩区域，避免重复药房的鞋印。细节随距离衰减，远处跳过透明批次。

## 复测

根目录构建并启动开发服务后运行 `node tests/environment.mjs after`。证据在 `tests/results/06A-after/`。末尾加 `quick` 可跳过计时，另选输出名以保留原数据。起点使用改动前源码与相同脚本的 `before` 参数，保存在 `tests/results/06A-before/`。复用原基线时保留 navigation.json 以核对障碍、站点、补给和路径。八个全港机位、两区远中近景的坐标、朝向、雨雾与整帧数据见 shots.json，设备、资源量、冷启动和预热后采样见 metrics.json。两处拾取从预置起点按 W 前进，按 F 切换强光并长按 E，检查进度、任务标记和提示光。测试使用独立存档和固定步长。
