/** Single textured surface: continuous GPU deformation without slice seams. */
export function createDragonWarp(image, low = false) {
  const canvas=document.createElement('canvas');
  const width=Math.min(low?768:1152,image.naturalWidth);
  canvas.width=width;canvas.height=Math.round(width*image.naturalHeight/image.naturalWidth*1.3);
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!gl)return null;
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}return s;}
  const vs=shader(gl.VERTEX_SHADER,'attribute vec2 position;varying vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}');
  const fs=shader(gl.FRAGMENT_SHADER,`precision mediump float;
    uniform sampler2D art;uniform float time;varying vec2 uv;
    void main(){float u=uv.x;float f=clamp((u-.12)/.88,0.,1.);float ease=f*f*(3.-2.*f);
      float dy=(sin(time*1.2-u*7.4)*.105+sin(time*.6-u*3.2)*.025)*(.08+.92*ease);
      vec2 sampleUV=vec2(u,uv.y*1.3-.15+dy);
      if(sampleUV.y<0.||sampleUV.y>1.){gl_FragColor=vec4(0.);return;}
      vec4 c=texture2D(art,sampleUV);float gray=dot(c.rgb,vec3(.299,.587,.114));gl_FragColor=vec4(vec3(gray),c.a);
    }`);
  if(!vs||!fs){gl.getExtension('WEBGL_lose_context')?.loseContext();return null;}
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.getExtension('WEBGL_lose_context')?.loseContext();return null;}
  gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  const clock=gl.getUniformLocation(program,'time');gl.uniform1i(gl.getUniformLocation(program,'art'),0);gl.viewport(0,0,canvas.width,canvas.height);
  let dead=false;canvas.addEventListener('webglcontextlost',()=>{dead=true;});
  return {canvas,render(time){if(dead)return null;gl.uniform1f(clock,time);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return canvas;},dispose(){dead=true;gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
