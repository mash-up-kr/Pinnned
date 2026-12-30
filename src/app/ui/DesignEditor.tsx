import css from "../styles.css?raw"
import { shownIn } from "@/pages/design-editor/model/stories"
import { ComponentGallery } from "@/pages/design-editor/ui/ComponentGallery"
import { DesignEditorPage } from "@/pages/design-editor/ui/DesignEditorPage"

export default function DesignEditor() {
  // 편집기의 가운데 창이 같은 주소로 컴포넌트만 연다
  return shownIn(location.href) ? (
    <ComponentGallery />
  ) : (
    <DesignEditorPage css={css} />
  )
}
