import type { CSSProperties, ReactNode } from 'react'

export type VideoIconName =
  | 'sparkles' | 'brain' | 'chart' | 'settings' | 'globe' | 'building'
  | 'heart' | 'factory' | 'car' | 'palette' | 'book' | 'search'
  | 'lightbulb' | 'message' | 'check' | 'alert' | 'pin' | 'image'
  | 'coffee' | 'rocket' | 'shield' | 'users' | 'clock' | 'map'
  | 'phone' | 'wifi' | 'battery' | 'leaf' | 'star' | 'target'

const ALIASES: Record<string, VideoIconName> = {
  '✨': 'sparkles', '✦': 'sparkles', '🧠': 'brain', '📊': 'chart', '📈': 'chart',
  '⚙️': 'settings', '⚙': 'settings', '🌍': 'globe', '🌐': 'globe', '🏙️': 'building',
  '🏙': 'building', '🏦': 'building', '🏥': 'heart', '❤️': 'heart', '❤': 'heart',
  '🏭': 'factory', '🚗': 'car', '🎨': 'palette', '📚': 'book', '📖': 'book',
  '🔬': 'search', '🔍': 'search', '💡': 'lightbulb', '💬': 'message', '✅': 'check',
  '✓': 'check', '⚠️': 'alert', '⚠': 'alert', '📌': 'pin', '🖼️': 'image',
  '☕': 'coffee', '🚀': 'rocket', '🛡️': 'shield', '👥': 'users', '⏰': 'clock',
  '🗺️': 'map', '📍': 'map', '📞': 'phone', '📱': 'phone', '📶': 'wifi',
  '🔋': 'battery', '🌿': 'leaf', '⭐': 'star', '🎯': 'target',
}

const KEYWORDS: Array<[RegExp, VideoIconName]> = [
  [/AI|人工智能|智能|大脑|学习/i, 'brain'], [/数据|图表|增长|趋势|市场/i, 'chart'],
  [/设置|系统|流程|制造|工业/i, 'settings'], [/全球|国际|世界|网络/i, 'globe'],
  [/城市|建筑|企业|银行|公司/i, 'building'], [/健康|医疗|关怀/i, 'heart'],
  [/汽车|驾驶|交通/i, 'car'], [/设计|创意|艺术/i, 'palette'], [/书|教育|课程|知识/i, 'book'],
  [/研究|搜索|发现|洞察/i, 'search'], [/灵感|提示|想法/i, 'lightbulb'],
  [/消息|沟通|对话|客服/i, 'message'], [/完成|成功|正确/i, 'check'],
  [/风险|警告|注意|挑战/i, 'alert'], [/位置|地点|地址/i, 'map'], [/图片|视觉|影像/i, 'image'],
  [/咖啡|饮品/i, 'coffee'], [/未来|发射|突破|创新/i, 'rocket'], [/安全|保护|隐私/i, 'shield'],
  [/团队|用户|人群/i, 'users'], [/时间|日期|历程/i, 'clock'], [/电话|联系|手机/i, 'phone'],
  [/无线|网络|WiFi/i, 'wifi'], [/能源|电力|电池/i, 'battery'], [/环保|自然|绿色/i, 'leaf'],
  [/目标|战略|精准/i, 'target'],
]

function resolveVideoIcon(value?: unknown, label?: unknown): VideoIconName {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (raw in ALIASES) return ALIASES[raw]
  const normalized = raw.toLowerCase() as VideoIconName
  const known: VideoIconName[] = [
    'sparkles', 'brain', 'chart', 'settings', 'globe', 'building', 'heart', 'factory',
    'car', 'palette', 'book', 'search', 'lightbulb', 'message', 'check', 'alert',
    'pin', 'image', 'coffee', 'rocket', 'shield', 'users', 'clock', 'map', 'phone',
    'wifi', 'battery', 'leaf', 'star', 'target',
  ]
  if (known.includes(normalized)) return normalized
  const text = `${raw} ${typeof label === 'string' ? label : ''}`
  return KEYWORDS.find(([pattern]) => pattern.test(text))?.[1] || 'sparkles'
}

function paths(name: VideoIconName): ReactNode {
  switch (name) {
    case 'brain': return <><path d="M9.5 4.5A3.5 3.5 0 0 0 6 8v.3A3.5 3.5 0 0 0 6.5 15 3.5 3.5 0 0 0 10 19.5"/><path d="M14.5 4.5A3.5 3.5 0 0 1 18 8v.3a3.5 3.5 0 0 1-.5 6.7 3.5 3.5 0 0 1-3.5 4.5"/><path d="M12 4v16M8 9h4m0 6h4"/></>
    case 'chart': return <><path d="M4 19V9m6 10V5m6 14v-7m4 7H2"/></>
    case 'settings': return <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></>
    case 'globe': return <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>
    case 'building': return <><path d="M4 21V8l8-4 8 4v13M8 21v-4h8v4M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/></>
    case 'heart': return <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>
    case 'factory': return <><path d="M3 21V9l6 3V9l6 3V5h6v16H3Z"/><path d="M7 17h.01M11 17h.01M15 17h.01"/></>
    case 'car': return <><path d="m5 17-1 2m15-2 1 2M3 13l2-5h14l2 5v5H3v-5Z"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/></>
    case 'palette': return <><path d="M12 3a9 9 0 0 0 0 18h1.5a1.5 1.5 0 0 0 0-3H12a2 2 0 0 1 0-4h2a7 7 0 0 0 7-7c0-2.2-4-4-9-4Z"/><circle cx="7.5" cy="10" r=".8"/><circle cx="9" cy="6.5" r=".8"/><circle cx="14" cy="6.5" r=".8"/><circle cx="17" cy="10" r=".8"/></>
    case 'book': return <><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H11v17H7.5A3.5 3.5 0 0 0 4 22V5.5ZM20 5.5A3.5 3.5 0 0 0 16.5 2H13v17h3.5A3.5 3.5 0 0 1 20 22V5.5Z"/></>
    case 'search': return <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>
    case 'lightbulb': return <><path d="M9 18h6m-5 3h4M8.2 14.5A7 7 0 1 1 15.8 14.5c-.8.7-.8 1.5-.8 2.5H9c0-1 0-1.8-.8-2.5Z"/></>
    case 'message': return <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z"/>
    case 'check': return <><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 8"/></>
    case 'alert': return <><path d="M10.3 4.2 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/></>
    case 'pin': return <><path d="M12 22s7-5.2 7-12A7 7 0 1 0 5 10c0 6.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2"/></>
    case 'image': return <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 15-5-5L5 20"/></>
    case 'coffee': return <><path d="M4 8h13v6a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V8Z"/><path d="M17 10h1a3 3 0 0 1 0 6h-2M7 4v1m4-2v2m4-1v1"/></>
    case 'rocket': return <><path d="M14 4c3-2 6-1 6-1s1 3-1 6l-7 7-4-4 6-8Z"/><path d="m9 15-4 1 3 3 1-4Zm5-8 3 3"/></>
    case 'shield': return <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/>
    case 'users': return <><circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2"/><path d="M3 21v-2a5 5 0 0 1 10 0v2m1-6a4 4 0 0 1 7 3v2"/></>
    case 'clock': return <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>
    case 'map': return <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15m6-12v15"/></>
    case 'phone': return <><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/></>
    case 'wifi': return <><path d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0m-9 4a4.5 4.5 0 0 1 6 0"/><circle cx="12" cy="20" r="1" fill="currentColor" stroke="none"/></>
    case 'battery': return <><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4M6 10v4m4-4v4m4-4v4"/></>
    case 'leaf': return <><path d="M20 4C10 4 4 9 4 16c0 2 1 4 3 5 7-1 12-7 13-17Z"/><path d="M7 21c2-5 5-8 10-11"/></>
    case 'star': return <path d="m12 2 3 6 6.5 1-4.7 4.6 1.1 6.4-5.9-3.1L6.1 20l1.1-6.4L2.5 9 9 8l3-6Z"/>
    case 'target': return <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></>
    default: return <><path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3Z"/><path d="m18 15 .8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15Z"/></>
  }
}

export function VideoIcon({
  name,
  label,
  size = 32,
  color = 'currentColor',
  strokeWidth = 1.8,
  style,
}: {
  name?: unknown
  label?: unknown
  size?: number
  color?: string
  strokeWidth?: number
  style?: CSSProperties
}) {
  const resolved = resolveVideoIcon(name, label)
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0, ...style }}
    >
      {paths(resolved)}
    </svg>
  )
}
