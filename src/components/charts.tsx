const PALETTE = ["#244B78", "#69C9D0", "#101D35", "#7f9dc0", "#a8dadd", "#4a6d95"];

export interface BarDatum {
  label: string;
  value: number;
}

export function BarChart({
  data,
  height = 220,
  color = "#244B78",
  suffix = "",
}: {
  data: BarDatum[];
  height?: number;
  color?: string;
  suffix?: string;
}) {
  if (data.length === 0) {
    return <div className="empty">Belum ada data untuk ditampilkan.</div>;
  }
  const max = Math.max(...data.map((entry) => entry.value), 1);
  const width = 640;
  const padding = { top: 18, right: 12, bottom: 42, left: 34 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const slot = chartWidth / data.length;
  const barWidth = Math.min(46, slot * 0.6);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Diagram batang">
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const y = padding.top + chartHeight * (1 - fraction);
          return (
            <g key={fraction}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="#E8EDF3"
                strokeWidth={1}
              />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize={10} fill="#8798AB">
                {Math.round(max * fraction)}
              </text>
            </g>
          );
        })}
        {data.map((entry, index) => {
          const barHeight = (entry.value / max) * chartHeight;
          const x = padding.left + slot * index + (slot - barWidth) / 2;
          const y = padding.top + chartHeight - barHeight;
          return (
            <g key={`${entry.label}-${index}`}>
              <rect x={x} y={y} width={barWidth} height={Math.max(barHeight, 2)} rx={4} fill={color} />
              <text
                x={x + barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                fontSize={10}
                fill="#101D35"
                fontWeight={600}
              >
                {entry.value}
                {suffix}
              </text>
              <text
                x={x + barWidth / 2}
                y={height - padding.bottom + 18}
                textAnchor="middle"
                fontSize={10}
                fill="#5A6B82"
              >
                {entry.label.length > 12 ? `${entry.label.slice(0, 11)}…` : entry.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Donut({
  segments,
  size = 190,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color?: string }[];
  size?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = size / 2 - 14;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div>
      <div className="chart" style={{ display: "flex", justifyContent: "center" }}>
        <svg viewBox={`0 0 ${size} ${size}`} style={{ maxWidth: size }} role="img" aria-label="Diagram donat">
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#E8EDF3"
              strokeWidth={18}
            />
            {total > 0 &&
              segments.map((segment, index) => {
                const length = (segment.value / total) * circumference;
                const dash = `${length} ${circumference - length}`;
                const element = (
                  <circle
                    key={segment.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={segment.color ?? PALETTE[index % PALETTE.length]}
                    strokeWidth={18}
                    strokeDasharray={dash}
                    strokeDashoffset={-offset}
                    strokeLinecap="butt"
                  />
                );
                offset += length;
                return element;
              })}
          </g>
          {centerValue ? (
            <text
              x={size / 2}
              y={size / 2 - 2}
              textAnchor="middle"
              fontSize={24}
              fontWeight={700}
              fill="#101D35"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {centerValue}
            </text>
          ) : null}
          {centerLabel ? (
            <text x={size / 2} y={size / 2 + 18} textAnchor="middle" fontSize={10} fill="#8798AB">
              {centerLabel}
            </text>
          ) : null}
        </svg>
      </div>
      <div className="chart-legend" style={{ justifyContent: "center" }}>
        {segments.map((segment, index) => (
          <span key={segment.label}>
            <i style={{ background: segment.color ?? PALETTE[index % PALETTE.length] }} />
            {segment.label} · {segment.value}
          </span>
        ))}
      </div>
    </div>
  );
}

export function StackedBar({
  rows,
  series,
  height = 210,
}: {
  rows: { label: string; values: Record<string, number> }[];
  series: { key: string; label: string; color: string }[];
  height?: number;
}) {
  if (rows.length === 0) return <div className="empty">Belum ada data.</div>;
  const width = 640;
  const padding = { top: 16, right: 12, bottom: 34, left: 34 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const totals = rows.map((row) =>
    series.reduce((sum, entry) => sum + Number(row.values[entry.key] ?? 0), 0),
  );
  const max = Math.max(...totals, 1);
  const slot = chartWidth / rows.length;
  const barWidth = Math.min(64, slot * 0.55);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Diagram batang bertumpuk">
        {[0, 0.5, 1].map((fraction) => {
          const y = padding.top + chartHeight * (1 - fraction);
          return (
            <g key={fraction}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#E8EDF3" />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize={10} fill="#8798AB">
                {Math.round(max * fraction)}
              </text>
            </g>
          );
        })}
        {rows.map((row, index) => {
          const x = padding.left + slot * index + (slot - barWidth) / 2;
          let y = padding.top + chartHeight;
          return (
            <g key={row.label}>
              {series.map((entry) => {
                const value = Number(row.values[entry.key] ?? 0);
                const segmentHeight = (value / max) * chartHeight;
                y -= segmentHeight;
                return (
                  <rect
                    key={entry.key}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(segmentHeight, 0)}
                    fill={entry.color}
                  />
                );
              })}
              <text
                x={x + barWidth / 2}
                y={height - padding.bottom + 18}
                textAnchor="middle"
                fontSize={10}
                fill="#5A6B82"
              >
                {row.label}
              </text>
              <text
                x={x + barWidth / 2}
                y={padding.top + chartHeight - (totals[index] / max) * chartHeight - 6}
                textAnchor="middle"
                fontSize={10}
                fill="#101D35"
                fontWeight={600}
              >
                {totals[index]}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        {series.map((entry) => (
          <span key={entry.key}>
            <i style={{ background: entry.color }} />
            {entry.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LineChart({
  points,
  height = 180,
}: {
  points: { label: string; value: number }[];
  height?: number;
}) {
  if (points.length === 0) return <div className="empty">Belum ada data.</div>;
  const width = 640;
  const padding = { top: 16, right: 16, bottom: 30, left: 32 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const max = Math.max(...points.map((point) => point.value), 1);
  const step = points.length > 1 ? chartWidth / (points.length - 1) : 0;

  const coordinates = points.map((point, index) => ({
    x: padding.left + step * index,
    y: padding.top + chartHeight - (point.value / max) * chartHeight,
    ...point,
  }));

  const path = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");
  const area = `${path} L${coordinates[coordinates.length - 1].x},${
    padding.top + chartHeight
  } L${coordinates[0].x},${padding.top + chartHeight} Z`;

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grafik tren">
        <defs>
          <linearGradient id="line-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#69C9D0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#69C9D0" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line
          x1={padding.left}
          x2={width - padding.right}
          y1={padding.top + chartHeight}
          y2={padding.top + chartHeight}
          stroke="#D7E0EA"
        />
        <path d={area} fill="url(#line-fill)" />
        <path d={path} fill="none" stroke="#244B78" strokeWidth={2} />
        {coordinates.map((point) => (
          <circle key={point.label} cx={point.x} cy={point.y} r={3} fill="#244B78" />
        ))}
        {coordinates.map((point, index) =>
          index % Math.ceil(coordinates.length / 6) === 0 ? (
            <text
              key={`label-${point.label}`}
              x={point.x}
              y={height - 10}
              textAnchor="middle"
              fontSize={9}
              fill="#8798AB"
            >
              {point.label}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

export function BarList({
  data,
  suffix = "",
  color = "#244B78",
}: {
  data: BarDatum[];
  suffix?: string;
  color?: string;
}) {
  if (data.length === 0) return <div className="empty">Belum ada data.</div>;
  const max = Math.max(...data.map((entry) => entry.value), 1);
  return (
    <div className="bar-list">
      {data.map((entry) => (
        <div className="bar-list__row" key={entry.label}>
          <span>{entry.label}</span>
          <span className="bar-list__track">
            <span
              className="bar-list__fill"
              style={{ width: `${(entry.value / max) * 100}%`, background: color }}
            />
          </span>
          <span className="bar-list__value">
            {entry.value}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  );
}
