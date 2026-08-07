import type { CSSProperties, ReactElement } from 'react'
import type { ComponentType } from '../schema/types'
import { BigTitle } from './BigTitle'
import { BulletList } from './BulletList'
import { Quote } from './Quote'
import { TextCard } from './TextCard'
import { IconHeader } from './IconHeader'
import { NumberedList } from './NumberedList'
import { Callout } from './Callout'
import { StatNumber } from './StatNumber'
import { BarChart } from './BarChart'
import { LineChart } from './LineChart'
import { PieChart } from './PieChart'
import { ProgressBar } from './ProgressBar'
import { ComparisonTable } from './ComparisonTable'
import { IconCards } from './IconCards'
import { ImageDisplay } from './ImageDisplay'
import { Timeline } from './Timeline'
import { CarouselCards } from './CarouselCards'
import { FeatureGrid } from './FeatureGrid'
import { TagCloud } from './TagCloud'
import { TwoColumn } from './TwoColumn'
import { FullBleedBg } from './FullBleedBg'
import { CardGrid } from './CardGrid'
import { Dashboard } from './Dashboard'
import { Divider } from './Divider'
import { AnimatedScene } from './AnimatedScene'
import { ParticleField } from './ParticleField'
import { TextReveal } from './TextReveal'
import { WaveBackground } from './WaveBackground'
import { ProgressRing } from './ProgressRing'

export interface ElementComponentProps {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export type ElementRenderer = (p: ElementComponentProps) => ReactElement

/** 组件注册表：结构写死，AI 只填 props/style/animation。新增组件在此登记即可。 */
export const COMPONENTS: Record<ComponentType, ElementRenderer> = {
  BigTitle,
  BulletList,
  Quote,
  TextCard,
  IconHeader,
  NumberedList,
  Callout,
  StatNumber,
  BarChart,
  LineChart,
  PieChart,
  ProgressBar,
  ProgressRing,
  ComparisonTable,
  IconCards,
  ImageDisplay,
  Timeline,
  CarouselCards,
  FeatureGrid,
  TagCloud,
  TwoColumn,
  FullBleedBg,
  CardGrid,
  Dashboard,
  Divider,
  AnimatedScene,
  ParticleField,
  TextReveal,
  WaveBackground,
}

export function renderElement(type: ComponentType, p: ElementComponentProps): ReactElement {
  const C = COMPONENTS[type] || BigTitle
  return C(p)
}
