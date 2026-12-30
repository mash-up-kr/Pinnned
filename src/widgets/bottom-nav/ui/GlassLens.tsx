import { useEffect, useRef } from "react"

// Canvas UVs use the same top-left origin and cover crop as the photo.
const fragment = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec2 size, crop, offset;
uniform float light;
out vec4 color;

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y-gl_FragCoord.y) / size - .5;
  p *= vec2(176.,68.);
  vec2 delta = p - vec2(clamp(p.x,-54.,54.),0.);
  float depth = 34.-length(delta);
  vec2 normal = delta/max(length(delta),.001);
  float rim = exp(-max(depth,0.)*.13);
  vec2 bend = normal*rim*15.;
  vec2 uv = offset+(p-bend)*crop;
  vec2 split = bend*crop*.13;
  vec3 glass = vec3(texture(photo,uv-split).r,texture(photo,uv).g,texture(photo,uv+split).b);
  vec2 dir = normalize(vec2(light,-1.));
  float shine = pow(abs(dot(normal,dir)),5.);
  float glow = exp(-length(p-vec2(light*53.,-33.))*.045);
  vec3 reflection = vec3(.78,.91,1.)*(rim*(.12+.48*shine)+glow*.48);
  color = vec4(glass*.84 + reflection + smoothstep(.55,1.,rim)*.38,1.);
}`

export function GlassLens({ image }: { image: HTMLImageElement }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext("webgl2", { alpha: false })
    if (!gl) {
      canvas.hidden = true
      return
    }
    const program = gl.createProgram()
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    compile(
      gl.VERTEX_SHADER,
      `#version 300 es
      void main(){
        vec2 corner = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(corner*2.-1.,0.,1.);
      }`
    )
    compile(gl.FRAGMENT_SHADER, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? "WebGL")
    gl.useProgram(program)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.uniform2f(
      gl.getUniformLocation(program, "size"),
      canvas.width,
      canvas.height
    )
    const light = gl.getUniformLocation(program, "light")
    const card = image.parentElement!.parentElement!
    let position = -0.65
    const draw = () => {
      gl.uniform1f(light, position)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const resize = () => {
      const bg = image.getBoundingClientRect()
      const rect = canvas.getBoundingClientRect()
      const scale = Math.max(
        bg.width / image.naturalWidth,
        bg.height / image.naturalHeight
      )
      const w = scale * image.naturalWidth,
        h = scale * image.naturalHeight
      gl.uniform2f(gl.getUniformLocation(program, "crop"), 1 / w, 1 / h)
      gl.uniform2f(
        gl.getUniformLocation(program, "offset"),
        0.5 + (rect.left + rect.width / 2 - bg.left - bg.width / 2) / w,
        0.5 + (rect.top + rect.height / 2 - bg.top - bg.height / 2) / h
      )
      draw()
    }
    const move = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      position = Math.max(
        -1,
        Math.min(1, (2 * (e.clientX - rect.left)) / rect.width - 1)
      )
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(image)
    card.addEventListener("pointermove", move)
    card.addEventListener("pointerdown", move)
    return () => {
      observer.disconnect()
      card.removeEventListener("pointermove", move)
      card.removeEventListener("pointerdown", move)
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    }
  }, [image])
  return (
    <canvas
      ref={ref}
      width={352}
      height={136}
      className="size-full rounded-full"
    />
  )
}
