import type { CSSProperties, ReactElement } from 'react'
import type { ComponentType } from '../schema/types'
import { BigTitle } from './BigTitle'
import { BulletList } from './BulletList'
import { Quote } from './Quote'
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
import { TwoColumn } from './TwoColumn'
import { FullBleedBg } from './FullBleedBg'
import { CardGrid } from './CardGrid'
import { Dashboard } from './Dashboard'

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
  StatNumber,
  BarChart,
  LineChart,
  PieChart,
  ProgressBar,
  ComparisonTable,
  IconCards,
  ImageDisplay,
  Timeline,
  CarouselCards,
  TwoColumn,
  FullBleedBg,
  CardGrid,
  Dashboard,
}

export function renderElement(type: ComponentType, p: ElementComponentProps): ReactElement {
  const C = COMPONENTS[type] || BigTitle
  return C(p)
}
