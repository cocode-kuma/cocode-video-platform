import type { ThemeKey } from '../api/types'

export interface TemplateVariant {
  id: string
  accent: string
  label: string
}

export interface Template {
  id: string
  name: string
  category: string
  desc: string
  theme: ThemeKey
  /** 风格提示，注入生成 prompt，引导组件/配色/节奏 */
  hint: string
  variants: TemplateVariant[]
  /** Pro 专属模板（免费用户锁定） */
  pro?: boolean
}

const V = (accent: string, label: string): TemplateVariant => ({ id: accent.replace('#', ''), accent, label })

/** 15 套场景模板，每套 3 个配色变体。默认不选=AI 自由创作。 */
export const TEMPLATES: Template[] = [
  { id: 'biz-report', name: '商务汇报', category: '商务', theme: '商务', desc: '数据驱动的工作汇报', hint: '商务汇报场景：标题克制有力，多用 StatNumber/BarChart/ComparisonTable 呈现业绩与对比，节奏紧凑，深色背景+金属色点缀。', variants: [V('#6366f1', '靛蓝'), V('#0ea5e9', '天蓝'), V('#f59e0b', '琥珀')] },
  { id: 'product-launch', name: '产品发布', category: '营销', theme: '科技', desc: '新品发布会开场', hint: '产品发布场景：开场震撼，用 BigTitle+FullBleedBg 营造大片感，中段 IconCards 展示卖点，末页号召行动，霓虹渐变+发光。', variants: [V('#8b5cf6', '紫'), V('#06b6d4', '青'), V('#ec4899', '玫红')], pro: true },
  { id: 'data-brief', name: '数据简报', category: '商务', theme: '商务', desc: '关键数据一图看清', hint: '数据简报场景：以 Dashboard/BarChart/LineChart 为主角，每页一个核心数据点，信息密度高，配色冷静专业。', variants: [V('#0ea5e9', '天蓝'), V('#10b981', '翠绿'), V('#6366f1', '靛蓝')] },
  { id: 'knowledge', name: '知识科普', category: '教育', theme: '生活', desc: '把复杂讲明白', hint: '知识科普场景：分步骤讲解，用 TwoColumn 对比、Timeline 梳理流程、IconCards 拆解概念，配色清新柔和。', variants: [V('#10b981', '翠绿'), V('#f59e0b', '琥珀'), V('#3b82f6', '蓝')] },
  { id: 'course-intro', name: '课程介绍', category: '教育', theme: '生活', desc: '课程亮点展示', hint: '课程介绍场景：突出课程价值与大纲，用 CardGrid 列模块、StatNumber 展示成效，温暖配色。', variants: [V('#8b5cf6', '紫'), V('#ec4899', '玫红'), V('#14b8a6', '青绿')] },
  { id: 'brand', name: '品牌宣传', category: '营销', theme: '商务', desc: '品牌故事片', hint: '品牌宣传场景：用 Quote 金句、ImageDisplay 氛围图、BigTitle 口号，强调调性与情感，高级配色。', variants: [V('#e11d48', '红'), V('#0f172a', '墨黑'), V('#7c3aed', '紫')], pro: true },
  { id: 'event-invite', name: '活动邀请', category: '营销', theme: '生活', desc: '活动招募', hint: '活动邀请场景：时间地点突出，用 Timeline/StatNumber 展示亮点，配色明快活泼有号召力。', variants: [V('#f59e0b', '琥珀'), V('#ec4899', '玫红'), V('#10b981', '翠绿')] },
  { id: 'industry-insight', name: '行业洞察', category: '商务', theme: '商务', desc: '趋势分析', hint: '行业洞察场景：用 LineChart 展趋势、PieChart 展结构、ComparisonTable 对比玩家，权威冷静。', variants: [V('#1e3a5f', '藏青'), V('#0ea5e9', '天蓝'), V('#64748b', '岩灰')] },
  { id: 'new-product', name: '新品上市', category: '营销', theme: '美食', desc: '爆款种草', hint: '新品上市场景：突出卖点与优惠，用 IconCards/ProgressBar/StatNumber，配色有食欲感、强转化。', variants: [V('#ef4444', '红'), V('#f97316', '橙'), V('#eab308', '金')] },
  { id: 'travel', name: '旅游种草', category: '生活', theme: '旅行', desc: '目的地推荐', hint: '旅游种草场景：用 ImageDisplay/CarouselCards 展风景、Timeline 排行程，开阔明快配色。', variants: [V('#0ea5e9', '天蓝'), V('#14b8a6', '青绿'), V('#f59e0b', '琥珀')] },
  { id: 'food', name: '美食探店', category: '生活', theme: '美食', desc: '餐厅推荐', hint: '美食探店场景：用 ImageDisplay/IconCards 展菜品与评分，暖色食欲配色，活泼有感染力。', variants: [V('#ef4444', '红'), V('#f97316', '橙'), V('#db2777', '莓红')] },
  { id: 'health', name: '健康养生', category: '生活', theme: '生活', desc: '健康知识', hint: '健康养生场景：用 BulletList/ProgressBar/StatNumber 传递要点，清新自然配色。', variants: [V('#10b981', '翠绿'), V('#14b8a6', '青绿'), V('#84cc16', '草绿')] },
  { id: 'tech-trend', name: '科技趋势', category: '科技', theme: '科技', desc: '前沿技术解读', hint: '科技趋势场景：用 BarChart/LineChart/Dashboard 呈现数据，深色+霓虹配色，未来感。', variants: [V('#8b5cf6', '紫'), V('#06b6d4', '青'), V('#3b82f6', '蓝')], pro: true },
  { id: 'startup-pitch', name: '创业路演', category: '商务', theme: '商务', desc: '融资路演', hint: '创业路演场景：用 StatNumber 展市场、BarChart 展增长、TwoColumn 展差异化，专业有说服力。', variants: [V('#6366f1', '靛蓝'), V('#0ea5e9', '天蓝'), V('#f59e0b', '琥珀')], pro: true },
  { id: 'festival', name: '节日祝福', category: '生活', theme: '生活', desc: '节日问候', hint: '节日祝福场景：用 BigTitle/Quote/IconCards 传递祝福，配色喜庆温暖，有仪式感。', variants: [V('#dc2626', '红'), V('#f59e0b', '金'), V('#ec4899', '玫红')] },
]
