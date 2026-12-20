import{Clock as zs,HalfFloatType as Gs,NoBlending as Vs,Vector2 as Zt,WebGLRenderTarget as js}from"./three.module.min.js?v=4d8e72af";var q={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};import{ShaderMaterial as qt,UniformsUtils as ks}from"./three.module.min.js?v=4d8e72af";import{BufferGeometry as Us,Float32BufferAttribute as Qt,OrthographicCamera as Os,Mesh as Bs}from"./three.module.min.js?v=4d8e72af";var B=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},Fs=new Os(-1,1,1,-1,0,1),nt=class extends Us{constructor(){super(),this.setAttribute("position",new Qt([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new Qt([0,2,0,0,2,0],2))}},Hs=new nt,z=class{constructor(e){this._mesh=new Bs(Hs,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Fs)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}};var me=class extends B{constructor(e,t){super(),this.textureID=t!==void 0?t:"tDiffuse",e instanceof qt?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=ks.clone(e.uniforms),this.material=new qt({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new z(this.material)}render(e,t,r){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=r.texture),this.fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};var ge=class extends B{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,r){let s=e.getContext(),n=e.state;n.buffers.color.setMask(!1),n.buffers.depth.setMask(!1),n.buffers.color.setLocked(!0),n.buffers.depth.setLocked(!0);let i,o;this.inverse?(i=0,o=1):(i=1,o=0),n.buffers.stencil.setTest(!0),n.buffers.stencil.setOp(s.REPLACE,s.REPLACE,s.REPLACE),n.buffers.stencil.setFunc(s.ALWAYS,i,4294967295),n.buffers.stencil.setClear(o),n.buffers.stencil.setLocked(!0),e.setRenderTarget(r),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),n.buffers.color.setLocked(!1),n.buffers.depth.setLocked(!1),n.buffers.color.setMask(!0),n.buffers.depth.setMask(!0),n.buffers.stencil.setLocked(!1),n.buffers.stencil.setFunc(s.EQUAL,1,4294967295),n.buffers.stencil.setOp(s.KEEP,s.KEEP,s.KEEP),n.buffers.stencil.setLocked(!0)}},Pe=class extends B{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}};var it=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let r=e.getSize(new Zt);this._width=r.width,this._height=r.height,t=new js(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:Gs}),t.texture.name="EffectComposer.rt1"}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new me(q),this.copyPass.material.blending=Vs,this.clock=new zs}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());let t=this.renderer.getRenderTarget(),r=!1;for(let s=0,n=this.passes.length;s<n;s++){let i=this.passes[s];if(i.enabled!==!1){if(i.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(s),i.render(this.renderer,this.writeBuffer,this.readBuffer,e,r),i.needsSwap){if(r){let o=this.renderer.getContext(),a=this.renderer.state.buffers.stencil;a.setFunc(o.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),a.setFunc(o.EQUAL,1,4294967295)}this.swapBuffers()}ge!==void 0&&(i instanceof ge?r=!0:i instanceof Pe&&(r=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new Zt);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let r=this._width*this._pixelRatio,s=this._height*this._pixelRatio;this.renderTarget1.setSize(r,s),this.renderTarget2.setSize(r,s);for(let n=0;n<this.passes.length;n++)this.passes[n].setSize(r,s)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};import{Color as Ks}from"./three.module.min.js?v=4d8e72af";var rt=class extends B{constructor(e,t,r=null,s=null,n=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=r,this.clearColor=s,this.clearAlpha=n,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new Ks}render(e,t,r){let s=e.autoClear;e.autoClear=!1;let n,i;this.overrideMaterial!==null&&(i=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor)),this.clearAlpha!==null&&(n=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:r),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(n),this.overrideMaterial!==null&&(this.scene.overrideMaterial=i),e.autoClear=s}};import{AddEquation as Ie,Color as Js,CustomBlending as en,DataTexture as tn,DepthTexture as sn,DepthStencilFormat as nn,DstAlphaFactor as es,DstColorFactor as ts,HalfFloatType as ss,MeshNormalMaterial as rn,NearestFilter as ns,NoBlending as Z,RepeatWrapping as is,RGBAFormat as on,ShaderMaterial as xe,UniformsUtils as Se,UnsignedByteType as an,UnsignedInt248Type as ln,WebGLRenderTarget as rs,ZeroFactor as Le}from"./three.module.min.js?v=4d8e72af";import{DataTexture as Xs,Matrix4 as ot,RepeatWrapping as $t,Vector2 as Ws,Vector3 as at}from"./three.module.min.js?v=4d8e72af";var ve={name:"GTAOShader",defines:{PERSPECTIVE_CAMERA:1,SAMPLES:16,NORMAL_VECTOR_TYPE:1,DEPTH_SWIZZLING:"x",SCREEN_SPACE_RADIUS:0,SCREEN_SPACE_RADIUS_SCALE:100,SCENE_CLIP_BOX:0},uniforms:{tNormal:{value:null},tDepth:{value:null},tNoise:{value:null},resolution:{value:new Ws},cameraNear:{value:null},cameraFar:{value:null},cameraProjectionMatrix:{value:new ot},cameraProjectionMatrixInverse:{value:new ot},cameraWorldMatrix:{value:new ot},radius:{value:.25},distanceExponent:{value:1},thickness:{value:1},distanceFallOff:{value:1},scale:{value:1},sceneBoxMin:{value:new at(-1,-1,-1)},sceneBoxMax:{value:new at(1,1,1)}},vertexShader:`

		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		varying vec2 vUv;
		uniform highp sampler2D tNormal;
		uniform highp sampler2D tDepth;
		uniform sampler2D tNoise;
		uniform vec2 resolution;
		uniform float cameraNear;
		uniform float cameraFar;
		uniform mat4 cameraProjectionMatrix;
		uniform mat4 cameraProjectionMatrixInverse;		
		uniform mat4 cameraWorldMatrix;
		uniform float radius;
		uniform float distanceExponent;
		uniform float thickness;
		uniform float distanceFallOff;
		uniform float scale;
		#if SCENE_CLIP_BOX == 1
			uniform vec3 sceneBoxMin;
			uniform vec3 sceneBoxMax;
		#endif
		
		#include <common>
		#include <packing>

		#ifndef FRAGMENT_OUTPUT
		#define FRAGMENT_OUTPUT vec4(vec3(ao), 1.)
		#endif

		vec3 getViewPosition(const in vec2 screenPosition, const in float depth) {
			vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);
			vec4 viewSpacePosition = cameraProjectionMatrixInverse * clipSpacePosition;
			return viewSpacePosition.xyz / viewSpacePosition.w;
		}

		float getDepth(const vec2 uv) {  
			return textureLod(tDepth, uv.xy, 0.0).DEPTH_SWIZZLING;
		}

		float fetchDepth(const ivec2 uv) {   
			return texelFetch(tDepth, uv.xy, 0).DEPTH_SWIZZLING;
		}

		float getViewZ(const in float depth) {
			#if PERSPECTIVE_CAMERA == 1
				return perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
			#else
				return orthographicDepthToViewZ(depth, cameraNear, cameraFar);
			#endif
		}

		vec3 computeNormalFromDepth(const vec2 uv) {
			vec2 size = vec2(textureSize(tDepth, 0));
			ivec2 p = ivec2(uv * size);
			float c0 = fetchDepth(p);
			float l2 = fetchDepth(p - ivec2(2, 0));
			float l1 = fetchDepth(p - ivec2(1, 0));
			float r1 = fetchDepth(p + ivec2(1, 0));
			float r2 = fetchDepth(p + ivec2(2, 0));
			float b2 = fetchDepth(p - ivec2(0, 2));
			float b1 = fetchDepth(p - ivec2(0, 1));
			float t1 = fetchDepth(p + ivec2(0, 1));
			float t2 = fetchDepth(p + ivec2(0, 2));
			float dl = abs((2.0 * l1 - l2) - c0);
			float dr = abs((2.0 * r1 - r2) - c0);
			float db = abs((2.0 * b1 - b2) - c0);
			float dt = abs((2.0 * t1 - t2) - c0);
			vec3 ce = getViewPosition(uv, c0).xyz;
			vec3 dpdx = (dl < dr) ? ce - getViewPosition((uv - vec2(1.0 / size.x, 0.0)), l1).xyz : -ce + getViewPosition((uv + vec2(1.0 / size.x, 0.0)), r1).xyz;
			vec3 dpdy = (db < dt) ? ce - getViewPosition((uv - vec2(0.0, 1.0 / size.y)), b1).xyz : -ce + getViewPosition((uv + vec2(0.0, 1.0 / size.y)), t1).xyz;
			return normalize(cross(dpdx, dpdy));
		}

		vec3 getViewNormal(const vec2 uv) {
			#if NORMAL_VECTOR_TYPE == 2
				return normalize(textureLod(tNormal, uv, 0.).rgb);
			#elif NORMAL_VECTOR_TYPE == 1
				return unpackRGBToNormal(textureLod(tNormal, uv, 0.).rgb);
			#else
				return computeNormalFromDepth(uv);
			#endif
		}

		vec3 getSceneUvAndDepth(vec3 sampleViewPos) {
			vec4 sampleClipPos = cameraProjectionMatrix * vec4(sampleViewPos, 1.);
			vec2 sampleUv = sampleClipPos.xy / sampleClipPos.w * 0.5 + 0.5;
			float sampleSceneDepth = getDepth(sampleUv);
			return vec3(sampleUv, sampleSceneDepth);
		}
		
		void main() {
			float depth = getDepth(vUv.xy);
			if (depth >= 1.0) {
				discard;
				return;
			}
			vec3 viewPos = getViewPosition(vUv, depth);
			vec3 viewNormal = getViewNormal(vUv);

			float radiusToUse = radius;
			float distanceFalloffToUse = thickness;
			#if SCREEN_SPACE_RADIUS == 1
				float radiusScale = getViewPosition(vec2(0.5 + float(SCREEN_SPACE_RADIUS_SCALE) / resolution.x, 0.0), depth).x;
				radiusToUse *= radiusScale;
				distanceFalloffToUse *= radiusScale;
			#endif

			#if SCENE_CLIP_BOX == 1
				vec3 worldPos = (cameraWorldMatrix * vec4(viewPos, 1.0)).xyz;
				float boxDistance = length(max(vec3(0.0), max(sceneBoxMin - worldPos, worldPos - sceneBoxMax)));
				if (boxDistance > radiusToUse) {
					discard;
					return;
				}
			#endif
			
			vec2 noiseResolution = vec2(textureSize(tNoise, 0));
			vec2 noiseUv = vUv * resolution / noiseResolution;
			vec4 noiseTexel = textureLod(tNoise, noiseUv, 0.0);
			vec3 randomVec = noiseTexel.xyz * 2.0 - 1.0;
			vec3 tangent = normalize(vec3(randomVec.xy, 0.));
			vec3 bitangent = vec3(-tangent.y, tangent.x, 0.);
			mat3 kernelMatrix = mat3(tangent, bitangent, vec3(0., 0., 1.));

			const int DIRECTIONS = SAMPLES < 30 ? 3 : 5;
			const int STEPS = (SAMPLES + DIRECTIONS - 1) / DIRECTIONS;
			float ao = 0.0, totalWeight = 0.0;
			for (int i = 0; i < DIRECTIONS; ++i) {
				
				float angle = float(i) / float(DIRECTIONS) * PI;
				vec4 sampleDir = vec4(cos(angle), sin(angle), 0., 0.5 + 0.5 * noiseTexel.w); 
				sampleDir.xyz = normalize(kernelMatrix * sampleDir.xyz);

				vec3 viewDir = normalize(-viewPos.xyz);
				vec3 sliceBitangent = normalize(cross(sampleDir.xyz, viewDir));
				vec3 sliceTangent = cross(sliceBitangent, viewDir);
				vec3 normalInSlice = normalize(viewNormal - sliceBitangent * dot(viewNormal, sliceBitangent));
				
				vec3 tangentToNormalInSlice = cross(normalInSlice, sliceBitangent);
				vec2 cosHorizons = vec2(dot(viewDir, tangentToNormalInSlice), dot(viewDir, -tangentToNormalInSlice));
				
				for (int j = 0; j < STEPS; ++j) {
					vec3 sampleViewOffset = sampleDir.xyz * radiusToUse * sampleDir.w * pow(float(j + 1) / float(STEPS), distanceExponent);	

					vec3 sampleSceneUvDepth = getSceneUvAndDepth(viewPos + sampleViewOffset);
					vec3 sampleSceneViewPos = getViewPosition(sampleSceneUvDepth.xy, sampleSceneUvDepth.z);
					vec3 viewDelta = sampleSceneViewPos - viewPos;
					if (abs(viewDelta.z) < thickness) {
						float sampleCosHorizon = dot(viewDir, normalize(viewDelta));
						cosHorizons.x += max(0., (sampleCosHorizon - cosHorizons.x) * mix(1., 2. / float(j + 2), distanceFallOff));
					}		

					sampleSceneUvDepth = getSceneUvAndDepth(viewPos - sampleViewOffset);
					sampleSceneViewPos = getViewPosition(sampleSceneUvDepth.xy, sampleSceneUvDepth.z);
					viewDelta = sampleSceneViewPos - viewPos;
					if (abs(viewDelta.z) < thickness) {
						float sampleCosHorizon = dot(viewDir, normalize(viewDelta));
						cosHorizons.y += max(0., (sampleCosHorizon - cosHorizons.y) * mix(1., 2. / float(j + 2), distanceFallOff));
					}
				}

				vec2 sinHorizons = sqrt(1. - cosHorizons * cosHorizons);
				float nx = dot(normalInSlice, sliceTangent);
				float ny = dot(normalInSlice, viewDir);
				float nxb = 1. / 2. * (acos(cosHorizons.y) - acos(cosHorizons.x) + sinHorizons.x * cosHorizons.x - sinHorizons.y * cosHorizons.y);
				float nyb = 1. / 2. * (2. - cosHorizons.x * cosHorizons.x - cosHorizons.y * cosHorizons.y);
				float occlusion = nx * nxb + ny * nyb;
				ao += occlusion;
			}

			ao = clamp(ao / float(DIRECTIONS), 0., 1.);		
		#if SCENE_CLIP_BOX == 1
			ao = mix(ao, 1., smoothstep(0., radiusToUse, boxDistance));
		#endif
			ao = pow(ao, scale);

			gl_FragColor = FRAGMENT_OUTPUT;
		}`},Te={name:"GTAODepthShader",defines:{PERSPECTIVE_CAMERA:1},uniforms:{tDepth:{value:null},cameraNear:{value:null},cameraFar:{value:null}},vertexShader:`
		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		uniform sampler2D tDepth;
		uniform float cameraNear;
		uniform float cameraFar;
		varying vec2 vUv;

		#include <packing>

		float getLinearDepth( const in vec2 screenPosition ) {
			#if PERSPECTIVE_CAMERA == 1
				float fragCoordZ = texture2D( tDepth, screenPosition ).x;
				float viewZ = perspectiveDepthToViewZ( fragCoordZ, cameraNear, cameraFar );
				return viewZToOrthographicDepth( viewZ, cameraNear, cameraFar );
			#else
				return texture2D( tDepth, screenPosition ).x;
			#endif
		}

		void main() {
			float depth = getLinearDepth( vUv );
			gl_FragColor = vec4( vec3( 1.0 - depth ), 1.0 );

		}`},Ne={name:"GTAOBlendShader",uniforms:{tDiffuse:{value:null},intensity:{value:1}},vertexShader:`
		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		uniform float intensity;
		uniform sampler2D tDiffuse;
		varying vec2 vUv;

		void main() {
			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = vec4(mix(vec3(1.), texel.rgb, intensity), texel.a);
		}`};function Jt(h=5){let e=Math.floor(h)%2===0?Math.floor(h)+1:Math.floor(h),t=Ys(e),r=t.length,s=new Uint8Array(r*4);for(let i=0;i<r;++i){let o=t[i],a=2*Math.PI*o/r,l=new at(Math.cos(a),Math.sin(a),0).normalize();s[i*4]=(l.x*.5+.5)*255,s[i*4+1]=(l.y*.5+.5)*255,s[i*4+2]=127,s[i*4+3]=255}let n=new Xs(s,e,e);return n.wrapS=$t,n.wrapT=$t,n.needsUpdate=!0,n}function Ys(h){let e=Math.floor(h)%2===0?Math.floor(h)+1:Math.floor(h),t=e*e,r=Array(t).fill(0),s=Math.floor(e/2),n=e-1;for(let i=1;i<=t;){if(s===-1&&n===e?(n=e-2,s=0):(n===e&&(n=0),s<0&&(s=e-1)),r[s*e+n]!==0){n-=2,s++;continue}else r[s*e+n]=i++;n++,s--}return r}import{Matrix4 as Qs,Vector2 as qs,Vector3 as Zs}from"./three.module.min.js?v=4d8e72af";var Ae={name:"PoissonDenoiseShader",defines:{SAMPLES:16,SAMPLE_VECTORS:lt(16,2,1),NORMAL_VECTOR_TYPE:1,DEPTH_VALUE_SOURCE:0},uniforms:{tDiffuse:{value:null},tNormal:{value:null},tDepth:{value:null},tNoise:{value:null},resolution:{value:new qs},cameraProjectionMatrixInverse:{value:new Qs},lumaPhi:{value:5},depthPhi:{value:5},normalPhi:{value:5},radius:{value:4},index:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`

		varying vec2 vUv;

		uniform sampler2D tDiffuse;
		uniform sampler2D tNormal;
		uniform sampler2D tDepth;
		uniform sampler2D tNoise;
		uniform vec2 resolution;
		uniform mat4 cameraProjectionMatrixInverse;
		uniform float lumaPhi;
		uniform float depthPhi;
		uniform float normalPhi;
		uniform float radius;
		uniform int index;
		
		#include <common>
		#include <packing>

		#ifndef SAMPLE_LUMINANCE
		#define SAMPLE_LUMINANCE dot(vec3(0.2125, 0.7154, 0.0721), a)
		#endif

		#ifndef FRAGMENT_OUTPUT
		#define FRAGMENT_OUTPUT vec4(denoised, 1.)
		#endif

		float getLuminance(const in vec3 a) {
			return SAMPLE_LUMINANCE;
		}

		const vec3 poissonDisk[SAMPLES] = SAMPLE_VECTORS;

		vec3 getViewPosition(const in vec2 screenPosition, const in float depth) {
			vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);
			vec4 viewSpacePosition = cameraProjectionMatrixInverse * clipSpacePosition;
			return viewSpacePosition.xyz / viewSpacePosition.w;
		}
		
		float getDepth(const vec2 uv) {
		#if DEPTH_VALUE_SOURCE == 1    
			return textureLod(tDepth, uv.xy, 0.0).a;
		#else
			return textureLod(tDepth, uv.xy, 0.0).r;
		#endif
		}

		float fetchDepth(const ivec2 uv) {
			#if DEPTH_VALUE_SOURCE == 1    
				return texelFetch(tDepth, uv.xy, 0).a;
			#else
				return texelFetch(tDepth, uv.xy, 0).r;
			#endif
		}

		vec3 computeNormalFromDepth(const vec2 uv) {
			vec2 size = vec2(textureSize(tDepth, 0));
			ivec2 p = ivec2(uv * size);
			float c0 = fetchDepth(p);
			float l2 = fetchDepth(p - ivec2(2, 0));
			float l1 = fetchDepth(p - ivec2(1, 0));
			float r1 = fetchDepth(p + ivec2(1, 0));
			float r2 = fetchDepth(p + ivec2(2, 0));
			float b2 = fetchDepth(p - ivec2(0, 2));
			float b1 = fetchDepth(p - ivec2(0, 1));
			float t1 = fetchDepth(p + ivec2(0, 1));
			float t2 = fetchDepth(p + ivec2(0, 2));
			float dl = abs((2.0 * l1 - l2) - c0);
			float dr = abs((2.0 * r1 - r2) - c0);
			float db = abs((2.0 * b1 - b2) - c0);
			float dt = abs((2.0 * t1 - t2) - c0);
			vec3 ce = getViewPosition(uv, c0).xyz;
			vec3 dpdx = (dl < dr) ?  ce - getViewPosition((uv - vec2(1.0 / size.x, 0.0)), l1).xyz
									: -ce + getViewPosition((uv + vec2(1.0 / size.x, 0.0)), r1).xyz;
			vec3 dpdy = (db < dt) ?  ce - getViewPosition((uv - vec2(0.0, 1.0 / size.y)), b1).xyz
									: -ce + getViewPosition((uv + vec2(0.0, 1.0 / size.y)), t1).xyz;
			return normalize(cross(dpdx, dpdy));
		}

		vec3 getViewNormal(const vec2 uv) {
		#if NORMAL_VECTOR_TYPE == 2
			return normalize(textureLod(tNormal, uv, 0.).rgb);
		#elif NORMAL_VECTOR_TYPE == 1
			return unpackRGBToNormal(textureLod(tNormal, uv, 0.).rgb);
		#else
			return computeNormalFromDepth(uv);
		#endif
		}

		void denoiseSample(in vec3 center, in vec3 viewNormal, in vec3 viewPos, in vec2 sampleUv, inout vec3 denoised, inout float totalWeight) {
			vec4 sampleTexel = textureLod(tDiffuse, sampleUv, 0.0);
			float sampleDepth = getDepth(sampleUv);
			vec3 sampleNormal = getViewNormal(sampleUv);
			vec3 neighborColor = sampleTexel.rgb;
			vec3 viewPosSample = getViewPosition(sampleUv, sampleDepth);
			
			float normalDiff = dot(viewNormal, sampleNormal);
			float normalSimilarity = pow(max(normalDiff, 0.), normalPhi);
			float lumaDiff = abs(getLuminance(neighborColor) - getLuminance(center));
			float lumaSimilarity = max(1.0 - lumaDiff / lumaPhi, 0.0);
			float depthDiff = abs(dot(viewPos - viewPosSample, viewNormal));
			float depthSimilarity = max(1. - depthDiff / depthPhi, 0.);
			float w = lumaSimilarity * depthSimilarity * normalSimilarity;
		
			denoised += w * neighborColor;
			totalWeight += w;
		}
		
		void main() {
			float depth = getDepth(vUv.xy);	
			vec3 viewNormal = getViewNormal(vUv);	
			if (depth == 1. || dot(viewNormal, viewNormal) == 0.) {
				discard;
				return;
			}
			vec4 texel = textureLod(tDiffuse, vUv, 0.0);
			vec3 center = texel.rgb;
			vec3 viewPos = getViewPosition(vUv, depth);

			vec2 noiseResolution = vec2(textureSize(tNoise, 0));
			vec2 noiseUv = vUv * resolution / noiseResolution;
			vec4 noiseTexel = textureLod(tNoise, noiseUv, 0.0);
      		vec2 noiseVec = vec2(sin(noiseTexel[index % 4] * 2. * PI), cos(noiseTexel[index % 4] * 2. * PI));
    		mat2 rotationMatrix = mat2(noiseVec.x, -noiseVec.y, noiseVec.x, noiseVec.y);
		
			float totalWeight = 1.0;
			vec3 denoised = texel.rgb;
			for (int i = 0; i < SAMPLES; i++) {
				vec3 sampleDir = poissonDisk[i];
				vec2 offset = rotationMatrix * (sampleDir.xy * (1. + sampleDir.z * (radius - 1.)) / resolution);
				vec2 sampleUv = vUv + offset;
				denoiseSample(center, viewNormal, viewPos, sampleUv, denoised, totalWeight);
			}
		
			if (totalWeight > 0.) { 
				denoised /= totalWeight;
			}
			gl_FragColor = FRAGMENT_OUTPUT;
		}`};function lt(h,e,t){let r=$s(h,e,t),s="vec3[SAMPLES](";for(let n=0;n<h;n++){let i=r[n];s+=`vec3(${i.x}, ${i.y}, ${i.z})${n<h-1?",":")"}`}return s}function $s(h,e,t){let r=[];for(let s=0;s<h;s++){let n=2*Math.PI*e*s/h,i=Math.pow(s/(h-1),t);r.push(new Zs(Math.cos(n),Math.sin(n),i))}return r}var De=class{constructor(e=Math){this.grad3=[[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]],this.grad4=[[0,1,1,1],[0,1,1,-1],[0,1,-1,1],[0,1,-1,-1],[0,-1,1,1],[0,-1,1,-1],[0,-1,-1,1],[0,-1,-1,-1],[1,0,1,1],[1,0,1,-1],[1,0,-1,1],[1,0,-1,-1],[-1,0,1,1],[-1,0,1,-1],[-1,0,-1,1],[-1,0,-1,-1],[1,1,0,1],[1,1,0,-1],[1,-1,0,1],[1,-1,0,-1],[-1,1,0,1],[-1,1,0,-1],[-1,-1,0,1],[-1,-1,0,-1],[1,1,1,0],[1,1,-1,0],[1,-1,1,0],[1,-1,-1,0],[-1,1,1,0],[-1,1,-1,0],[-1,-1,1,0],[-1,-1,-1,0]],this.p=[];for(let t=0;t<256;t++)this.p[t]=Math.floor(e.random()*256);this.perm=[];for(let t=0;t<512;t++)this.perm[t]=this.p[t&255];this.simplex=[[0,1,2,3],[0,1,3,2],[0,0,0,0],[0,2,3,1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,2,3,0],[0,2,1,3],[0,0,0,0],[0,3,1,2],[0,3,2,1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,3,2,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,2,0,3],[0,0,0,0],[1,3,0,2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,3,0,1],[2,3,1,0],[1,0,2,3],[1,0,3,2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,0,3,1],[0,0,0,0],[2,1,3,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,0,1,3],[0,0,0,0],[0,0,0,0],[0,0,0,0],[3,0,1,2],[3,0,2,1],[0,0,0,0],[3,1,2,0],[2,1,0,3],[0,0,0,0],[0,0,0,0],[0,0,0,0],[3,1,0,2],[0,0,0,0],[3,2,0,1],[3,2,1,0]]}dot(e,t,r){return e[0]*t+e[1]*r}dot3(e,t,r,s){return e[0]*t+e[1]*r+e[2]*s}dot4(e,t,r,s,n){return e[0]*t+e[1]*r+e[2]*s+e[3]*n}noise(e,t){let r,s,n,i=.5*(Math.sqrt(3)-1),o=(e+t)*i,a=Math.floor(e+o),l=Math.floor(t+o),u=(3-Math.sqrt(3))/6,c=(a+l)*u,f=a-c,d=l-c,m=e-f,M=t-d,v,x;m>M?(v=1,x=0):(v=0,x=1);let S=m-v+u,_=M-x+u,T=m-1+2*u,N=M-1+2*u,D=a&255,y=l&255,p=this.perm[D+this.perm[y]]%12,g=this.perm[D+v+this.perm[y+x]]%12,A=this.perm[D+1+this.perm[y+1]]%12,E=.5-m*m-M*M;E<0?r=0:(E*=E,r=E*E*this.dot(this.grad3[p],m,M));let w=.5-S*S-_*_;w<0?s=0:(w*=w,s=w*w*this.dot(this.grad3[g],S,_));let C=.5-T*T-N*N;return C<0?n=0:(C*=C,n=C*C*this.dot(this.grad3[A],T,N)),70*(r+s+n)}noise3d(e,t,r){let s,n,i,o,l=(e+t+r)*.3333333333333333,u=Math.floor(e+l),c=Math.floor(t+l),f=Math.floor(r+l),d=1/6,m=(u+c+f)*d,M=u-m,v=c-m,x=f-m,S=e-M,_=t-v,T=r-x,N,D,y,p,g,A;S>=_?_>=T?(N=1,D=0,y=0,p=1,g=1,A=0):S>=T?(N=1,D=0,y=0,p=1,g=0,A=1):(N=0,D=0,y=1,p=1,g=0,A=1):_<T?(N=0,D=0,y=1,p=0,g=1,A=1):S<T?(N=0,D=1,y=0,p=0,g=1,A=1):(N=0,D=1,y=0,p=1,g=1,A=0);let E=S-N+d,w=_-D+d,C=T-y+d,R=S-p+2*d,I=_-g+2*d,P=T-A+2*d,H=S-1+3*d,K=_-1+3*d,L=T-1+3*d,U=u&255,G=c&255,O=f&255,F=this.perm[U+this.perm[G+this.perm[O]]]%12,te=this.perm[U+N+this.perm[G+D+this.perm[O+y]]]%12,ye=this.perm[U+p+this.perm[G+g+this.perm[O+A]]]%12,Ce=this.perm[U+1+this.perm[G+1+this.perm[O+1]]]%12,X=.6-S*S-_*_-T*T;X<0?s=0:(X*=X,s=X*X*this.dot3(this.grad3[F],S,_,T));let W=.6-E*E-w*w-C*C;W<0?n=0:(W*=W,n=W*W*this.dot3(this.grad3[te],E,w,C));let Y=.6-R*R-I*I-P*P;Y<0?i=0:(Y*=Y,i=Y*Y*this.dot3(this.grad3[ye],R,I,P));let Q=.6-H*H-K*K-L*L;return Q<0?o=0:(Q*=Q,o=Q*Q*this.dot3(this.grad3[Ce],H,K,L)),32*(s+n+i+o)}noise4d(e,t,r,s){let n=this.grad4,i=this.simplex,o=this.perm,a=(Math.sqrt(5)-1)/4,l=(5-Math.sqrt(5))/20,u,c,f,d,m,M=(e+t+r+s)*a,v=Math.floor(e+M),x=Math.floor(t+M),S=Math.floor(r+M),_=Math.floor(s+M),T=(v+x+S+_)*l,N=v-T,D=x-T,y=S-T,p=_-T,g=e-N,A=t-D,E=r-y,w=s-p,C=g>A?32:0,R=g>E?16:0,I=A>E?8:0,P=g>w?4:0,H=A>w?2:0,K=E>w?1:0,L=C+R+I+P+H+K,U=i[L][0]>=3?1:0,G=i[L][1]>=3?1:0,O=i[L][2]>=3?1:0,F=i[L][3]>=3?1:0,te=i[L][0]>=2?1:0,ye=i[L][1]>=2?1:0,Ce=i[L][2]>=2?1:0,X=i[L][3]>=2?1:0,W=i[L][0]>=1?1:0,Y=i[L][1]>=1?1:0,Q=i[L][2]>=1?1:0,Yt=i[L][3]>=1?1:0,ze=g-U+l,Ge=A-G+l,Ve=E-O+l,je=w-F+l,Ke=g-te+2*l,Xe=A-ye+2*l,We=E-Ce+2*l,Ye=w-X+2*l,Qe=g-W+3*l,qe=A-Y+3*l,Ze=E-Q+3*l,$e=w-Yt+3*l,Je=g-1+4*l,et=A-1+4*l,tt=E-1+4*l,st=w-1+4*l,oe=v&255,ae=x&255,le=S&255,ce=_&255,Ps=o[oe+o[ae+o[le+o[ce]]]]%32,Ns=o[oe+U+o[ae+G+o[le+O+o[ce+F]]]]%32,Ds=o[oe+te+o[ae+ye+o[le+Ce+o[ce+X]]]]%32,Is=o[oe+W+o[ae+Y+o[le+Q+o[ce+Yt]]]]%32,Ls=o[oe+1+o[ae+1+o[le+1+o[ce+1]]]]%32,ue=.6-g*g-A*A-E*E-w*w;ue<0?u=0:(ue*=ue,u=ue*ue*this.dot4(n[Ps],g,A,E,w));let he=.6-ze*ze-Ge*Ge-Ve*Ve-je*je;he<0?c=0:(he*=he,c=he*he*this.dot4(n[Ns],ze,Ge,Ve,je));let fe=.6-Ke*Ke-Xe*Xe-We*We-Ye*Ye;fe<0?f=0:(fe*=fe,f=fe*fe*this.dot4(n[Ds],Ke,Xe,We,Ye));let de=.6-Qe*Qe-qe*qe-Ze*Ze-$e*$e;de<0?d=0:(de*=de,d=de*de*this.dot4(n[Is],Qe,qe,Ze,$e));let pe=.6-Je*Je-et*et-tt*tt-st*st;return pe<0?m=0:(pe*=pe,m=pe*pe*this.dot4(n[Ls],Je,et,tt,st)),27*(u+c+f+d+m)}};var Ue=class h extends B{constructor(e,t,r,s,n,i,o){super(),this.width=r!==void 0?r:512,this.height=s!==void 0?s:512,this.clear=!0,this.camera=t,this.scene=e,this.output=0,this._renderGBuffer=!0,this._visibilityCache=new Map,this.blendIntensity=1,this.pdRings=2,this.pdRadiusExponent=2,this.pdSamples=16,this.gtaoNoiseTexture=Jt(),this.pdNoiseTexture=this.generateNoise(),this.gtaoRenderTarget=new rs(this.width,this.height,{type:ss}),this.pdRenderTarget=this.gtaoRenderTarget.clone(),this.gtaoMaterial=new xe({defines:Object.assign({},ve.defines),uniforms:Se.clone(ve.uniforms),vertexShader:ve.vertexShader,fragmentShader:ve.fragmentShader,blending:Z,depthTest:!1,depthWrite:!1}),this.gtaoMaterial.definesPERSPECTIVE_CAMERA=this.camera.isPerspectiveCamera?1:0,this.gtaoMaterial.uniforms.tNoise.value=this.gtaoNoiseTexture,this.gtaoMaterial.uniforms.resolution.value.set(this.width,this.height),this.gtaoMaterial.uniforms.cameraNear.value=this.camera.near,this.gtaoMaterial.uniforms.cameraFar.value=this.camera.far,this.normalMaterial=new rn,this.normalMaterial.blending=Z,this.pdMaterial=new xe({defines:Object.assign({},Ae.defines),uniforms:Se.clone(Ae.uniforms),vertexShader:Ae.vertexShader,fragmentShader:Ae.fragmentShader,depthTest:!1,depthWrite:!1}),this.pdMaterial.uniforms.tDiffuse.value=this.gtaoRenderTarget.texture,this.pdMaterial.uniforms.tNoise.value=this.pdNoiseTexture,this.pdMaterial.uniforms.resolution.value.set(this.width,this.height),this.pdMaterial.uniforms.lumaPhi.value=10,this.pdMaterial.uniforms.depthPhi.value=2,this.pdMaterial.uniforms.normalPhi.value=3,this.pdMaterial.uniforms.radius.value=8,this.depthRenderMaterial=new xe({defines:Object.assign({},Te.defines),uniforms:Se.clone(Te.uniforms),vertexShader:Te.vertexShader,fragmentShader:Te.fragmentShader,blending:Z}),this.depthRenderMaterial.uniforms.cameraNear.value=this.camera.near,this.depthRenderMaterial.uniforms.cameraFar.value=this.camera.far,this.copyMaterial=new xe({uniforms:Se.clone(q.uniforms),vertexShader:q.vertexShader,fragmentShader:q.fragmentShader,transparent:!0,depthTest:!1,depthWrite:!1,blendSrc:ts,blendDst:Le,blendEquation:Ie,blendSrcAlpha:es,blendDstAlpha:Le,blendEquationAlpha:Ie}),this.blendMaterial=new xe({uniforms:Se.clone(Ne.uniforms),vertexShader:Ne.vertexShader,fragmentShader:Ne.fragmentShader,transparent:!0,depthTest:!1,depthWrite:!1,blending:en,blendSrc:ts,blendDst:Le,blendEquation:Ie,blendSrcAlpha:es,blendDstAlpha:Le,blendEquationAlpha:Ie}),this.fsQuad=new z(null),this.originalClearColor=new Js,this.setGBuffer(n?n.depthTexture:void 0,n?n.normalTexture:void 0),i!==void 0&&this.updateGtaoMaterial(i),o!==void 0&&this.updatePdMaterial(o)}dispose(){this.gtaoNoiseTexture.dispose(),this.pdNoiseTexture.dispose(),this.normalRenderTarget.dispose(),this.gtaoRenderTarget.dispose(),this.pdRenderTarget.dispose(),this.normalMaterial.dispose(),this.pdMaterial.dispose(),this.copyMaterial.dispose(),this.depthRenderMaterial.dispose(),this.fsQuad.dispose()}setGBuffer(e,t){e!==void 0?(this.depthTexture=e,this.normalTexture=t,this._renderGBuffer=!1):(this.depthTexture=new sn,this.depthTexture.format=nn,this.depthTexture.type=ln,this.normalRenderTarget=new rs(this.width,this.height,{minFilter:ns,magFilter:ns,type:ss,depthTexture:this.depthTexture}),this.normalTexture=this.normalRenderTarget.texture,this._renderGBuffer=!0);let r=this.normalTexture?1:0,s=this.depthTexture===this.normalTexture?"w":"x";this.gtaoMaterial.defines.NORMAL_VECTOR_TYPE=r,this.gtaoMaterial.defines.DEPTH_SWIZZLING=s,this.gtaoMaterial.uniforms.tNormal.value=this.normalTexture,this.gtaoMaterial.uniforms.tDepth.value=this.depthTexture,this.pdMaterial.defines.NORMAL_VECTOR_TYPE=r,this.pdMaterial.defines.DEPTH_SWIZZLING=s,this.pdMaterial.uniforms.tNormal.value=this.normalTexture,this.pdMaterial.uniforms.tDepth.value=this.depthTexture,this.depthRenderMaterial.uniforms.tDepth.value=this.normalRenderTarget.depthTexture}setSceneClipBox(e){e?(this.gtaoMaterial.needsUpdate=this.gtaoMaterial.defines.SCENE_CLIP_BOX!==1,this.gtaoMaterial.defines.SCENE_CLIP_BOX=1,this.gtaoMaterial.uniforms.sceneBoxMin.value.copy(e.min),this.gtaoMaterial.uniforms.sceneBoxMax.value.copy(e.max)):(this.gtaoMaterial.needsUpdate=this.gtaoMaterial.defines.SCENE_CLIP_BOX===0,this.gtaoMaterial.defines.SCENE_CLIP_BOX=0)}updateGtaoMaterial(e){e.radius!==void 0&&(this.gtaoMaterial.uniforms.radius.value=e.radius),e.distanceExponent!==void 0&&(this.gtaoMaterial.uniforms.distanceExponent.value=e.distanceExponent),e.thickness!==void 0&&(this.gtaoMaterial.uniforms.thickness.value=e.thickness),e.distanceFallOff!==void 0&&(this.gtaoMaterial.uniforms.distanceFallOff.value=e.distanceFallOff,this.gtaoMaterial.needsUpdate=!0),e.scale!==void 0&&(this.gtaoMaterial.uniforms.scale.value=e.scale),e.samples!==void 0&&e.samples!==this.gtaoMaterial.defines.SAMPLES&&(this.gtaoMaterial.defines.SAMPLES=e.samples,this.gtaoMaterial.needsUpdate=!0),e.screenSpaceRadius!==void 0&&(e.screenSpaceRadius?1:0)!==this.gtaoMaterial.defines.SCREEN_SPACE_RADIUS&&(this.gtaoMaterial.defines.SCREEN_SPACE_RADIUS=e.screenSpaceRadius?1:0,this.gtaoMaterial.needsUpdate=!0)}updatePdMaterial(e){let t=!1;e.lumaPhi!==void 0&&(this.pdMaterial.uniforms.lumaPhi.value=e.lumaPhi),e.depthPhi!==void 0&&(this.pdMaterial.uniforms.depthPhi.value=e.depthPhi),e.normalPhi!==void 0&&(this.pdMaterial.uniforms.normalPhi.value=e.normalPhi),e.radius!==void 0&&e.radius!==this.radius&&(this.pdMaterial.uniforms.radius.value=e.radius),e.radiusExponent!==void 0&&e.radiusExponent!==this.pdRadiusExponent&&(this.pdRadiusExponent=e.radiusExponent,t=!0),e.rings!==void 0&&e.rings!==this.pdRings&&(this.pdRings=e.rings,t=!0),e.samples!==void 0&&e.samples!==this.pdSamples&&(this.pdSamples=e.samples,t=!0),t&&(this.pdMaterial.defines.SAMPLES=this.pdSamples,this.pdMaterial.defines.SAMPLE_VECTORS=lt(this.pdSamples,this.pdRings,this.pdRadiusExponent),this.pdMaterial.needsUpdate=!0)}render(e,t,r){switch(this._renderGBuffer&&(this.overrideVisibility(),this.renderOverride(e,this.normalMaterial,this.normalRenderTarget,7829503,1),this.restoreVisibility()),this.gtaoMaterial.uniforms.cameraNear.value=this.camera.near,this.gtaoMaterial.uniforms.cameraFar.value=this.camera.far,this.gtaoMaterial.uniforms.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix),this.gtaoMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse),this.gtaoMaterial.uniforms.cameraWorldMatrix.value.copy(this.camera.matrixWorld),this.renderPass(e,this.gtaoMaterial,this.gtaoRenderTarget,16777215,1),this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse),this.renderPass(e,this.pdMaterial,this.pdRenderTarget,16777215,1),this.output){case h.OUTPUT.Diffuse:this.copyMaterial.uniforms.tDiffuse.value=r.texture,this.copyMaterial.blending=Z,this.renderPass(e,this.copyMaterial,this.renderToScreen?null:t);break;case h.OUTPUT.AO:this.copyMaterial.uniforms.tDiffuse.value=this.gtaoRenderTarget.texture,this.copyMaterial.blending=Z,this.renderPass(e,this.copyMaterial,this.renderToScreen?null:t);break;case h.OUTPUT.Denoise:this.copyMaterial.uniforms.tDiffuse.value=this.pdRenderTarget.texture,this.copyMaterial.blending=Z,this.renderPass(e,this.copyMaterial,this.renderToScreen?null:t);break;case h.OUTPUT.Depth:this.depthRenderMaterial.uniforms.cameraNear.value=this.camera.near,this.depthRenderMaterial.uniforms.cameraFar.value=this.camera.far,this.renderPass(e,this.depthRenderMaterial,this.renderToScreen?null:t);break;case h.OUTPUT.Normal:this.copyMaterial.uniforms.tDiffuse.value=this.normalRenderTarget.texture,this.copyMaterial.blending=Z,this.renderPass(e,this.copyMaterial,this.renderToScreen?null:t);break;case h.OUTPUT.Default:this.copyMaterial.uniforms.tDiffuse.value=r.texture,this.copyMaterial.blending=Z,this.renderPass(e,this.copyMaterial,this.renderToScreen?null:t),this.blendMaterial.uniforms.intensity.value=this.blendIntensity,this.blendMaterial.uniforms.tDiffuse.value=this.pdRenderTarget.texture,this.renderPass(e,this.blendMaterial,this.renderToScreen?null:t);break;default:console.warn("THREE.GTAOPass: Unknown output type.")}}renderPass(e,t,r,s,n){e.getClearColor(this.originalClearColor);let i=e.getClearAlpha(),o=e.autoClear;e.setRenderTarget(r),e.autoClear=!1,s!=null&&(e.setClearColor(s),e.setClearAlpha(n||0),e.clear()),this.fsQuad.material=t,this.fsQuad.render(e),e.autoClear=o,e.setClearColor(this.originalClearColor),e.setClearAlpha(i)}renderOverride(e,t,r,s,n){e.getClearColor(this.originalClearColor);let i=e.getClearAlpha(),o=e.autoClear;e.setRenderTarget(r),e.autoClear=!1,s=t.clearColor||s,n=t.clearAlpha||n,s!=null&&(e.setClearColor(s),e.setClearAlpha(n||0),e.clear()),this.scene.overrideMaterial=t,e.render(this.scene,this.camera),this.scene.overrideMaterial=null,e.autoClear=o,e.setClearColor(this.originalClearColor),e.setClearAlpha(i)}setSize(e,t){this.width=e,this.height=t,this.gtaoRenderTarget.setSize(e,t),this.normalRenderTarget.setSize(e,t),this.pdRenderTarget.setSize(e,t),this.gtaoMaterial.uniforms.resolution.value.set(e,t),this.gtaoMaterial.uniforms.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix),this.gtaoMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse),this.pdMaterial.uniforms.resolution.value.set(e,t),this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse)}overrideVisibility(){let e=this.scene,t=this._visibilityCache;e.traverse(function(r){t.set(r,r.visible),(r.isPoints||r.isLine)&&(r.visible=!1)})}restoreVisibility(){let e=this.scene,t=this._visibilityCache;e.traverse(function(r){let s=t.get(r);r.visible=s}),t.clear()}generateNoise(e=64){let t=new De,r=e*e*4,s=new Uint8Array(r);for(let i=0;i<e;i++)for(let o=0;o<e;o++){let a=i,l=o;s[(i*e+o)*4]=(t.noise(a,l)*.5+.5)*255,s[(i*e+o)*4+1]=(t.noise(a+e,l)*.5+.5)*255,s[(i*e+o)*4+2]=(t.noise(a,l+e)*.5+.5)*255,s[(i*e+o)*4+3]=(t.noise(a+e,l+e)*.5+.5)*255}let n=new tn(s,e,e,on,an);return n.wrapS=is,n.wrapT=is,n.needsUpdate=!0,n}};Ue.OUTPUT={Default:0,Diffuse:1,Depth:2,Normal:3,AO:4,Denoise:5};import{AdditiveBlending as un,Color as as,HalfFloatType as ct,MeshBasicMaterial as hn,ShaderMaterial as Oe,UniformsUtils as ls,Vector2 as $,Vector3 as Me,WebGLRenderTarget as ut}from"./three.module.min.js?v=4d8e72af";import{Color as cn}from"./three.module.min.js?v=4d8e72af";var os={name:"LuminosityHighPassShader",shaderID:"luminosityHighPass",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new cn(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			vec3 luma = vec3( 0.299, 0.587, 0.114 );

			float v = dot( texel.xyz, luma );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var Ee=class h extends B{constructor(e,t,r,s){super(),this.strength=t!==void 0?t:1,this.radius=r,this.threshold=s,this.resolution=e!==void 0?new $(e.x,e.y):new $(256,256),this.clearColor=new as(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let n=Math.round(this.resolution.x/2),i=Math.round(this.resolution.y/2);this.renderTargetBright=new ut(n,i,{type:ct}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let c=0;c<this.nMips;c++){let f=new ut(n,i,{type:ct});f.texture.name="UnrealBloomPass.h"+c,f.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(f);let d=new ut(n,i,{type:ct});d.texture.name="UnrealBloomPass.v"+c,d.texture.generateMipmaps=!1,this.renderTargetsVertical.push(d),n=Math.round(n/2),i=Math.round(i/2)}let o=os;this.highPassUniforms=ls.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=s,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new Oe({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let a=[3,5,7,9,11];n=Math.round(this.resolution.x/2),i=Math.round(this.resolution.y/2);for(let c=0;c<this.nMips;c++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(a[c])),this.separableBlurMaterials[c].uniforms.invSize.value=new $(1/n,1/i),n=Math.round(n/2),i=Math.round(i/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let l=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=l,this.bloomTintColors=[new Me(1,1,1),new Me(1,1,1),new Me(1,1,1),new Me(1,1,1),new Me(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;let u=q;this.copyUniforms=ls.clone(u.uniforms),this.blendMaterial=new Oe({uniforms:this.copyUniforms,vertexShader:u.vertexShader,fragmentShader:u.fragmentShader,blending:un,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new as,this.oldClearAlpha=1,this.basic=new hn,this.fsQuad=new z(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,t){let r=Math.round(e/2),s=Math.round(t/2);this.renderTargetBright.setSize(r,s);for(let n=0;n<this.nMips;n++)this.renderTargetsHorizontal[n].setSize(r,s),this.renderTargetsVertical[n].setSize(r,s),this.separableBlurMaterials[n].uniforms.invSize.value=new $(1/r,1/s),r=Math.round(r/2),s=Math.round(s/2)}render(e,t,r,s,n){e.getClearColor(this._oldClearColor),this.oldClearAlpha=e.getClearAlpha();let i=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),n&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=r.texture,e.setRenderTarget(null),e.clear(),this.fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this.fsQuad.render(e);let o=this.renderTargetBright;for(let a=0;a<this.nMips;a++)this.fsQuad.material=this.separableBlurMaterials[a],this.separableBlurMaterials[a].uniforms.colorTexture.value=o.texture,this.separableBlurMaterials[a].uniforms.direction.value=h.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[a]),e.clear(),this.fsQuad.render(e),this.separableBlurMaterials[a].uniforms.colorTexture.value=this.renderTargetsHorizontal[a].texture,this.separableBlurMaterials[a].uniforms.direction.value=h.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[a]),e.clear(),this.fsQuad.render(e),o=this.renderTargetsVertical[a];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this.fsQuad.render(e),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,n&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(r),this.fsQuad.render(e)),e.setClearColor(this._oldClearColor,this.oldClearAlpha),e.autoClear=i}getSeperableBlurMaterial(e){let t=[];for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(e*e))/e);return new Oe({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new $(.5,.5)},direction:{value:new $(.5,.5)},gaussianCoefficients:{value:t}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(e){return new Oe({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}};Ee.BlurDirectionX=new $(1,0);Ee.BlurDirectionY=new $(0,1);import{ColorManagement as fn,RawShaderMaterial as dn,UniformsUtils as pn,LinearToneMapping as mn,ReinhardToneMapping as gn,CineonToneMapping as vn,AgXToneMapping as Tn,ACESFilmicToneMapping as An,SRGBTransfer as xn}from"./three.module.min.js?v=4d8e72af";var cs={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`
	
		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = OptimizedCineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var ht=class extends B{constructor(){super();let e=cs;this.uniforms=pn.clone(e.uniforms),this.material=new dn({name:e.name,uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader}),this.fsQuad=new z(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,r){this.uniforms.tDiffuse.value=r.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},fn.getTransfer(this._outputColorSpace)===xn&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===mn?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===gn?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===vn?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===An?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Tn&&(this.material.defines.AGX_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};import{DataTextureLoader as Sn,DataUtils as Be,FloatType as ft,HalfFloatType as Fe,LinearFilter as us,LinearSRGBColorSpace as Mn}from"./three.module.min.js?v=4d8e72af";var dt=class extends Sn{constructor(e){super(e),this.type=Fe}parse(e){let i=function(p,g){switch(p){case 1:throw new Error("THREE.RGBELoader: Read Error: "+(g||""));case 2:throw new Error("THREE.RGBELoader: Write Error: "+(g||""));case 3:throw new Error("THREE.RGBELoader: Bad File Format: "+(g||""));default:case 4:throw new Error("THREE.RGBELoader: Memory Error: "+(g||""))}},u=`
`,c=function(p,g,A){g=g||1024;let w=p.pos,C=-1,R=0,I="",P=String.fromCharCode.apply(null,new Uint16Array(p.subarray(w,w+128)));for(;0>(C=P.indexOf(u))&&R<g&&w<p.byteLength;)I+=P,R+=P.length,w+=128,P+=String.fromCharCode.apply(null,new Uint16Array(p.subarray(w,w+128)));return-1<C?(A!==!1&&(p.pos+=R+C+1),I+P.slice(0,C)):!1},f=function(p){let g=/^#\?(\S+)/,A=/^\s*GAMMA\s*=\s*(\d+(\.\d+)?)\s*$/,E=/^\s*EXPOSURE\s*=\s*(\d+(\.\d+)?)\s*$/,w=/^\s*FORMAT=(\S+)\s*$/,C=/^\s*\-Y\s+(\d+)\s+\+X\s+(\d+)\s*$/,R={valid:0,string:"",comments:"",programtype:"RGBE",format:"",gamma:1,exposure:1,width:0,height:0},I,P;for((p.pos>=p.byteLength||!(I=c(p)))&&i(1,"no header found"),(P=I.match(g))||i(3,"bad initial token"),R.valid|=1,R.programtype=P[1],R.string+=I+`
`;I=c(p),I!==!1;){if(R.string+=I+`
`,I.charAt(0)==="#"){R.comments+=I+`
`;continue}if((P=I.match(A))&&(R.gamma=parseFloat(P[1])),(P=I.match(E))&&(R.exposure=parseFloat(P[1])),(P=I.match(w))&&(R.valid|=2,R.format=P[1]),(P=I.match(C))&&(R.valid|=4,R.height=parseInt(P[1],10),R.width=parseInt(P[2],10)),R.valid&2&&R.valid&4)break}return R.valid&2||i(3,"missing format specifier"),R.valid&4||i(3,"missing image size specifier"),R},d=function(p,g,A){let E=g;if(E<8||E>32767||p[0]!==2||p[1]!==2||p[2]&128)return new Uint8Array(p);E!==(p[2]<<8|p[3])&&i(3,"wrong scanline width");let w=new Uint8Array(4*g*A);w.length||i(4,"unable to allocate buffer space");let C=0,R=0,I=4*E,P=new Uint8Array(4),H=new Uint8Array(I),K=A;for(;K>0&&R<p.byteLength;){R+4>p.byteLength&&i(1),P[0]=p[R++],P[1]=p[R++],P[2]=p[R++],P[3]=p[R++],(P[0]!=2||P[1]!=2||(P[2]<<8|P[3])!=E)&&i(3,"bad rgbe scanline format");let L=0,U;for(;L<I&&R<p.byteLength;){U=p[R++];let O=U>128;if(O&&(U-=128),(U===0||L+U>I)&&i(3,"bad scanline data"),O){let F=p[R++];for(let te=0;te<U;te++)H[L++]=F}else H.set(p.subarray(R,R+U),L),L+=U,R+=U}let G=E;for(let O=0;O<G;O++){let F=0;w[C]=H[O+F],F+=E,w[C+1]=H[O+F],F+=E,w[C+2]=H[O+F],F+=E,w[C+3]=H[O+F],C+=4}K--}return w},m=function(p,g,A,E){let w=p[g+3],C=Math.pow(2,w-128)/255;A[E+0]=p[g+0]*C,A[E+1]=p[g+1]*C,A[E+2]=p[g+2]*C,A[E+3]=1},M=function(p,g,A,E){let w=p[g+3],C=Math.pow(2,w-128)/255;A[E+0]=Be.toHalfFloat(Math.min(p[g+0]*C,65504)),A[E+1]=Be.toHalfFloat(Math.min(p[g+1]*C,65504)),A[E+2]=Be.toHalfFloat(Math.min(p[g+2]*C,65504)),A[E+3]=Be.toHalfFloat(1)},v=new Uint8Array(e);v.pos=0;let x=f(v),S=x.width,_=x.height,T=d(v.subarray(v.pos),S,_),N,D,y;switch(this.type){case ft:y=T.length/4;let p=new Float32Array(y*4);for(let A=0;A<y;A++)m(T,A*4,p,A*4);N=p,D=ft;break;case Fe:y=T.length/4;let g=new Uint16Array(y*4);for(let A=0;A<y;A++)M(T,A*4,g,A*4);N=g,D=Fe;break;default:throw new Error("THREE.RGBELoader: Unsupported type: "+this.type)}return{width:S,height:_,data:N,header:x.string,gamma:x.gamma,exposure:x.exposure,type:D}}setDataType(e){return this.type=e,this}load(e,t,r,s){function n(i,o){switch(i.type){case ft:case Fe:i.colorSpace=Mn,i.minFilter=us,i.magFilter=us,i.generateMipmaps=!1,i.flipY=!0;break}t&&t(i,o)}return super.load(e,n,r,s)}};import{AnimationClip as Rn,Bone as _n,Box3 as bn,BufferAttribute as mt,BufferGeometry as yn,ClampToEdgeWrapping as Cn,Color as ne,ColorManagement as fs,DirectionalLight as Pn,DoubleSide as Nn,FileLoader as Ss,FrontSide as Dn,Group as gt,ImageBitmapLoader as In,InstancedMesh as Ln,InterleavedBuffer as Un,InterleavedBufferAttribute as On,Interpolant as Bn,InterpolateDiscrete as Fn,InterpolateLinear as Ms,Line as Hn,LineBasicMaterial as kn,LineLoop as zn,LineSegments as Gn,LinearFilter as Es,LinearMipmapLinearFilter as ws,LinearMipmapNearestFilter as Vn,LinearSRGBColorSpace as V,Loader as jn,LoaderUtils as _e,Material as vt,MathUtils as Kn,Matrix4 as He,Mesh as Xn,MeshBasicMaterial as Re,MeshPhysicalMaterial as j,MeshStandardMaterial as Rs,MirroredRepeatWrapping as Wn,NearestFilter as Yn,NearestMipmapLinearFilter as Qn,NearestMipmapNearestFilter as qn,NumberKeyframeTrack as ds,Object3D as _s,OrthographicCamera as Zn,PerspectiveCamera as $n,PointLight as Jn,Points as ei,PointsMaterial as ti,PropertyBinding as si,Quaternion as bs,QuaternionKeyframeTrack as ps,RepeatWrapping as St,Skeleton as ni,SkinnedMesh as ii,Sphere as ri,SpotLight as oi,Texture as ms,TextureLoader as ai,TriangleFanDrawMode as li,TriangleStripDrawMode as ci,Vector2 as ys,Vector3 as ie,VectorKeyframeTrack as gs,SRGBColorSpace as be,InstancedBufferAttribute as ui}from"./three.module.min.js?v=4d8e72af";import{BufferAttribute as hr,BufferGeometry as fr,Float32BufferAttribute as dr,InstancedBufferAttribute as pr,InterleavedBuffer as mr,InterleavedBufferAttribute as gr,TriangleFanDrawMode as hs,TriangleStripDrawMode as En,TrianglesDrawMode as wn,Vector3 as vr}from"./three.module.min.js?v=4d8e72af";function pt(h,e){if(e===wn)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),h;if(e===hs||e===En){let t=h.getIndex();if(t===null){let i=[],o=h.getAttribute("position");if(o!==void 0){for(let a=0;a<o.count;a++)i.push(a);h.setIndex(i),t=h.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),h}let r=t.count-2,s=[];if(e===hs)for(let i=1;i<=r;i++)s.push(t.getX(0)),s.push(t.getX(i)),s.push(t.getX(i+1));else for(let i=0;i<r;i++)i%2===0?(s.push(t.getX(i)),s.push(t.getX(i+1)),s.push(t.getX(i+2))):(s.push(t.getX(i+2)),s.push(t.getX(i+1)),s.push(t.getX(i)));s.length/3!==r&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.");let n=h.clone();return n.setIndex(s),n.clearGroups(),n}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",e),h}var Mt=class extends jn{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(t){return new _t(t)}),this.register(function(t){return new Ut(t)}),this.register(function(t){return new Ot(t)}),this.register(function(t){return new Bt(t)}),this.register(function(t){return new yt(t)}),this.register(function(t){return new Ct(t)}),this.register(function(t){return new Pt(t)}),this.register(function(t){return new Nt(t)}),this.register(function(t){return new Rt(t)}),this.register(function(t){return new Dt(t)}),this.register(function(t){return new bt(t)}),this.register(function(t){return new Lt(t)}),this.register(function(t){return new It(t)}),this.register(function(t){return new Et(t)}),this.register(function(t){return new Ft(t)}),this.register(function(t){return new Ht(t)})}load(e,t,r,s){let n=this,i;if(this.resourcePath!=="")i=this.resourcePath;else if(this.path!==""){let l=_e.extractUrlBase(e);i=_e.resolveURL(l,this.path)}else i=_e.extractUrlBase(e);this.manager.itemStart(e);let o=function(l){s?s(l):console.error(l),n.manager.itemError(e),n.manager.itemEnd(e)},a=new Ss(this.manager);a.setPath(this.path),a.setResponseType("arraybuffer"),a.setRequestHeader(this.requestHeader),a.setWithCredentials(this.withCredentials),a.load(e,function(l){try{n.parse(l,i,function(u){t(u),n.manager.itemEnd(e)},o)}catch(u){o(u)}},r,o)}setDRACOLoader(e){return this.dracoLoader=e,this}setDDSLoader(){throw new Error('THREE.GLTFLoader: "MSFT_texture_dds" no longer supported. Please update to "KHR_texture_basisu".')}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,r,s){let n,i={},o={},a=new TextDecoder;if(typeof e=="string")n=JSON.parse(e);else if(e instanceof ArrayBuffer)if(a.decode(new Uint8Array(e,0,4))===Cs){try{i[b.KHR_BINARY_GLTF]=new kt(e)}catch(c){s&&s(c);return}n=JSON.parse(i[b.KHR_BINARY_GLTF].content)}else n=JSON.parse(a.decode(e));else n=e;if(n.asset===void 0||n.asset.version[0]<2){s&&s(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let l=new Wt(n,{path:t||this.resourcePath||"",crossOrigin:this.crossOrigin,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});l.fileLoader.setRequestHeader(this.requestHeader);for(let u=0;u<this.pluginCallbacks.length;u++){let c=this.pluginCallbacks[u](l);c.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),o[c.name]=c,i[c.name]=!0}if(n.extensionsUsed)for(let u=0;u<n.extensionsUsed.length;++u){let c=n.extensionsUsed[u],f=n.extensionsRequired||[];switch(c){case b.KHR_MATERIALS_UNLIT:i[c]=new wt;break;case b.KHR_DRACO_MESH_COMPRESSION:i[c]=new zt(n,this.dracoLoader);break;case b.KHR_TEXTURE_TRANSFORM:i[c]=new Gt;break;case b.KHR_MESH_QUANTIZATION:i[c]=new Vt;break;default:f.indexOf(c)>=0&&o[c]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+c+'".')}}l.setExtensions(i),l.setPlugins(o),l.parse(r,s)}parseAsync(e,t){let r=this;return new Promise(function(s,n){r.parse(e,t,s,n)})}};function hi(){let h={};return{get:function(e){return h[e]},add:function(e,t){h[e]=t},remove:function(e){delete h[e]},removeAll:function(){h={}}}}var b={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},Et=class{constructor(e){this.parser=e,this.name=b.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let r=0,s=t.length;r<s;r++){let n=t[r];n.extensions&&n.extensions[this.name]&&n.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,n.extensions[this.name].light)}}_loadLight(e){let t=this.parser,r="light:"+e,s=t.cache.get(r);if(s)return s;let n=t.json,a=((n.extensions&&n.extensions[this.name]||{}).lights||[])[e],l,u=new ne(16777215);a.color!==void 0&&u.setRGB(a.color[0],a.color[1],a.color[2],V);let c=a.range!==void 0?a.range:0;switch(a.type){case"directional":l=new Pn(u),l.target.position.set(0,0,-1),l.add(l.target);break;case"point":l=new Jn(u),l.distance=c;break;case"spot":l=new oi(u),l.distance=c,a.spot=a.spot||{},a.spot.innerConeAngle=a.spot.innerConeAngle!==void 0?a.spot.innerConeAngle:0,a.spot.outerConeAngle=a.spot.outerConeAngle!==void 0?a.spot.outerConeAngle:Math.PI/4,l.angle=a.spot.outerConeAngle,l.penumbra=1-a.spot.innerConeAngle/a.spot.outerConeAngle,l.target.position.set(0,0,-1),l.add(l.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+a.type)}return l.position.set(0,0,0),l.decay=2,ee(l,a),a.intensity!==void 0&&(l.intensity=a.intensity),l.name=t.createUniqueName(a.name||"light_"+e),s=Promise.resolve(l),t.cache.add(r,s),s}getDependency(e,t){if(e==="light")return this._loadLight(t)}createNodeAttachment(e){let t=this,r=this.parser,n=r.json.nodes[e],o=(n.extensions&&n.extensions[this.name]||{}).light;return o===void 0?null:this._loadLight(o).then(function(a){return r._getNodeRef(t.cache,o,a)})}},wt=class{constructor(){this.name=b.KHR_MATERIALS_UNLIT}getMaterialType(){return Re}extendParams(e,t,r){let s=[];e.color=new ne(1,1,1),e.opacity=1;let n=t.pbrMetallicRoughness;if(n){if(Array.isArray(n.baseColorFactor)){let i=n.baseColorFactor;e.color.setRGB(i[0],i[1],i[2],V),e.opacity=i[3]}n.baseColorTexture!==void 0&&s.push(r.assignTexture(e,"map",n.baseColorTexture,be))}return Promise.all(s)}},Rt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let s=this.parser.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=s.extensions[this.name].emissiveStrength;return n!==void 0&&(t.emissiveIntensity=n),Promise.resolve()}},_t=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];if(i.clearcoatFactor!==void 0&&(t.clearcoat=i.clearcoatFactor),i.clearcoatTexture!==void 0&&n.push(r.assignTexture(t,"clearcoatMap",i.clearcoatTexture)),i.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=i.clearcoatRoughnessFactor),i.clearcoatRoughnessTexture!==void 0&&n.push(r.assignTexture(t,"clearcoatRoughnessMap",i.clearcoatRoughnessTexture)),i.clearcoatNormalTexture!==void 0&&(n.push(r.assignTexture(t,"clearcoatNormalMap",i.clearcoatNormalTexture)),i.clearcoatNormalTexture.scale!==void 0)){let o=i.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new ys(o,o)}return Promise.all(n)}},bt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];return i.iridescenceFactor!==void 0&&(t.iridescence=i.iridescenceFactor),i.iridescenceTexture!==void 0&&n.push(r.assignTexture(t,"iridescenceMap",i.iridescenceTexture)),i.iridescenceIor!==void 0&&(t.iridescenceIOR=i.iridescenceIor),t.iridescenceThicknessRange===void 0&&(t.iridescenceThicknessRange=[100,400]),i.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessRange[0]=i.iridescenceThicknessMinimum),i.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessRange[1]=i.iridescenceThicknessMaximum),i.iridescenceThicknessTexture!==void 0&&n.push(r.assignTexture(t,"iridescenceThicknessMap",i.iridescenceThicknessTexture)),Promise.all(n)}},yt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_SHEEN}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[];t.sheenColor=new ne(0,0,0),t.sheenRoughness=0,t.sheen=1;let i=s.extensions[this.name];if(i.sheenColorFactor!==void 0){let o=i.sheenColorFactor;t.sheenColor.setRGB(o[0],o[1],o[2],V)}return i.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=i.sheenRoughnessFactor),i.sheenColorTexture!==void 0&&n.push(r.assignTexture(t,"sheenColorMap",i.sheenColorTexture,be)),i.sheenRoughnessTexture!==void 0&&n.push(r.assignTexture(t,"sheenRoughnessMap",i.sheenRoughnessTexture)),Promise.all(n)}},Ct=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];return i.transmissionFactor!==void 0&&(t.transmission=i.transmissionFactor),i.transmissionTexture!==void 0&&n.push(r.assignTexture(t,"transmissionMap",i.transmissionTexture)),Promise.all(n)}},Pt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_VOLUME}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];t.thickness=i.thicknessFactor!==void 0?i.thicknessFactor:0,i.thicknessTexture!==void 0&&n.push(r.assignTexture(t,"thicknessMap",i.thicknessTexture)),t.attenuationDistance=i.attenuationDistance||1/0;let o=i.attenuationColor||[1,1,1];return t.attenuationColor=new ne().setRGB(o[0],o[1],o[2],V),Promise.all(n)}},Nt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_IOR}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let s=this.parser.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=s.extensions[this.name];return t.ior=n.ior!==void 0?n.ior:1.5,Promise.resolve()}},Dt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_SPECULAR}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];t.specularIntensity=i.specularFactor!==void 0?i.specularFactor:1,i.specularTexture!==void 0&&n.push(r.assignTexture(t,"specularIntensityMap",i.specularTexture));let o=i.specularColorFactor||[1,1,1];return t.specularColor=new ne().setRGB(o[0],o[1],o[2],V),i.specularColorTexture!==void 0&&n.push(r.assignTexture(t,"specularColorMap",i.specularColorTexture,be)),Promise.all(n)}},It=class{constructor(e){this.parser=e,this.name=b.EXT_MATERIALS_BUMP}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];return t.bumpScale=i.bumpFactor!==void 0?i.bumpFactor:1,i.bumpTexture!==void 0&&n.push(r.assignTexture(t,"bumpMap",i.bumpTexture)),Promise.all(n)}},Lt=class{constructor(e){this.parser=e,this.name=b.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){let r=this.parser.json.materials[e];return!r.extensions||!r.extensions[this.name]?null:j}extendMaterialParams(e,t){let r=this.parser,s=r.json.materials[e];if(!s.extensions||!s.extensions[this.name])return Promise.resolve();let n=[],i=s.extensions[this.name];return i.anisotropyStrength!==void 0&&(t.anisotropy=i.anisotropyStrength),i.anisotropyRotation!==void 0&&(t.anisotropyRotation=i.anisotropyRotation),i.anisotropyTexture!==void 0&&n.push(r.assignTexture(t,"anisotropyMap",i.anisotropyTexture)),Promise.all(n)}},Ut=class{constructor(e){this.parser=e,this.name=b.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,r=t.json,s=r.textures[e];if(!s.extensions||!s.extensions[this.name])return null;let n=s.extensions[this.name],i=t.options.ktx2Loader;if(!i){if(r.extensionsRequired&&r.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return t.loadTextureImage(e,n.source,i)}},Ot=class{constructor(e){this.parser=e,this.name=b.EXT_TEXTURE_WEBP,this.isSupported=null}loadTexture(e){let t=this.name,r=this.parser,s=r.json,n=s.textures[e];if(!n.extensions||!n.extensions[t])return null;let i=n.extensions[t],o=s.images[i.source],a=r.textureLoader;if(o.uri){let l=r.options.manager.getHandler(o.uri);l!==null&&(a=l)}return this.detectSupport().then(function(l){if(l)return r.loadTextureImage(e,i.source,a);if(s.extensionsRequired&&s.extensionsRequired.indexOf(t)>=0)throw new Error("THREE.GLTFLoader: WebP required by asset but unsupported.");return r.loadTexture(e)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(e){let t=new Image;t.src="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",t.onload=t.onerror=function(){e(t.height===1)}})),this.isSupported}},Bt=class{constructor(e){this.parser=e,this.name=b.EXT_TEXTURE_AVIF,this.isSupported=null}loadTexture(e){let t=this.name,r=this.parser,s=r.json,n=s.textures[e];if(!n.extensions||!n.extensions[t])return null;let i=n.extensions[t],o=s.images[i.source],a=r.textureLoader;if(o.uri){let l=r.options.manager.getHandler(o.uri);l!==null&&(a=l)}return this.detectSupport().then(function(l){if(l)return r.loadTextureImage(e,i.source,a);if(s.extensionsRequired&&s.extensionsRequired.indexOf(t)>=0)throw new Error("THREE.GLTFLoader: AVIF required by asset but unsupported.");return r.loadTexture(e)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(e){let t=new Image;t.src="data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAABcAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAACAAIABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAB9tZGF0EgAKCBgABogQEDQgMgkQAAAAB8dSLfI=",t.onload=t.onerror=function(){e(t.height===1)}})),this.isSupported}},Ft=class{constructor(e){this.name=b.EXT_MESHOPT_COMPRESSION,this.parser=e}loadBufferView(e){let t=this.parser.json,r=t.bufferViews[e];if(r.extensions&&r.extensions[this.name]){let s=r.extensions[this.name],n=this.parser.getDependency("buffer",s.buffer),i=this.parser.options.meshoptDecoder;if(!i||!i.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return n.then(function(o){let a=s.byteOffset||0,l=s.byteLength||0,u=s.count,c=s.byteStride,f=new Uint8Array(o,a,l);return i.decodeGltfBufferAsync?i.decodeGltfBufferAsync(u,c,f,s.mode,s.filter).then(function(d){return d.buffer}):i.ready.then(function(){let d=new ArrayBuffer(u*c);return i.decodeGltfBuffer(new Uint8Array(d),u,c,f,s.mode,s.filter),d})})}else return null}},Ht=class{constructor(e){this.name=b.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,r=t.nodes[e];if(!r.extensions||!r.extensions[this.name]||r.mesh===void 0)return null;let s=t.meshes[r.mesh];for(let l of s.primitives)if(l.mode!==k.TRIANGLES&&l.mode!==k.TRIANGLE_STRIP&&l.mode!==k.TRIANGLE_FAN&&l.mode!==void 0)return null;let i=r.extensions[this.name].attributes,o=[],a={};for(let l in i)o.push(this.parser.getDependency("accessor",i[l]).then(u=>(a[l]=u,a[l])));return o.length<1?null:(o.push(this.parser.createNodeMesh(e)),Promise.all(o).then(l=>{let u=l.pop(),c=u.isGroup?u.children:[u],f=l[0].count,d=[];for(let m of c){let M=new He,v=new ie,x=new bs,S=new ie(1,1,1),_=new Ln(m.geometry,m.material,f);for(let T=0;T<f;T++)a.TRANSLATION&&v.fromBufferAttribute(a.TRANSLATION,T),a.ROTATION&&x.fromBufferAttribute(a.ROTATION,T),a.SCALE&&S.fromBufferAttribute(a.SCALE,T),_.setMatrixAt(T,M.compose(v,x,S));for(let T in a)if(T==="_COLOR_0"){let N=a[T];_.instanceColor=new ui(N.array,N.itemSize,N.normalized)}else T!=="TRANSLATION"&&T!=="ROTATION"&&T!=="SCALE"&&m.geometry.setAttribute(T,a[T]);_s.prototype.copy.call(_,m),this.parser.assignFinalMaterial(_),d.push(_)}return u.isGroup?(u.clear(),u.add(...d),u):d[0]}))}},Cs="glTF",we=12,vs={JSON:1313821514,BIN:5130562},kt=class{constructor(e){this.name=b.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,we),r=new TextDecoder;if(this.header={magic:r.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==Cs)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let s=this.header.length-we,n=new DataView(e,we),i=0;for(;i<s;){let o=n.getUint32(i,!0);i+=4;let a=n.getUint32(i,!0);if(i+=4,a===vs.JSON){let l=new Uint8Array(e,we+i,o);this.content=r.decode(l)}else if(a===vs.BIN){let l=we+i;this.body=e.slice(l,l+o)}i+=o}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},zt=class{constructor(e,t){if(!t)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=b.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let r=this.json,s=this.dracoLoader,n=e.extensions[this.name].bufferView,i=e.extensions[this.name].attributes,o={},a={},l={};for(let u in i){let c=Kt[u]||u.toLowerCase();o[c]=i[u]}for(let u in e.attributes){let c=Kt[u]||u.toLowerCase();if(i[u]!==void 0){let f=r.accessors[e.attributes[u]],d=re[f.componentType];l[c]=d.name,a[c]=f.normalized===!0}}return t.getDependency("bufferView",n).then(function(u){return new Promise(function(c,f){s.decodeDracoFile(u,function(d){for(let m in d.attributes){let M=d.attributes[m],v=a[m];v!==void 0&&(M.normalized=v)}c(d)},o,l,V,f)})})}},Gt=class{constructor(){this.name=b.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){return(t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0||(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),e.needsUpdate=!0),e}},Vt=class{constructor(){this.name=b.KHR_MESH_QUANTIZATION}},ke=class extends Bn{constructor(e,t,r,s){super(e,t,r,s)}copySampleValue_(e){let t=this.resultBuffer,r=this.sampleValues,s=this.valueSize,n=e*s*3+s;for(let i=0;i!==s;i++)t[i]=r[n+i];return t}interpolate_(e,t,r,s){let n=this.resultBuffer,i=this.sampleValues,o=this.valueSize,a=o*2,l=o*3,u=s-t,c=(r-t)/u,f=c*c,d=f*c,m=e*l,M=m-l,v=-2*d+3*f,x=d-f,S=1-v,_=x-f+c;for(let T=0;T!==o;T++){let N=i[M+T+o],D=i[M+T+a]*u,y=i[m+T+o],p=i[m+T]*u;n[T]=S*N+_*D+v*y+x*p}return n}},fi=new bs,jt=class extends ke{interpolate_(e,t,r,s){let n=super.interpolate_(e,t,r,s);return fi.fromArray(n).normalize().toArray(n),n}},k={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},re={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},Ts={9728:Yn,9729:Es,9984:qn,9985:Vn,9986:Qn,9987:ws},As={33071:Cn,33648:Wn,10497:St},Tt={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},Kt={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},J={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},di={CUBICSPLINE:void 0,LINEAR:Ms,STEP:Fn},At={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function pi(h){return h.DefaultMaterial===void 0&&(h.DefaultMaterial=new Rs({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:Dn})),h.DefaultMaterial}function se(h,e,t){for(let r in t.extensions)h[r]===void 0&&(e.userData.gltfExtensions=e.userData.gltfExtensions||{},e.userData.gltfExtensions[r]=t.extensions[r])}function ee(h,e){e.extras!==void 0&&(typeof e.extras=="object"?Object.assign(h.userData,e.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+e.extras))}function mi(h,e,t){let r=!1,s=!1,n=!1;for(let l=0,u=e.length;l<u;l++){let c=e[l];if(c.POSITION!==void 0&&(r=!0),c.NORMAL!==void 0&&(s=!0),c.COLOR_0!==void 0&&(n=!0),r&&s&&n)break}if(!r&&!s&&!n)return Promise.resolve(h);let i=[],o=[],a=[];for(let l=0,u=e.length;l<u;l++){let c=e[l];if(r){let f=c.POSITION!==void 0?t.getDependency("accessor",c.POSITION):h.attributes.position;i.push(f)}if(s){let f=c.NORMAL!==void 0?t.getDependency("accessor",c.NORMAL):h.attributes.normal;o.push(f)}if(n){let f=c.COLOR_0!==void 0?t.getDependency("accessor",c.COLOR_0):h.attributes.color;a.push(f)}}return Promise.all([Promise.all(i),Promise.all(o),Promise.all(a)]).then(function(l){let u=l[0],c=l[1],f=l[2];return r&&(h.morphAttributes.position=u),s&&(h.morphAttributes.normal=c),n&&(h.morphAttributes.color=f),h.morphTargetsRelative=!0,h})}function gi(h,e){if(h.updateMorphTargets(),e.weights!==void 0)for(let t=0,r=e.weights.length;t<r;t++)h.morphTargetInfluences[t]=e.weights[t];if(e.extras&&Array.isArray(e.extras.targetNames)){let t=e.extras.targetNames;if(h.morphTargetInfluences.length===t.length){h.morphTargetDictionary={};for(let r=0,s=t.length;r<s;r++)h.morphTargetDictionary[t[r]]=r}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function vi(h){let e,t=h.extensions&&h.extensions[b.KHR_DRACO_MESH_COMPRESSION];if(t?e="draco:"+t.bufferView+":"+t.indices+":"+xt(t.attributes):e=h.indices+":"+xt(h.attributes)+":"+h.mode,h.targets!==void 0)for(let r=0,s=h.targets.length;r<s;r++)e+=":"+xt(h.targets[r]);return e}function xt(h){let e="",t=Object.keys(h).sort();for(let r=0,s=t.length;r<s;r++)e+=t[r]+":"+h[t[r]]+";";return e}function Xt(h){switch(h){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function Ti(h){return h.search(/\.jpe?g($|\?)/i)>0||h.search(/^data\:image\/jpeg/)===0?"image/jpeg":h.search(/\.webp($|\?)/i)>0||h.search(/^data\:image\/webp/)===0?"image/webp":"image/png"}var Ai=new He,Wt=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new hi,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let r=!1,s=!1,n=-1;typeof navigator<"u"&&(r=/^((?!chrome|android).)*safari/i.test(navigator.userAgent)===!0,s=navigator.userAgent.indexOf("Firefox")>-1,n=s?navigator.userAgent.match(/Firefox\/([0-9]+)\./)[1]:-1),typeof createImageBitmap>"u"||r||s&&n<98?this.textureLoader=new ai(this.options.manager):this.textureLoader=new In(this.options.manager),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new Ss(this.options.manager),this.fileLoader.setResponseType("arraybuffer"),this.options.crossOrigin==="use-credentials"&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let r=this,s=this.json,n=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(i){return i._markDefs&&i._markDefs()}),Promise.all(this._invokeAll(function(i){return i.beforeRoot&&i.beforeRoot()})).then(function(){return Promise.all([r.getDependencies("scene"),r.getDependencies("animation"),r.getDependencies("camera")])}).then(function(i){let o={scene:i[0][s.scene||0],scenes:i[0],animations:i[1],cameras:i[2],asset:s.asset,parser:r,userData:{}};return se(n,o,s),ee(o,s),Promise.all(r._invokeAll(function(a){return a.afterRoot&&a.afterRoot(o)})).then(function(){e(o)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],r=this.json.meshes||[];for(let s=0,n=t.length;s<n;s++){let i=t[s].joints;for(let o=0,a=i.length;o<a;o++)e[i[o]].isBone=!0}for(let s=0,n=e.length;s<n;s++){let i=e[s];i.mesh!==void 0&&(this._addNodeRef(this.meshCache,i.mesh),i.skin!==void 0&&(r[i.mesh].isSkinnedMesh=!0)),i.camera!==void 0&&this._addNodeRef(this.cameraCache,i.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,r){if(e.refs[t]<=1)return r;let s=r.clone(),n=(i,o)=>{let a=this.associations.get(i);a!=null&&this.associations.set(o,a);for(let[l,u]of i.children.entries())n(u,o.children[l])};return n(r,s),s.name+="_instance_"+e.uses[t]++,s}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let r=0;r<t.length;r++){let s=e(t[r]);if(s)return s}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let r=[];for(let s=0;s<t.length;s++){let n=e(t[s]);n&&r.push(n)}return r}getDependency(e,t){let r=e+":"+t,s=this.cache.get(r);if(!s){switch(e){case"scene":s=this.loadScene(t);break;case"node":s=this._invokeOne(function(n){return n.loadNode&&n.loadNode(t)});break;case"mesh":s=this._invokeOne(function(n){return n.loadMesh&&n.loadMesh(t)});break;case"accessor":s=this.loadAccessor(t);break;case"bufferView":s=this._invokeOne(function(n){return n.loadBufferView&&n.loadBufferView(t)});break;case"buffer":s=this.loadBuffer(t);break;case"material":s=this._invokeOne(function(n){return n.loadMaterial&&n.loadMaterial(t)});break;case"texture":s=this._invokeOne(function(n){return n.loadTexture&&n.loadTexture(t)});break;case"skin":s=this.loadSkin(t);break;case"animation":s=this._invokeOne(function(n){return n.loadAnimation&&n.loadAnimation(t)});break;case"camera":s=this.loadCamera(t);break;default:if(s=this._invokeOne(function(n){return n!=this&&n.getDependency&&n.getDependency(e,t)}),!s)throw new Error("Unknown type: "+e);break}this.cache.add(r,s)}return s}getDependencies(e){let t=this.cache.get(e);if(!t){let r=this,s=this.json[e+(e==="mesh"?"es":"s")]||[];t=Promise.all(s.map(function(n,i){return r.getDependency(e,i)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],r=this.fileLoader;if(t.type&&t.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+t.type+" buffer type is not supported.");if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[b.KHR_BINARY_GLTF].body);let s=this.options;return new Promise(function(n,i){r.load(_e.resolveURL(t.uri,s.path),n,void 0,function(){i(new Error('THREE.GLTFLoader: Failed to load buffer "'+t.uri+'".'))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency("buffer",t.buffer).then(function(r){let s=t.byteLength||0,n=t.byteOffset||0;return r.slice(n,n+s)})}loadAccessor(e){let t=this,r=this.json,s=this.json.accessors[e];if(s.bufferView===void 0&&s.sparse===void 0){let i=Tt[s.type],o=re[s.componentType],a=s.normalized===!0,l=new o(s.count*i);return Promise.resolve(new mt(l,i,a))}let n=[];return s.bufferView!==void 0?n.push(this.getDependency("bufferView",s.bufferView)):n.push(null),s.sparse!==void 0&&(n.push(this.getDependency("bufferView",s.sparse.indices.bufferView)),n.push(this.getDependency("bufferView",s.sparse.values.bufferView))),Promise.all(n).then(function(i){let o=i[0],a=Tt[s.type],l=re[s.componentType],u=l.BYTES_PER_ELEMENT,c=u*a,f=s.byteOffset||0,d=s.bufferView!==void 0?r.bufferViews[s.bufferView].byteStride:void 0,m=s.normalized===!0,M,v;if(d&&d!==c){let x=Math.floor(f/d),S="InterleavedBuffer:"+s.bufferView+":"+s.componentType+":"+x+":"+s.count,_=t.cache.get(S);_||(M=new l(o,x*d,s.count*d/u),_=new Un(M,d/u),t.cache.add(S,_)),v=new On(_,a,f%d/u,m)}else o===null?M=new l(s.count*a):M=new l(o,f,s.count*a),v=new mt(M,a,m);if(s.sparse!==void 0){let x=Tt.SCALAR,S=re[s.sparse.indices.componentType],_=s.sparse.indices.byteOffset||0,T=s.sparse.values.byteOffset||0,N=new S(i[1],_,s.sparse.count*x),D=new l(i[2],T,s.sparse.count*a);o!==null&&(v=new mt(v.array.slice(),v.itemSize,v.normalized));for(let y=0,p=N.length;y<p;y++){let g=N[y];if(v.setX(g,D[y*a]),a>=2&&v.setY(g,D[y*a+1]),a>=3&&v.setZ(g,D[y*a+2]),a>=4&&v.setW(g,D[y*a+3]),a>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}}return v})}loadTexture(e){let t=this.json,r=this.options,n=t.textures[e].source,i=t.images[n],o=this.textureLoader;if(i.uri){let a=r.manager.getHandler(i.uri);a!==null&&(o=a)}return this.loadTextureImage(e,n,o)}loadTextureImage(e,t,r){let s=this,n=this.json,i=n.textures[e],o=n.images[t],a=(o.uri||o.bufferView)+":"+i.sampler;if(this.textureCache[a])return this.textureCache[a];let l=this.loadImageSource(t,r).then(function(u){u.flipY=!1,u.name=i.name||o.name||"",u.name===""&&typeof o.uri=="string"&&o.uri.startsWith("data:image/")===!1&&(u.name=o.uri);let f=(n.samplers||{})[i.sampler]||{};return u.magFilter=Ts[f.magFilter]||Es,u.minFilter=Ts[f.minFilter]||ws,u.wrapS=As[f.wrapS]||St,u.wrapT=As[f.wrapT]||St,s.associations.set(u,{textures:e}),u}).catch(function(){return null});return this.textureCache[a]=l,l}loadImageSource(e,t){let r=this,s=this.json,n=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(c=>c.clone());let i=s.images[e],o=self.URL||self.webkitURL,a=i.uri||"",l=!1;if(i.bufferView!==void 0)a=r.getDependency("bufferView",i.bufferView).then(function(c){l=!0;let f=new Blob([c],{type:i.mimeType});return a=o.createObjectURL(f),a});else if(i.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+e+" is missing URI and bufferView");let u=Promise.resolve(a).then(function(c){return new Promise(function(f,d){let m=f;t.isImageBitmapLoader===!0&&(m=function(M){let v=new ms(M);v.needsUpdate=!0,f(v)}),t.load(_e.resolveURL(c,n.path),m,void 0,d)})}).then(function(c){return l===!0&&o.revokeObjectURL(a),c.userData.mimeType=i.mimeType||Ti(i.uri),c}).catch(function(c){throw console.error("THREE.GLTFLoader: Couldn't load texture",a),c});return this.sourceCache[e]=u,u}assignTexture(e,t,r,s){let n=this;return this.getDependency("texture",r.index).then(function(i){if(!i)return null;if(r.texCoord!==void 0&&r.texCoord>0&&(i=i.clone(),i.channel=r.texCoord),n.extensions[b.KHR_TEXTURE_TRANSFORM]){let o=r.extensions!==void 0?r.extensions[b.KHR_TEXTURE_TRANSFORM]:void 0;if(o){let a=n.associations.get(i);i=n.extensions[b.KHR_TEXTURE_TRANSFORM].extendTexture(i,o),n.associations.set(i,a)}}return s!==void 0&&(i.colorSpace=s),e[t]=i,i})}assignFinalMaterial(e){let t=e.geometry,r=e.material,s=t.attributes.tangent===void 0,n=t.attributes.color!==void 0,i=t.attributes.normal===void 0;if(e.isPoints){let o="PointsMaterial:"+r.uuid,a=this.cache.get(o);a||(a=new ti,vt.prototype.copy.call(a,r),a.color.copy(r.color),a.map=r.map,a.sizeAttenuation=!1,this.cache.add(o,a)),r=a}else if(e.isLine){let o="LineBasicMaterial:"+r.uuid,a=this.cache.get(o);a||(a=new kn,vt.prototype.copy.call(a,r),a.color.copy(r.color),a.map=r.map,this.cache.add(o,a)),r=a}if(s||n||i){let o="ClonedMaterial:"+r.uuid+":";s&&(o+="derivative-tangents:"),n&&(o+="vertex-colors:"),i&&(o+="flat-shading:");let a=this.cache.get(o);a||(a=r.clone(),n&&(a.vertexColors=!0),i&&(a.flatShading=!0),s&&(a.normalScale&&(a.normalScale.y*=-1),a.clearcoatNormalScale&&(a.clearcoatNormalScale.y*=-1)),this.cache.add(o,a),this.associations.set(a,this.associations.get(r))),r=a}e.material=r}getMaterialType(){return Rs}loadMaterial(e){let t=this,r=this.json,s=this.extensions,n=r.materials[e],i,o={},a=n.extensions||{},l=[];if(a[b.KHR_MATERIALS_UNLIT]){let c=s[b.KHR_MATERIALS_UNLIT];i=c.getMaterialType(),l.push(c.extendParams(o,n,t))}else{let c=n.pbrMetallicRoughness||{};if(o.color=new ne(1,1,1),o.opacity=1,Array.isArray(c.baseColorFactor)){let f=c.baseColorFactor;o.color.setRGB(f[0],f[1],f[2],V),o.opacity=f[3]}c.baseColorTexture!==void 0&&l.push(t.assignTexture(o,"map",c.baseColorTexture,be)),o.metalness=c.metallicFactor!==void 0?c.metallicFactor:1,o.roughness=c.roughnessFactor!==void 0?c.roughnessFactor:1,c.metallicRoughnessTexture!==void 0&&(l.push(t.assignTexture(o,"metalnessMap",c.metallicRoughnessTexture)),l.push(t.assignTexture(o,"roughnessMap",c.metallicRoughnessTexture))),i=this._invokeOne(function(f){return f.getMaterialType&&f.getMaterialType(e)}),l.push(Promise.all(this._invokeAll(function(f){return f.extendMaterialParams&&f.extendMaterialParams(e,o)})))}n.doubleSided===!0&&(o.side=Nn);let u=n.alphaMode||At.OPAQUE;if(u===At.BLEND?(o.transparent=!0,o.depthWrite=!1):(o.transparent=!1,u===At.MASK&&(o.alphaTest=n.alphaCutoff!==void 0?n.alphaCutoff:.5)),n.normalTexture!==void 0&&i!==Re&&(l.push(t.assignTexture(o,"normalMap",n.normalTexture)),o.normalScale=new ys(1,1),n.normalTexture.scale!==void 0)){let c=n.normalTexture.scale;o.normalScale.set(c,c)}if(n.occlusionTexture!==void 0&&i!==Re&&(l.push(t.assignTexture(o,"aoMap",n.occlusionTexture)),n.occlusionTexture.strength!==void 0&&(o.aoMapIntensity=n.occlusionTexture.strength)),n.emissiveFactor!==void 0&&i!==Re){let c=n.emissiveFactor;o.emissive=new ne().setRGB(c[0],c[1],c[2],V)}return n.emissiveTexture!==void 0&&i!==Re&&l.push(t.assignTexture(o,"emissiveMap",n.emissiveTexture,be)),Promise.all(l).then(function(){let c=new i(o);return n.name&&(c.name=n.name),ee(c,n),t.associations.set(c,{materials:e}),n.extensions&&se(s,c,n),c})}createUniqueName(e){let t=si.sanitizeNodeName(e||"");return t in this.nodeNamesUsed?t+"_"+ ++this.nodeNamesUsed[t]:(this.nodeNamesUsed[t]=0,t)}loadGeometries(e){let t=this,r=this.extensions,s=this.primitiveCache;function n(o){return r[b.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(o,t).then(function(a){return xs(a,o,t)})}let i=[];for(let o=0,a=e.length;o<a;o++){let l=e[o],u=vi(l),c=s[u];if(c)i.push(c.promise);else{let f;l.extensions&&l.extensions[b.KHR_DRACO_MESH_COMPRESSION]?f=n(l):f=xs(new yn,l,t),s[u]={primitive:l,promise:f},i.push(f)}}return Promise.all(i)}loadMesh(e){let t=this,r=this.json,s=this.extensions,n=r.meshes[e],i=n.primitives,o=[];for(let a=0,l=i.length;a<l;a++){let u=i[a].material===void 0?pi(this.cache):this.getDependency("material",i[a].material);o.push(u)}return o.push(t.loadGeometries(i)),Promise.all(o).then(function(a){let l=a.slice(0,a.length-1),u=a[a.length-1],c=[];for(let d=0,m=u.length;d<m;d++){let M=u[d],v=i[d],x,S=l[d];if(v.mode===k.TRIANGLES||v.mode===k.TRIANGLE_STRIP||v.mode===k.TRIANGLE_FAN||v.mode===void 0)x=n.isSkinnedMesh===!0?new ii(M,S):new Xn(M,S),x.isSkinnedMesh===!0&&x.normalizeSkinWeights(),v.mode===k.TRIANGLE_STRIP?x.geometry=pt(x.geometry,ci):v.mode===k.TRIANGLE_FAN&&(x.geometry=pt(x.geometry,li));else if(v.mode===k.LINES)x=new Gn(M,S);else if(v.mode===k.LINE_STRIP)x=new Hn(M,S);else if(v.mode===k.LINE_LOOP)x=new zn(M,S);else if(v.mode===k.POINTS)x=new ei(M,S);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+v.mode);Object.keys(x.geometry.morphAttributes).length>0&&gi(x,n),x.name=t.createUniqueName(n.name||"mesh_"+e),ee(x,n),v.extensions&&se(s,x,v),t.assignFinalMaterial(x),c.push(x)}for(let d=0,m=c.length;d<m;d++)t.associations.set(c[d],{meshes:e,primitives:d});if(c.length===1)return n.extensions&&se(s,c[0],n),c[0];let f=new gt;n.extensions&&se(s,f,n),t.associations.set(f,{meshes:e});for(let d=0,m=c.length;d<m;d++)f.add(c[d]);return f})}loadCamera(e){let t,r=this.json.cameras[e],s=r[r.type];if(!s){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return r.type==="perspective"?t=new $n(Kn.radToDeg(s.yfov),s.aspectRatio||1,s.znear||1,s.zfar||2e6):r.type==="orthographic"&&(t=new Zn(-s.xmag,s.xmag,s.ymag,-s.ymag,s.znear,s.zfar)),r.name&&(t.name=this.createUniqueName(r.name)),ee(t,r),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],r=[];for(let s=0,n=t.joints.length;s<n;s++)r.push(this._loadNodeShallow(t.joints[s]));return t.inverseBindMatrices!==void 0?r.push(this.getDependency("accessor",t.inverseBindMatrices)):r.push(null),Promise.all(r).then(function(s){let n=s.pop(),i=s,o=[],a=[];for(let l=0,u=i.length;l<u;l++){let c=i[l];if(c){o.push(c);let f=new He;n!==null&&f.fromArray(n.array,l*16),a.push(f)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',t.joints[l])}return new ni(o,a)})}loadAnimation(e){let t=this.json,r=this,s=t.animations[e],n=s.name?s.name:"animation_"+e,i=[],o=[],a=[],l=[],u=[];for(let c=0,f=s.channels.length;c<f;c++){let d=s.channels[c],m=s.samplers[d.sampler],M=d.target,v=M.node,x=s.parameters!==void 0?s.parameters[m.input]:m.input,S=s.parameters!==void 0?s.parameters[m.output]:m.output;M.node!==void 0&&(i.push(this.getDependency("node",v)),o.push(this.getDependency("accessor",x)),a.push(this.getDependency("accessor",S)),l.push(m),u.push(M))}return Promise.all([Promise.all(i),Promise.all(o),Promise.all(a),Promise.all(l),Promise.all(u)]).then(function(c){let f=c[0],d=c[1],m=c[2],M=c[3],v=c[4],x=[];for(let S=0,_=f.length;S<_;S++){let T=f[S],N=d[S],D=m[S],y=M[S],p=v[S];if(T===void 0)continue;T.updateMatrix&&T.updateMatrix();let g=r._createAnimationTracks(T,N,D,y,p);if(g)for(let A=0;A<g.length;A++)x.push(g[A])}return new Rn(n,void 0,x)})}createNodeMesh(e){let t=this.json,r=this,s=t.nodes[e];return s.mesh===void 0?null:r.getDependency("mesh",s.mesh).then(function(n){let i=r._getNodeRef(r.meshCache,s.mesh,n);return s.weights!==void 0&&i.traverse(function(o){if(o.isMesh)for(let a=0,l=s.weights.length;a<l;a++)o.morphTargetInfluences[a]=s.weights[a]}),i})}loadNode(e){let t=this.json,r=this,s=t.nodes[e],n=r._loadNodeShallow(e),i=[],o=s.children||[];for(let l=0,u=o.length;l<u;l++)i.push(r.getDependency("node",o[l]));let a=s.skin===void 0?Promise.resolve(null):r.getDependency("skin",s.skin);return Promise.all([n,Promise.all(i),a]).then(function(l){let u=l[0],c=l[1],f=l[2];f!==null&&u.traverse(function(d){d.isSkinnedMesh&&d.bind(f,Ai)});for(let d=0,m=c.length;d<m;d++)u.add(c[d]);return u})}_loadNodeShallow(e){let t=this.json,r=this.extensions,s=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let n=t.nodes[e],i=n.name?s.createUniqueName(n.name):"",o=[],a=s._invokeOne(function(l){return l.createNodeMesh&&l.createNodeMesh(e)});return a&&o.push(a),n.camera!==void 0&&o.push(s.getDependency("camera",n.camera).then(function(l){return s._getNodeRef(s.cameraCache,n.camera,l)})),s._invokeAll(function(l){return l.createNodeAttachment&&l.createNodeAttachment(e)}).forEach(function(l){o.push(l)}),this.nodeCache[e]=Promise.all(o).then(function(l){let u;if(n.isBone===!0?u=new _n:l.length>1?u=new gt:l.length===1?u=l[0]:u=new _s,u!==l[0])for(let c=0,f=l.length;c<f;c++)u.add(l[c]);if(n.name&&(u.userData.name=n.name,u.name=i),ee(u,n),n.extensions&&se(r,u,n),n.matrix!==void 0){let c=new He;c.fromArray(n.matrix),u.applyMatrix4(c)}else n.translation!==void 0&&u.position.fromArray(n.translation),n.rotation!==void 0&&u.quaternion.fromArray(n.rotation),n.scale!==void 0&&u.scale.fromArray(n.scale);return s.associations.has(u)||s.associations.set(u,{}),s.associations.get(u).nodes=e,u}),this.nodeCache[e]}loadScene(e){let t=this.extensions,r=this.json.scenes[e],s=this,n=new gt;r.name&&(n.name=s.createUniqueName(r.name)),ee(n,r),r.extensions&&se(t,n,r);let i=r.nodes||[],o=[];for(let a=0,l=i.length;a<l;a++)o.push(s.getDependency("node",i[a]));return Promise.all(o).then(function(a){for(let u=0,c=a.length;u<c;u++)n.add(a[u]);let l=u=>{let c=new Map;for(let[f,d]of s.associations)(f instanceof vt||f instanceof ms)&&c.set(f,d);return u.traverse(f=>{let d=s.associations.get(f);d!=null&&c.set(f,d)}),c};return s.associations=l(n),n})}_createAnimationTracks(e,t,r,s,n){let i=[],o=e.name?e.name:e.uuid,a=[];J[n.path]===J.weights?e.traverse(function(f){f.morphTargetInfluences&&a.push(f.name?f.name:f.uuid)}):a.push(o);let l;switch(J[n.path]){case J.weights:l=ds;break;case J.rotation:l=ps;break;case J.position:case J.scale:l=gs;break;default:switch(r.itemSize){case 1:l=ds;break;case 2:case 3:default:l=gs;break}break}let u=s.interpolation!==void 0?di[s.interpolation]:Ms,c=this._getArrayFromAccessor(r);for(let f=0,d=a.length;f<d;f++){let m=new l(a[f]+"."+J[n.path],t.array,c,u);s.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(m),i.push(m)}return i}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let r=Xt(t.constructor),s=new Float32Array(t.length);for(let n=0,i=t.length;n<i;n++)s[n]=t[n]*r;t=s}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(r){let s=this instanceof ps?jt:ke;return new s(this.times,this.values,this.getValueSize()/3,r)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function xi(h,e,t){let r=e.attributes,s=new bn;if(r.POSITION!==void 0){let o=t.json.accessors[r.POSITION],a=o.min,l=o.max;if(a!==void 0&&l!==void 0){if(s.set(new ie(a[0],a[1],a[2]),new ie(l[0],l[1],l[2])),o.normalized){let u=Xt(re[o.componentType]);s.min.multiplyScalar(u),s.max.multiplyScalar(u)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let n=e.targets;if(n!==void 0){let o=new ie,a=new ie;for(let l=0,u=n.length;l<u;l++){let c=n[l];if(c.POSITION!==void 0){let f=t.json.accessors[c.POSITION],d=f.min,m=f.max;if(d!==void 0&&m!==void 0){if(a.setX(Math.max(Math.abs(d[0]),Math.abs(m[0]))),a.setY(Math.max(Math.abs(d[1]),Math.abs(m[1]))),a.setZ(Math.max(Math.abs(d[2]),Math.abs(m[2]))),f.normalized){let M=Xt(re[f.componentType]);a.multiplyScalar(M)}o.max(a)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}s.expandByVector(o)}h.boundingBox=s;let i=new ri;s.getCenter(i.center),i.radius=s.min.distanceTo(s.max)/2,h.boundingSphere=i}function xs(h,e,t){let r=e.attributes,s=[];function n(i,o){return t.getDependency("accessor",i).then(function(a){h.setAttribute(o,a)})}for(let i in r){let o=Kt[i]||i.toLowerCase();o in h.attributes||s.push(n(r[i],o))}if(e.indices!==void 0&&!h.index){let i=t.getDependency("accessor",e.indices).then(function(o){h.setIndex(o)});s.push(i)}return fs.workingColorSpace!==V&&"COLOR_0"in r&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${fs.workingColorSpace}" not supported.`),ee(h,e),xi(h,e,t),Promise.all(s).then(function(){return e.targets!==void 0?mi(h,e.targets,t):h})}export{it as EffectComposer,Mt as GLTFLoader,Ue as GTAOPass,ht as OutputPass,dt as RGBELoader,rt as RenderPass,me as ShaderPass,Ee as UnrealBloomPass};
