# Codex 组装提示词：军师提示组件

请在现有游戏界面中接入这套“军师提示”UI。不要用 HTML/CSS 重画边框、标题牌、箭头、纹理或当前中文字体；这些静态内容已经烘焙在 PNG 中，必须作为一个完整图层等比显示。

## 素材

- `adviser-hint-panel.png`：紧凑提示框，完整静态组件，原始尺寸 `1352 × 281`。
- `adviser-choice-panel-first-active.png`：带三项选择的完整组件，原始尺寸 `1535 × 380`，默认第一项选中。
- `choice-row-first-active.png`：仅在确实需要替换选项状态时使用的整条三联选项栏；不要再拆成三个按钮。
- `adviser-dialog-unified-preview.png`：视觉参考稿，不参与运行时布局。

## 统一布局规则

1. 组件使用绝对定位覆盖在战场画面之上，保持原始宽高比，禁止拉伸。
2. 默认以设计宽度缩放：`scale = min(1, availableWidth / assetWidth)`。
3. 两种组件的下箭头都代表锚点。定位时让箭头尖端对齐目标对象，而不是用图片左上角对齐。
4. 建议层级：战场内容 `<` 暗色可选遮罩 `<` 军师提示组件 `<` 透明交互热区。
5. 不要把标题“军师提示”、正文、边框、角花或箭头重新排版；不要加载另一套 Web 字体覆盖图片文字。

## 紧凑提示框

- 图片尺寸：`1352 × 281`
- 箭头尖端锚点约为：`(676, 280)`
- 推荐显示宽度：桌面端 `620–760px`
- 仅展示信息，无需内部按钮。整个组件可以设为 `pointer-events: none`。

## 选择对话框

- 图片尺寸：`1535 × 380`
- 箭头尖端锚点约为：`(768, 379)`
- 推荐显示宽度：桌面端 `760–980px`
- 在完整 PNG 上叠加三个透明按钮热区，热区坐标以原始图片尺寸为基准：

```ts
const choiceHotspots = [
  { id: "highPotential", x: 64,   y: 184, width: 450, height: 102 },
  { id: "allEmployees", x: 540,  y: 184, width: 450, height: 102 },
  { id: "department",   x: 1010, y: 184, width: 458, height: 102 },
];
```

热区的实际位置统一乘以当前图片缩放系数。透明按钮不得自带背景、边框、内边距或文字，避免与烘焙内容重影。

## 交互状态

- 默认态直接显示 `adviser-choice-panel-first-active.png`。
- hover/键盘焦点：只在对应热区内部绘制一层 `rgba(63, 205, 180, 0.10)`，并加 `1px` 青绿色内描边。
- 切换选中项时，保留整个对话框静态图；在所选热区左侧叠加一条随缩放变化的青绿色亮条，并给热区加青绿色内描边。不要移动或重排三个按钮。
- 如果后续制作了第二项、第三项的完整状态图，优先整图切换，不要拆标题与按钮重新组合。
- 支持 `Tab`、方向键和 `Enter/Space`，并为透明按钮提供可访问名称。

## React 结构建议

```tsx
<div className="adviser-dialog" style={positionStyle}>
  <img className="adviser-dialog__art" src={asset} alt="" draggable={false} />
  {choices.map((choice) => (
    <button
      key={choice.id}
      className="adviser-dialog__hotspot"
      aria-label={choice.label}
      aria-pressed={selected === choice.id}
      style={scaledHotspot(choice)}
      onClick={() => onSelect(choice.id)}
    />
  ))}
</div>
```

验收重点：任何分辨率下，标题牌不漂移、箭头始终对准锚点、中文不重影、三个热区与图中按钮完全重合。
