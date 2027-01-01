import css from "../styles.css?raw"
import { isFoundation, shownIn } from "@/pages/design-editor/model/stories"
import { ComponentGallery } from "@/pages/design-editor/ui/ComponentGallery"
import { DesignEditorPage } from "@/pages/design-editor/ui/DesignEditorPage"
import { FoundationGallery } from "@/pages/design-editor/ui/FoundationGallery"

export default function DesignEditor() {
  // 편집기의 가운데 창이 같은 주소로 디자인 시스템 화면을 연다
  const shown = shownIn(location.href)
  if (!shown) return <DesignEditorPage css={css} />
  return isFoundation(shown.component) ? (
    <FoundationGallery css={css} kind={shown.component} />
  ) : (
    <ComponentGallery />
  )
}
