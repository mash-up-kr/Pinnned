import { LiquidGlass as WebGLGlass } from "@ybouane/liquidglass"
import ReactGlass from "liquid-glass-react"
import { useEffect, useRef, useState } from "react"
import SimpleGlass from "simple-liquid-glass"
import { Copy, Map } from "lucide-react"
import { Glass } from "@samasante/liquid-glass"
import liquidUrl from "liquid-gl?url"
import { GlassLens } from "./GlassLens"
import type { Meta, StoryObj } from "@storybook/react-vite"

import busan from "@/shared/assets/ut-부산.jpg"
import geoje from "@/shared/assets/ut-거제.jpg"
import seoul from "@/shared/assets/ut-서울.jpg"

const photos = [
  { name: "부산", src: busan },
  { name: "거제", src: geoje },
  { name: "서울", src: seoul },
]

const designs = {
  A: {
    library: "simple-liquid-glass",
    label: "선명한 굴절",
    note: "포인터를 따라 움직이는 반사광과 가장자리 색 번짐",
  },
  B: {
    library: "@ybouane/liquidglass",
    label: "두꺼운 유리",
    note: "둥근 테두리와 안쪽으로 휘어지는 배경",
  },
  C: {
    library: "liquid-glass-react",
    label: "은은한 블러",
    note: "부드러운 반투명 효과 · Safari에서는 굴절 미지원",
  },
  D: {
    label: "광택 유리",
    library: "liquid-gl",
    note: "볼록한 표면 위에 맺히는 반사광",
  },
  E: {
    label: "얇은 렌즈",
    library: "@samasante/liquid-glass",
    note: "SVG 필터로 가장자리만 부드럽게 굴절",
  },
  F: {
    label: "빛 번짐",
    library: "Custom WebGL 2",
    note: "직접 작성한 셰이더 · 포인터에 반응하는 빛과 색수차",
  },
}
type Design = keyof typeof designs
const keys = Object.keys(designs) as Array<Design>
const pill = "absolute bottom-8 left-6 h-[68px] w-[176px] rounded-full"

function Surface({ design, src }: { design: Design; src: string }) {
  const [image, setImage] = useState<HTMLImageElement>()
  const root = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLImageElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (design !== "B" || !root.current || !pane.current || !backdrop.current)
      return
    const container = root.current
    const target = pane.current
    let disposed = false

    async function start(source: HTMLImageElement) {
      await source.decode()
      if (disposed) return
      return WebGLGlass.init({
        root: container,
        glassElements: [target],
        defaults: {
          cornerRadius: 34,
          zRadius: 24,
          blurAmount: 0.1,
          refraction: 0.75,
          chromAberration: 0.12,
          edgeHighlight: 0.32,
          specular: 0.45,
        },
      })
    }
    const pending = start(backdrop.current).catch(() => {
      if (!disposed) setFailed(true)
    })
    return () => {
      disposed = true
      void pending.then((instance) => instance?.destroy())
    }
  }, [design])

  return (
    <div ref={root} className="pointer-events-none absolute inset-0">
      <img
        ref={backdrop}
        onLoad={(e) => {
          if (design === "F") setImage(e.currentTarget)
        }}
        src={src}
        alt=""
        className="absolute inset-0 size-full object-cover"
      />
      {design === "D" ? (
        // liquidGL positions its shared canvas against the viewport. Keep it inside one card.
        <iframe
          title="liquidGL"
          tabIndex={-1}
          className="absolute inset-0 size-full border-0"
          srcDoc={`<!doctype html><style>
body{margin:0;overflow:hidden}img{width:100vw;height:100vh;object-fit:cover;display:block}
.lens{position:fixed;bottom:32px;left:24px;width:176px;height:68px;border-radius:34px;z-index:2}
</style><img src="${src}"><div class="lens"></div><script type="module">
import liquidGL from "${liquidUrl}";
await document.querySelector("img").decode();
liquidGL({target:".lens",snapshot:"body",frost:.18,refraction:.024,bevelDepth:.045,aberration:.28,specular:true});
</script>`}
        />
      ) : design === "E" ? (
        <div className="[container-type:size] absolute inset-0">
          <div className={pill + " overflow-hidden"}>
            <Glass
              className="size-full"
              width={176}
              height={68}
              radius={34}
              behind="transparent"
              refract={
                <img
                  alt=""
                  src={src}
                  className="absolute bottom-[-32px] left-[-24px] h-[100cqh] w-[100cqw] max-w-none object-cover"
                />
              }
            >
              <div className="h-[68px]" />
            </Glass>
          </div>
        </div>
      ) : design === "F" ? (
        <div className={pill + " backdrop-blur-sm"}>
          {image && <GlassLens image={image} />}
        </div>
      ) : design === "B" ? (
        <div ref={pane} className={pill + " isolate"}>
          {failed && (
            <span className="absolute bottom-full mb-10 bg-black/75 px-3 text-b7">
              WebGL을 사용할 수 없어요.
            </span>
          )}
        </div>
      ) : (
        <div className={pill} style={{ containerType: "inline-size" }}>
          {design === "A" ? (
            <SimpleGlass
              renderer="webgl"
              webglOptics="liquidgl"
              backdropRef={backdrop}
              radius={34}
              blur={0}
              glassColor=""
              liquidGLOptions={{
                refraction: 0.018,
                bevelDepth: 0.025,
                bevelWidth: 0.22,
                frost: 0.04,
                aberration: 0.22,
                specular: true,
              }}
              style={{ width: "100%", height: "100%" }}
            >
              <div
                className="absolute inset-0 rounded-full opacity-75"
                style={{
                  background:
                    "radial-gradient(ellipse 76px 32px at var(--shine, 24%) 0%, white, transparent 90%)",
                  boxShadow:
                    "inset 0 1px 2px white, inset 0 -3px 10px rgb(255 255 255 / 45%), 0 0 18px rgb(255 255 255 / 32%)",
                }}
              />
            </SimpleGlass>
          ) : (
            <ReactGlass
              style={{
                position: "absolute",
                display: "flex",
                top: "50%",
                left: "50%",
              }}
              padding="0"
              cornerRadius={34}
              elasticity={0}
              displacementScale={42}
              blurAmount={0.34}
              saturation={125}
            >
              <div className="h-[68px] w-[100cqw]" />
            </ReactGlass>
          )}
        </div>
      )}
    </div>
  )
}

function Gallery({ only }: { only?: Design }) {
  const [album, setAlbum] = useState(false)
  const [index, setIndex] = useState(2)
  const [focus, setFocus] = useState(only)
  const photo = photos[index]
  return (
    <main className="min-h-(--app-vh) bg-bg-neutral-subtle px-3 py-6 text-fg-neutral-bold">
      <div className="mx-auto max-w-[1165px]">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-h2">리퀴드 글래스 시안</h1>
            <p className="mt-1 text-b6 text-fg-neutral-solid">
              지역을 골라 배경을 바꾸고, 지도와 앨범을 눌러 보세요.
            </p>
          </div>
          <div className="flex rounded-full bg-white p-1">
            {photos.map((item, i) => (
              <button
                key={item.src}
                type="button"
                aria-pressed={index === i}
                className="rounded-full px-5 py-2 text-b5 aria-pressed:bg-bg-neutral-inverse aria-pressed:text-white"
                onClick={() => setIndex(i)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </header>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-8">
          {(focus ? [focus] : keys).map((design) => {
            const { label, library, note } = designs[design]
            return (
              <section
                key={design}
                className={
                  focus
                    ? "w-full max-w-[440px]"
                    : "w-full max-w-[375px] min-[1000px]:w-[calc((100%-40px)/3)]"
                }
              >
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-h4">
                      {design} · {label}
                    </h2>
                    <p className="text-b7 text-fg-neutral-solid">{library}</p>
                  </div>
                  {!only && (
                    <button
                      type="button"
                      className="rounded-full bg-white px-4 py-2 text-b6"
                      onClick={() => setFocus(focus ? undefined : design)}
                    >
                      {focus ? "전체 비교" : "크게 보기"}
                    </button>
                  )}
                </div>
                <div
                  className={
                    focus
                      ? "relative aspect-[375/520] overflow-hidden rounded-3xl text-white"
                      : "relative aspect-[375/216] overflow-hidden rounded-3xl text-white"
                  }
                  onPointerMove={(event) => {
                    const el = event.currentTarget
                    el.style.setProperty(
                      "--shine",
                      ((event.clientX - el.getBoundingClientRect().left) /
                        el.clientWidth) *
                        100 +
                        "%"
                    )
                  }}
                >
                  <Surface key={photo.src} design={design} src={photo.src} />
                  <nav
                    aria-label={design + " 시안"}
                    className={
                      pill +
                      " flex items-center bg-bg-neutral-inverse/50 p-[5px] shadow-lg ring-1 ring-white/35 ring-inset"
                    }
                  >
                    <span
                      aria-hidden
                      className="absolute inset-y-[5px] left-[5px] w-[83px] rounded-full bg-white/22 transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
                      style={{
                        transform: album ? "translateX(100%)" : "translateX(0)",
                      }}
                    />
                    {[Map, Copy].map((Icon, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={i ? "앨범" : "지도"}
                        aria-pressed={album === Boolean(i)}
                        onClick={() => setAlbum(Boolean(i))}
                        className="relative grid h-full flex-1 place-items-center rounded-full text-white/75 transition-colors focus-visible:outline-2 aria-pressed:text-white"
                      >
                        <Icon size={24} strokeWidth={2.3} />
                      </button>
                    ))}
                  </nav>
                </div>
                <p className="mt-3 text-b6 text-fg-neutral-solid">{note}</p>
              </section>
            )
          })}
        </div>
      </div>
    </main>
  )
}

export default {
  title: "리퀴드 글래스 시안",
  id: "liquid-glass",
  parameters: { layout: "fullscreen", controls: { disable: true } },
} satisfies Meta

export const Compare: StoryObj = {
  name: "한눈에 비교",
  render: () => <Gallery />,
}
export const A: StoryObj = {
  name: "A · 선명한 굴절",
  render: () => <Gallery only="A" />,
}
export const B: StoryObj = {
  name: "B · 두꺼운 유리",
  render: () => <Gallery only="B" />,
}
export const C: StoryObj = {
  name: "C · 은은한 블러",
  render: () => <Gallery only="C" />,
}

export const D: StoryObj = {
  name: "D · 광택 유리",
  render: () => <Gallery only="D" />,
}

export const E: StoryObj = {
  name: "E · 얇은 렌즈",
  render: () => <Gallery only="E" />,
}

export const F: StoryObj = {
  name: "F · 빛 번짐",
  render: () => <Gallery only="F" />,
}
