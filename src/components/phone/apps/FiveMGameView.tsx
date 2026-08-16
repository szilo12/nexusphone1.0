import { forwardRef, useEffect, useRef, useState } from "react";

type Orientation = "portrait" | "landscape";

const vertexShaderSource = `
attribute vec2 a_position;
attribute vec2 a_texcoord;
varying vec2 texture_coords;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  texture_coords = a_texcoord;
}`;

const fragmentShaderSource = `
precision mediump float;
varying highp vec2 texture_coords;
uniform sampler2D external_texture;
void main() {
  gl_FragColor = texture2D(external_texture, texture_coords);
}`;

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const result = gl.createShader(type);
  if (!result) return null;

  gl.shaderSource(result, source);
  gl.compileShader(result);

  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    console.error("[Nexus Camera] Shader compilation failed:", gl.getShaderInfoLog(result));
    gl.deleteShader(result);
    return null;
  }

  return result;
}

/**
 * FiveM live game-render view for the Nexus camera.
 *
 * Important:
 * - The canvas ALWAYS fills the real CameraApp viewfinder.
 * - Portrait/landscape cropping is calculated from the element's actual size,
 *   not from hard-coded 3:4 / 16:9 canvas dimensions.
 * - The canvas itself is never CSS-rotated. Landscape rotation is handled by
 *   the phone/camera layout so there is no double rotation.
 */
export const FiveMGameView = forwardRef<HTMLCanvasElement, { orientation: Orientation }>(function FiveMGameView({ orientation }, forwardedRef) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [contextGeneration, setContextGeneration] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      antialias: false,
      depth: false,
      alpha: false,
      stencil: false,
      desynchronized: true,
      preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
      powerPreference: "high-performance",
    });

    if (!gl || gl.isContextLost()) {
      const retry = window.setTimeout(() => setContextGeneration((value) => value + 1), 250);
      return () => window.clearTimeout(retry);
    }

    let disposed = false;
    let animationFrame = 0;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) {
        window.setTimeout(() => {
          if (!disposed) setContextGeneration((value) => value + 1);
        }, 250);
      }
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);

    if (!vertexShader || !fragmentShader) {
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      const retry = window.setTimeout(() => setContextGeneration((value) => value + 1), 250);
      return () => window.clearTimeout(retry);
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("[Nexus Camera] Shader program link failed:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      return;
    }

    gl.useProgram(program);

    // FiveM game framebuffer external texture.
    const gameTexture = gl.createTexture();
    if (!gameTexture) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      return;
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gameTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 255, 255]),
    );
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);

    // FiveM/CEF external game-render hook sequence.
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const vertexBuffer = gl.createBuffer();
    const textureBuffer = gl.createBuffer();
    if (!vertexBuffer || !textureBuffer) {
      if (vertexBuffer) gl.deleteBuffer(vertexBuffer);
      if (textureBuffer) gl.deleteBuffer(textureBuffer);
      gl.deleteTexture(gameTexture);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      return;
    }

    const vertexLocation = gl.getAttribLocation(program, "a_position");
    const textureLocation = gl.getAttribLocation(program, "a_texcoord");

    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.vertexAttribPointer(vertexLocation, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vertexLocation);

    gl.bindBuffer(gl.ARRAY_BUFFER, textureBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
      gl.DYNAMIC_DRAW,
    );
    gl.vertexAttribPointer(textureLocation, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(textureLocation);

    const samplerLocation = gl.getUniformLocation(program, "external_texture");
    gl.uniform1i(samplerLocation, 0);

    const updateCoverCrop = (destinationWidth: number, destinationHeight: number) => {
      // GTA/FiveM render source is the NUI/game viewport.
      const sourceWidth = Math.max(1, window.innerWidth);
      const sourceHeight = Math.max(1, window.innerHeight);
      const sourceAspect = sourceWidth / sourceHeight;
      const destinationAspect = destinationWidth / destinationHeight;

      let u0 = 0;
      let u1 = 1;
      let v0 = 0;
      let v1 = 1;

      // CSS object-fit: cover equivalent in texture coordinates.
      if (destinationAspect < sourceAspect) {
        const visibleWidth = destinationAspect / sourceAspect;
        u0 = (1 - visibleWidth) * 0.5;
        u1 = 1 - u0;
      } else if (destinationAspect > sourceAspect) {
        const visibleHeight = sourceAspect / destinationAspect;
        v0 = (1 - visibleHeight) * 0.5;
        v1 = 1 - v0;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, textureBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([u0, v0, u1, v0, u0, v1, u1, v1]),
        gl.DYNAMIC_DRAW,
      );
      gl.vertexAttribPointer(textureLocation, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(textureLocation);
    };

    const resizeToViewfinder = () => {
      if (disposed) return;

      const parent = canvas.parentElement;
      if (!parent) return;

      // clientWidth/clientHeight intentionally ignore the outer CSS phone
      // rotation and therefore describe the CameraApp's real local viewport.
      const width = Math.max(1, Math.round(parent.clientWidth));
      const height = Math.max(1, Math.round(parent.clientHeight));

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      gl.viewport(0, 0, width, height);
      updateCoverCrop(width, height);
    };

    const resizeObserver = new ResizeObserver(resizeToViewfinder);
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
    window.addEventListener("resize", resizeToViewfinder);

    // Defer once so landscape counter-rotation/layout has already committed.
    const firstResizeFrame = requestAnimationFrame(resizeToViewfinder);

    const render = () => {
      if (disposed) return;

      gl.useProgram(program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, gameTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.finish();

      animationFrame = requestAnimationFrame(render);
    };

    animationFrame = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(firstResizeFrame);
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      window.removeEventListener("resize", resizeToViewfinder);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      gl.deleteTexture(gameTexture);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteBuffer(textureBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, [orientation, contextGeneration]);

  return (
    <canvas
      key={contextGeneration}
      ref={(node) => {
        canvasRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          (forwardedRef as { current: HTMLCanvasElement | null }).current = node;
        }
      }}
      data-orientation={orientation}
      className="pointer-events-none absolute inset-0 block h-full w-full"
      style={{ width: "100%", height: "100%" }}
    />
  );
});
