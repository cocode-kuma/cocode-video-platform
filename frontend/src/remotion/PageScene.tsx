import { AbsoluteFill } from 'remotion'
import type { Element, Page } from './schema/types'
import { useEnterAnimation } from './animations'
import { layoutStyle, sanitizeVisualProps, toCss } from './utils'
import { renderElement } from './components'

/** 单个元素的容器：负责定位 + 入场动画 + 预览点选，内部组件只管渲染。 */
function ElementView({
  element,
  pageId,
  editMode,
  selected,
  onSelect,
}: {
  element: Element
  pageId: string
  editMode?: boolean
  selected?: boolean
  onSelect?: (pageId: string, elementId: string) => void
}) {
  const animStyle = useEnterAnimation(element.animation)
  return (
    <div
      style={{
        ...layoutStyle(element.layout),
        cursor: editMode ? 'pointer' : 'default',
        outline: selected ? '2px solid #6366f1' : 'none',
        outlineOffset: 2,
        borderRadius: selected ? 4 : 0,
      }}
      data-element-id={element.id}
      onClick={editMode && onSelect ? () => onSelect(pageId, element.id) : undefined}
    >
      {renderElement(element.type, { props: sanitizeVisualProps(element.props), style: element.style, animStyle })}
    </div>
  )
}

export const PageScene: React.FC<{
  page: Page
  editMode?: boolean
  selectedElementId?: string
  onSelectElement?: (pageId: string, elementId: string) => void
}> = ({ page, editMode, selectedElementId, onSelectElement }) => {
  return (
    <AbsoluteFill style={{ ...toCss(page.background), overflow: 'hidden' }}>
      {page.elements.map((el) => (
        <ElementView
          key={el.id}
          element={el}
          pageId={page.id}
          editMode={editMode}
          selected={selectedElementId === el.id}
          onSelect={onSelectElement}
        />
      ))}
    </AbsoluteFill>
  )
}
