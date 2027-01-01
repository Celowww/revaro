/* Adapted from the REVARO 13 equirectangular viewer. Render on input only.
   The driver view remains behind the canvas until the first draw. */
class Panorama {
  canvas = document.createElement('canvas');
  request = 0;
  active = false;
  constructor(fallback) {
    this.canvas.id = 'panorama';
    this.fallback = fallback;
    document.querySelector('#shots').after(this.canvas);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.gl = null;
      this.car = null;
      if (this.active) {
        this.hide();
        fallback();
      }
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      const ox = e.clientX,
        oy = e.clientY,
        y = this.yaw,
        p = this.pitch;
      this.canvas.onpointermove = (m) => {
        const rate = this.fov / Math.max(300, this.canvas.clientHeight);
        this.yaw = y + (ox - m.clientX) * rate;
        this.pitch = p + (m.clientY - oy) * rate;
        this.draw();
      };
      this.canvas.onlostpointercapture = () => {
        this.canvas.onpointermove = null;
      };
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.fov += e.deltaY * 0.034;
        this.draw();
      },
      { passive: false },
    );
    this.canvas.ondblclick = () => this.reset();
    addEventListener('resize', () => {
      if (this.active) this.draw();
    });
  }
  setup() {
    const gl = (this.gl = this.canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: true,
    }));
    if (!gl) throw Error('WebGL');
    const program = (this.program = gl.createProgram());
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('Shader');
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    };
    compile(
      gl.VERTEX_SHADER,
      `
      attribute vec2 point;
      varying vec2 uv;
      void main(){ uv=point; gl_Position=vec4(point,0.,1.); }
    `,
    );
    compile(
      gl.FRAGMENT_SHADER,
      `
      precision highp float;
      varying vec2 uv;
      uniform sampler2D photo;
      uniform vec2 angle;
      uniform vec2 scale;
      uniform vec2 texel;
      const float pi=3.14159265359;
      void main(){
        vec3 ray=normalize(vec3(uv*scale,-1.));
        vec2 s=sin(angle), c=cos(angle);
        ray.yz=mat2(c.y,s.y,-s.y,c.y)*ray.yz;
        ray.xz=mat2(c.x,s.x,-s.x,c.x)*ray.xz;
        vec2 pos=.5+vec2(atan(ray.x,-ray.z)*.5,-asin(clamp(ray.y,-1.,1.)))/pi;
        vec2 d=texel;
        vec3 center=texture2D(photo,pos).rgb;
        vec3 surround=texture2D(photo,pos+d).rgb+texture2D(photo,pos-d).rgb+
          texture2D(photo,pos+vec2(d.x,-d.y)).rgb+texture2D(photo,pos+vec2(-d.x,d.y)).rgb;
        vec3 rgb=center+.14*(4.*center-surround);
        float edge=min(pos.x,1.-pos.x);
        if(edge<.006){
          float blend=.5*(1.-smoothstep(0.,.006,edge));
          rgb=mix(rgb,texture2D(photo,vec2(1.-pos.x,pos.y)).rgb,blend);
        }
        gl_FragColor=vec4(rgb,1.);
      }
    `,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Program');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, 'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    this.angle = gl.getUniformLocation(program, 'angle');
    this.scale = gl.getUniformLocation(program, 'scale');
    this.texel = gl.getUniformLocation(program, 'texel');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    // Non-power-of-two equirectangular textures require clamp in WebGL 1.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  async show(car) {
    const req = ++this.request;
    try {
      if (!this.gl) this.setup();
      if (this.car !== car) {
        const img = new Image();
        img.src = Frames.original(car + '-360-eq');
        await img.decode();
        if (req !== this.request) return;
        const gl = this.gl;
        if (img.naturalWidth > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw Error('Texture size');
        gl.uniform2f(this.texel, 1 / img.naturalWidth, 1 / img.naturalHeight);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        if (gl.getError() !== gl.NO_ERROR) throw Error('Texture');
        this.car = car;
      }
      this.active = true;
      this.reset();
      this.canvas.classList.add('visible');
      return true;
    } catch {
      if (this.request === req) {
        if (!this.texel || this.gl?.isContextLost()) this.gl = null;
        this.car = null;
        this.hide();
        this.fallback();
      }
      return false;
    }
  }
  hide() {
    this.request++;
    this.active = false;
    this.canvas.classList.remove('visible');
  }
  reset() {
    this.yaw = Fleet.garage[this.car]?.yaw || 0;
    this.pitch = -14;
    this.fov = innerWidth < innerHeight ? 90 : 74;
    this.draw();
  }
  draw() {
    const gl = this.gl;
    if (!gl || !this.active) return;
    const w = innerWidth,
      h = innerHeight,
      r = Math.min(devicePixelRatio || 1, 2, 3840 / w, 2560 / h);
    if (this.canvas.width !== Math.round(w * r) || this.canvas.height !== Math.round(h * r)) {
      this.canvas.width = Math.round(w * r);
      this.canvas.height = Math.round(h * r);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    const rad = Math.PI / 180;
    this.pitch = Math.max(-56, Math.min(54, this.pitch));
    this.fov = Math.max(59, Math.min(98, this.fov));
    const size = Math.tan(this.fov * 0.5 * rad);
    gl.uniform2f(this.angle, this.yaw * rad, this.pitch * rad);
    gl.uniform2f(this.scale, (size * w) / h, size);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
