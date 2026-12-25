// 交互模式图表：8 种图表全部用 SVG 绘制。
//
// 几何计算复用从鸿蒙版移植过来的 GuncatUiPaint（纯逻辑，含比例尺、路径生成、
// 调色板、数值格式化），所以两种形态的数据表现是一致的；
// 只有"画"这一步换成了 SVG。
import { useEffect, useRef, useState } from 'react'
import { UiChartGeom, UiBox, UiScale, UiPoint, UiPalette, UiNum, UiPieLegend } from '@core/common/GuncatUiPaint'

export interface SeriesData {
  category: string
  values: number[]
}

/** 量测容器宽度：让 SVG 用真实像素坐标系绘制，文字不会被 viewBox 缩放拉变形 */
function useWidth(fallback: number): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (el === null) {
      return
    }
    const update = (): void => {
      const w = el.clientWidth
      if (w > 0) {
        setWidth(w)
      }
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

function Legend({ items }: { items: Array<{ label: string; color: string }> }) {
  if (items.length <= 1) {
    return null
  }
  return (
    <div className="gui-chart__legend">
      {items.map((it) => (
        <span className="gui-chart__legend-item" key={it.label}>
          <span className="gui-chart__swatch" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  )
}

function AxisLabels({ labels }: { labels: string[] }) {
  if (labels.length === 0) {
    return null
  }
  const first = labels[0]
  const last = labels[labels.length - 1]
  return (
    <div className="gui-chart__labels">
      <span>{first}</span>
      {labels.length > 2 ? <span>{labels[Math.floor(labels.length / 2)]}</span> : null}
      {labels.length > 1 ? <span>{last}</span> : null}
    </div>
  )
}

function Grid({ scale, box }: { scale: UiScale; box: UiBox }) {
  return (
    <g>
      {UiChartGeom.gridPaths(scale, 4, box).map((d, i) => (
        <path key={i} d={d} stroke={UiPalette.GRID} strokeWidth={1} fill="none" />
      ))}
    </g>
  )
}

function allValues(series: SeriesData[]): number[] {
  const out: number[] = []
  for (const s of series) {
    for (const v of s.values) {
      out.push(v)
    }
  }
  return out
}

// ===== 柱状图 =====

export function BarChartView({
  labels,
  series,
  variant,
  height = 200
}: {
  labels: string[]
  series: SeriesData[]
  variant?: string
  height?: number
}) {
  const [ref, width] = useWidth(480)
  if (series.length === 0 || labels.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  const box = UiBox.of(width, height)
  const scale = UiScale.of(allValues(series))
  const inner = box.innerW()
  const slot = inner / Math.max(1, labels.length)
  const groupCount = series.length
  const barW = Math.max(3, (slot * 0.66) / groupCount)
  const stacked = variant === 'stacked'

  let stackScale: UiScale | null = null
  if (stacked) {
    const totals: number[] = labels.map((_, i) =>
      series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0)
    )
    stackScale = UiScale.of(totals)
  }

  return (
    <div className="gui-chart" ref={ref}>
      <svg width={width} height={height}>
        <Grid scale={stacked && stackScale !== null ? stackScale : scale} box={box} />
        {labels.map((_, li) => {
          const slotStart = box.padL + slot * li
          let stackTop = box.baseY()
          return (
            <g key={li}>
              {series.map((s, si) => {
                const value = s.values[li] ?? 0
                const color = UiPalette.series(si)
                if (stacked && stackScale !== null) {
                  const h = (value / Math.max(stackScale.max, 1e-9)) * box.innerH()
                  const y = stackTop - h
                  stackTop = y
                  return (
                    <rect
                      key={si}
                      x={slotStart + slot * 0.17}
                      y={y}
                      width={slot * 0.66}
                      height={Math.max(0, h)}
                      fill={color}
                      rx={2}
                    >
                      <title>{`${s.category} · ${labels[li]}: ${UiNum.value(value)}`}</title>
                    </rect>
                  )
                }
                const h = (value / Math.max(scale.max, 1e-9)) * box.innerH()
                const x = slotStart + slot * 0.17 + barW * si
                return (
                  <rect
                    key={si}
                    x={x}
                    y={box.baseY() - h}
                    width={barW}
                    height={Math.max(0, h)}
                    fill={color}
                    rx={2}
                  >
                    <title>{`${s.category} · ${labels[li]}: ${UiNum.value(value)}`}</title>
                  </rect>
                )
              })}
            </g>
          )
        })}
      </svg>
      <Legend items={series.map((s, i) => ({ label: s.category, color: UiPalette.series(i) }))} />
      <AxisLabels labels={labels} />
    </div>
  )
}

// ===== 折线 / 面积 =====

export function LineChartView({
  labels,
  series,
  variant,
  area = false,
  height = 200
}: {
  labels: string[]
  series: SeriesData[]
  variant?: string
  area?: boolean
  height?: number
}) {
  const [ref, width] = useWidth(480)
  if (series.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  const box = UiBox.of(width, height)
  const scale = UiScale.of(allValues(series))
  const lineVariant = variant ?? 'linear'

  return (
    <div className="gui-chart" ref={ref}>
      <svg width={width} height={height}>
        <Grid scale={scale} box={box} />
        {series.map((s, si) => {
          const color = UiPalette.series(si)
          const d = area
            ? UiChartGeom.areaPath(s.values, scale, lineVariant, box)
            : UiChartGeom.linePath(s.values, scale, lineVariant, false, box)
          const dots: UiPoint[] = UiChartGeom.points(s.values, scale, box)
          return (
            <g key={si}>
              <path
                d={d}
                fill={area ? color : 'none'}
                fillOpacity={area ? 0.16 : 0}
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {dots.map((p, pi) => (
                <circle key={pi} cx={p.x} cy={p.y} r={2.6} fill={color}>
                  <title>{`${s.category} · ${labels[pi] ?? pi}: ${UiNum.value(s.values[pi] ?? 0)}`}</title>
                </circle>
              ))}
            </g>
          )
        })}
      </svg>
      <Legend items={series.map((s, i) => ({ label: s.category, color: UiPalette.series(i) }))} />
      <AxisLabels labels={labels} />
    </div>
  )
}

// ===== 横向条形图 =====

export function HorizontalBarChartView({
  labels,
  series
}: {
  labels: string[]
  series: SeriesData[]
}) {
  if (series.length === 0 || labels.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  const values = allValues(series)
  const max = Math.max(...values.map((v) => Math.abs(v)), 1e-9)
  const primary = series[0]

  return (
    <div className="gui-chart">
      <div className="gui-col" style={{ gap: 7 }}>
        {labels.map((label, i) => {
          const value = primary.values[i] ?? 0
          const pct = (Math.abs(value) / max) * 100
          return (
            <div key={i}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  marginBottom: 3
                }}
              >
                {/* 长名称完整换行、不截断; 数值列不参与收缩, 避免被长名称挤掉 */}
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{label}</span>
                <span style={{ fontWeight: 600, flexShrink: 0 }}>{UiNum.value(value)}</span>
              </div>
              <div
                style={{
                  height: 9,
                  borderRadius: 5,
                  background: 'var(--bg-sunken)',
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: UiPalette.series(0),
                    borderRadius: 5
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <Legend items={series.map((s, i) => ({ label: s.category, color: UiPalette.series(i) }))} />
    </div>
  )
}

// ===== 饼 / 环 =====

export function PieChartView({
  labels,
  values,
  variant,
  unit = ''
}: {
  labels: string[]
  values: number[]
  variant?: string
  // 第 4 个位置参数 unit(可选): 数值单位; 旧的三参程序不传时只显示百分比。
  unit?: string
}) {
  const [ref, width] = useWidth(320)
  if (values.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  const size = Math.min(width, 260)
  const cx = size / 2
  const cy = size / 2
  const outer = size / 2 - 6
  const donut = variant === 'donut' || variant === 'ring'
  const ratios = UiChartGeom.ratios(values)
  const starts = UiChartGeom.startRatios(ratios)
  // 合计/图例口径对齐上游: 只统计正数; 有 unit 才显示「带单位的具体值 · 百分比」,
  // 没有 unit 只显示百分比(不摆没有单位的裸数值); 环形中心合计在有 unit 时带单位。
  const total = UiPieLegend.total(values)
  const rows = UiPieLegend.rows(labels, values, unit)

  return (
    <div className="gui-chart" ref={ref}>
      <svg width={size} height={size}>
        {ratios.map((r, i) => {
          const color = UiPalette.category(i)
          const row = rows[i]
          const label = row !== undefined ? row.label : `#${i + 1}`
          const tip = UiPieLegend.tooltip(label, values[i] ?? 0, total, unit)
          return donut ? (
            <path
              key={i}
              d={UiChartGeom.arcAt(cx, cy, outer, starts[i], r)}
              stroke={color}
              strokeWidth={outer * 0.36}
              fill="none"
            >
              <title>{tip}</title>
            </path>
          ) : (
            <path key={i} d={UiChartGeom.wedgeAt(cx, cy, outer, starts[i], r)} fill={color}>
              <title>{tip}</title>
            </path>
          )
        })}
        {donut ? (
          <>
            <text
              x={cx}
              y={cy - 6}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={16}
              fontWeight={600}
              fill="currentColor"
            >
              {UiPieLegend.totalText(values)}
            </text>
            <text
              x={cx}
              y={cy + 11}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={10}
              style={{ fill: 'var(--text-muted)' }}
            >
              {UiPieLegend.totalCaption(unit)}
            </text>
          </>
        ) : null}
      </svg>
      <div className="gui-chart__legend gui-pie__legend">
        {rows.map((row, i) => (
          <span className="gui-chart__legend-item" key={i}>
            <span
              className="gui-chart__swatch"
              style={{ background: UiPalette.category(i) }}
            />
            <span className="gui-chart__legend-label">{row.label}</span>
            <span className="gui-chart__legend-value">{row.inlineValue}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

// ===== 径向（半环仪表） =====

export function RadialChartView({
  labels,
  values
}: {
  labels: string[]
  values: number[]
}) {
  const [ref, width] = useWidth(320)
  if (values.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  const size = Math.min(width, 240)
  const cx = size / 2
  const cy = size / 2
  const outer = size / 2 - 10
  const total = values.reduce((a, b) => a + b, 0)
  const ratios = UiChartGeom.ratios(values)
  const starts = UiChartGeom.startRatios(ratios)

  return (
    <div className="gui-chart" ref={ref}>
      <svg width={size} height={size}>
        {ratios.map((r, i) => (
          <path
            key={i}
            d={UiChartGeom.arcAt(cx, cy, outer, starts[i], r)}
            stroke={UiPalette.category(i)}
            strokeWidth={11}
            fill="none"
          >
            <title>{`${labels[i] ?? ''}: ${UiNum.value(values[i])}`}</title>
          </path>
        ))}
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={15}
          fontWeight={600}
          fill="currentColor"
        >
          {UiNum.compact(total)}
        </text>
      </svg>
      <div className="gui-chart__legend">
        {labels.map((label, i) => (
          <span className="gui-chart__legend-item" key={i}>
            <span className="gui-chart__swatch" style={{ background: UiPalette.category(i) }} />
            {label} {UiNum.percent(values[i], total)}
          </span>
        ))}
      </div>
    </div>
  )
}

// ===== 雷达图（多维对比） =====

// 桌面宽屏下的雷达画布: 220 的绘图盒 + 四周留白, 给贴顶点的维度名留出空间。
// 维度名按 UiChartGeom.radarLabelBoxes() 的定位框摆放: 顶部居中、左右按边缘对齐,
// 标签在各自框内居中并完整换行(过长就折成多行, 不截断)。
const RADAR_LAYOUT = {
  box: 220,
  radius: 70,
  canvasW: 320,
  canvasH: 260,
  labelW: 76,
  labelH: 44,
  labelGap: 6,
  fontSize: 10.5,
  lineHeight: 14
}

// 估算单行文本宽度并折行(中文/全角按 1 个字号、大写字母略窄、空格最窄)。
// 仅用于决定断行位置; 无论名称多长都完整保留每一行, 绝不做省略号截断。
function wrapRadarLabel(text: string, maxWidth: number, fontSize: number): string[] {
  const s = text.trim()
  if (s === '') {
    return ['']
  }
  const out: string[] = []
  let line = ''
  let width = 0
  for (const ch of Array.from(s)) {
    const code = ch.codePointAt(0) ?? 0
    let w = fontSize * 0.6
    if (code >= 0x2e80) {
      w = fontSize
    } else if (ch === ' ') {
      w = fontSize * 0.32
    } else if (code >= 65 && code <= 90) {
      w = fontSize * 0.66
    }
    if (line !== '' && width + w > maxWidth) {
      out.push(line)
      line = ''
      width = 0
    }
    line += ch
    width += w
  }
  if (line !== '') {
    out.push(line)
  }
  return out.length > 0 ? out : ['']
}

/**
 * 雷达图：多个维度上的一张「多边形指纹」。
 *
 * 为什么补这个：内核早就有完整几何（`UiChartGeom.radarGrid / radarSpokes / radarPoints /
 * polygonPath`，见 GuncatUiPaint），提示词里也明确把 `RadarChart` 列为「多维对比」的推荐组件
 * （`GuncatUiPrompt` 的能力对照表），但**渲染层没有它、组件库也没注册它** ——
 * 于是模型照着提示词写出来的 `RadarChart` 会被当成未知组件丢掉（`GuncatUiLang` 的校验
 * 会记一条「未知组件 RadarChart, 已忽略」），用户看到的是一块空白。
 * 上游也有这个不一致（它的 GuncatUiCharts 里有 GuncatUiRadarChart，但 GuncatUiLibrary 没注册），
 * 所以这是**有意补上的**一处：让提示词里承诺的能力真的存在。
 *
 * 归一化口径与上游一致（`GuncatUiView.seriesNorm`）：取所有序列里的**全局最大值**除之，
 * 而不是每根轴各归各的 —— 后者会让同一张图里的不同轴失去可比性。
 *
 * 维度名不再统一堆在图表下方：按上游 `UiChartGeom.radarLabelBoxes()` 的定位框贴在各自
 * 顶点外侧（顶部/底部居中、左右两侧按边缘对齐），一眼能看出哪个名字对应哪条轴。
 */
export function RadarChartView({
  labels,
  series
}: {
  labels: string[]
  series: SeriesData[]
}) {
  const [ref] = useWidth(320)
  const count = labels.length
  if (count === 0 || series.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  let max = 0
  for (const s of series) {
    for (const v of s.values) {
      if (v > max) {
        max = v
      }
    }
  }
  if (max <= 0) {
    max = 1
  }
  const norm = series.map((s) => s.values.map((v) => v / max))
  const offsetX = (RADAR_LAYOUT.canvasW - RADAR_LAYOUT.box) / 2
  const offsetY = (RADAR_LAYOUT.canvasH - RADAR_LAYOUT.box) / 2
  const boxes = UiChartGeom.radarLabelBoxes(
    count,
    RADAR_LAYOUT.radius,
    RADAR_LAYOUT.box,
    RADAR_LAYOUT.labelGap,
    RADAR_LAYOUT.labelW,
    RADAR_LAYOUT.labelH
  )
  const labelRows = labels.map((label, i) => {
    const box = boxes[i]
    const bx = box.x + offsetX
    const by = box.y + offsetY
    const wrapped = wrapRadarLabel(label, RADAR_LAYOUT.labelW, RADAR_LAYOUT.fontSize)
    const anchorX =
      box.align === 'start' ? bx : box.align === 'end' ? bx + box.w : bx + box.w / 2
    const textAnchor: 'start' | 'end' | 'middle' =
      box.align === 'start' ? 'start' : box.align === 'end' ? 'end' : 'middle'
    const centerY = by + box.h / 2
    const firstY = centerY - ((wrapped.length - 1) * RADAR_LAYOUT.lineHeight) / 2
    return { label, wrapped, anchorX, textAnchor, firstY }
  })

  return (
    <div className="gui-chart" ref={ref}>
      <svg
        viewBox={`0 0 ${RADAR_LAYOUT.canvasW} ${RADAR_LAYOUT.canvasH}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', maxWidth: RADAR_LAYOUT.canvasW, height: 'auto', margin: '0 auto' }}
      >
        <g transform={`translate(${offsetX} ${offsetY})`}>
          {UiChartGeom.radarGrid(count, RADAR_LAYOUT.radius, 4, RADAR_LAYOUT.box).map((d, i) => (
            <path key={`ring${i}`} d={d} stroke={UiPalette.GRID} strokeWidth={1} fill="none" />
          ))}
          {UiChartGeom.radarSpokes(count, RADAR_LAYOUT.radius, RADAR_LAYOUT.box).map((d, i) => (
            <path key={`spoke${i}`} d={d} stroke={UiPalette.GRID} strokeWidth={1} fill="none" />
          ))}
          {norm.map((values, si) => (
            <path
              key={`series${si}`}
              d={UiChartGeom.polygonPath(UiChartGeom.radarPoints(values, RADAR_LAYOUT.radius, RADAR_LAYOUT.box))}
              stroke={UiPalette.series(si)}
              strokeWidth={2}
              fill={UiPalette.series(si)}
              fillOpacity={0.18}
            />
          ))}
        </g>
        {labelRows.map((row, i) => (
          <text
            key={`axis-label-${i}`}
            x={row.anchorX}
            y={row.firstY}
            textAnchor={row.textAnchor}
            fontSize={RADAR_LAYOUT.fontSize}
            style={{ fill: 'var(--text-muted)' }}
            dominantBaseline="central"
            className="gui-radar__label"
          >
            {row.wrapped.map((line, li) => (
              <tspan key={li} x={row.anchorX} dy={li === 0 ? 0 : RADAR_LAYOUT.lineHeight}>
                {line}
              </tspan>
            ))}
          </text>
        ))}
      </svg>
      <Legend items={series.map((s, i) => ({ label: s.category, color: UiPalette.series(i) }))} />
    </div>
  )
}

// ===== 单条堆叠条 =====

export function StackedBarChartView({
  labels,
  values
}: {
  labels: string[]
  values: number[]
}) {
  if (values.length === 0) {
    return <div className="gui-empty">（无数据）</div>
  }
  const total = values.reduce((a, b) => a + b, 0)
  const ratios = UiChartGeom.ratios(values)

  return (
    <div className="gui-chart">
      <div
        style={{
          display: 'flex',
          height: 26,
          borderRadius: 7,
          overflow: 'hidden',
          background: 'var(--bg-sunken)'
        }}
      >
        {ratios.map((r, i) => (
          <div
            key={i}
            title={`${labels[i] ?? ''}: ${UiNum.value(values[i])}（${UiNum.percent(values[i], total)}）`}
            style={{ width: `${r * 100}%`, background: UiPalette.category(i) }}
          />
        ))}
      </div>
      <div className="gui-chart__legend">
        {labels.map((label, i) => (
          <span className="gui-chart__legend-item" key={i}>
            <span className="gui-chart__swatch" style={{ background: UiPalette.category(i) }} />
            {label} {UiNum.percent(values[i], total)}
          </span>
        ))}
      </div>
    </div>
  )
}
