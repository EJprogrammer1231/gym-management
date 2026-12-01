import{l as e,p as t,s as n}from"./index-B0idsD1p.js";import{C as r,E as i,S as a,T as o,_ as s,a as c,b as l,c as u,d,f,g as p,h as m,i as h,l as ee,m as g,n as _,o as v,p as y,r as te,s as b,t as ne,u as x,v as re,w as S,x as ie,y as ae}from"./OrbitControls-JQDUD9Uo.js";var C=parseInt(`187`.replace(/\D+/g,``)),w=C>=125?`uv1`:`uv2`,T=new b,E=new S,D=class extends d{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new x([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new x([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new f(t,6,1);return this.setAttribute(`instanceStart`,new y(n,3,0)),this.setAttribute(`instanceEnd`,new y(n,3,3)),this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e,t=3){let n;e instanceof Float32Array?n=e:Array.isArray(e)&&(n=new Float32Array(e));let r=new f(n,t*2,1);return this.setAttribute(`instanceColorStart`,new y(r,t,0)),this.setAttribute(`instanceColorEnd`,new y(r,t,t)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new i(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new b);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),T.setFromBufferAttribute(t),this.boundingBox.union(T))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new l),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let r=0;for(let i=0,a=e.count;i<a;i++)E.fromBufferAttribute(e,i),r=Math.max(r,n.distanceToSquared(E)),E.fromBufferAttribute(t,i),r=Math.max(r,n.distanceToSquared(E));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}applyMatrix(e){return console.warn(`THREE.LineSegmentsGeometry: applyMatrix() has been renamed to applyMatrix4().`),this.applyMatrix4(e)}},O=class extends D{constructor(){super(),this.isLineGeometry=!0,this.type=`LineGeometry`}setPositions(e){let t=e.length-3,n=new Float32Array(2*t);for(let r=0;r<t;r+=3)n[2*r]=e[r],n[2*r+1]=e[r+1],n[2*r+2]=e[r+2],n[2*r+3]=e[r+3],n[2*r+4]=e[r+4],n[2*r+5]=e[r+5];return super.setPositions(n),this}setColors(e,t=3){let n=e.length-t,r=new Float32Array(2*n);if(t===3)for(let i=0;i<n;i+=t)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5];else for(let i=0;i<n;i+=t)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5],r[2*i+6]=e[i+6],r[2*i+7]=e[i+7];return super.setColors(r,t),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}},k=class extends ae{constructor(e){super({type:`LineMaterial`,uniforms:a.clone(a.merge([v.common,v.fog,{worldUnits:{value:1},linewidth:{value:1},resolution:{value:new r(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}}])),vertexShader:`
				#include <common>
				#include <fog_pars_vertex>
				#include <logdepthbuf_pars_vertex>
				#include <clipping_planes_pars_vertex>

				uniform float linewidth;
				uniform vec2 resolution;

				attribute vec3 instanceStart;
				attribute vec3 instanceEnd;

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
						attribute vec4 instanceColorStart;
						attribute vec4 instanceColorEnd;
					#else
						varying vec3 vLineColor;
						attribute vec3 instanceColorStart;
						attribute vec3 instanceColorEnd;
					#endif
				#endif

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#ifdef USE_DASH

					uniform float dashScale;
					attribute float instanceDistanceStart;
					attribute float instanceDistanceEnd;
					varying float vLineDistance;

				#endif

				void trimSegment( const in vec4 start, inout vec4 end ) {

					// trim end segment so it terminates between the camera plane and the near plane

					// conservative estimate of the near plane
					float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
					float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column
					float nearEstimate = - 0.5 * b / a;

					float alpha = ( nearEstimate - start.z ) / ( end.z - start.z );

					end.xyz = mix( start.xyz, end.xyz, alpha );

				}

				void main() {

					#ifdef USE_COLOR

						vLineColor = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

					#endif

					#ifdef USE_DASH

						vLineDistance = ( position.y < 0.5 ) ? dashScale * instanceDistanceStart : dashScale * instanceDistanceEnd;
						vUv = uv;

					#endif

					float aspect = resolution.x / resolution.y;

					// camera space
					vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
					vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

					#ifdef WORLD_UNITS

						worldStart = start.xyz;
						worldEnd = end.xyz;

					#else

						vUv = uv;

					#endif

					// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
					// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
					// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
					// perhaps there is a more elegant solution -- WestLangley

					bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

					if ( perspective ) {

						if ( start.z < 0.0 && end.z >= 0.0 ) {

							trimSegment( start, end );

						} else if ( end.z < 0.0 && start.z >= 0.0 ) {

							trimSegment( end, start );

						}

					}

					// clip space
					vec4 clipStart = projectionMatrix * start;
					vec4 clipEnd = projectionMatrix * end;

					// ndc space
					vec3 ndcStart = clipStart.xyz / clipStart.w;
					vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

					// direction
					vec2 dir = ndcEnd.xy - ndcStart.xy;

					// account for clip-space aspect ratio
					dir.x *= aspect;
					dir = normalize( dir );

					#ifdef WORLD_UNITS

						// get the offset direction as perpendicular to the view vector
						vec3 worldDir = normalize( end.xyz - start.xyz );
						vec3 offset;
						if ( position.y < 0.5 ) {

							offset = normalize( cross( start.xyz, worldDir ) );

						} else {

							offset = normalize( cross( end.xyz, worldDir ) );

						}

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						float forwardOffset = dot( worldDir, vec3( 0.0, 0.0, 1.0 ) );

						// don't extend the line if we're rendering dashes because we
						// won't be rendering the endcaps
						#ifndef USE_DASH

							// extend the line bounds to encompass  endcaps
							start.xyz += - worldDir * linewidth * 0.5;
							end.xyz += worldDir * linewidth * 0.5;

							// shift the position of the quad so it hugs the forward edge of the line
							offset.xy -= dir * forwardOffset;
							offset.z += 0.5;

						#endif

						// endcaps
						if ( position.y > 1.0 || position.y < 0.0 ) {

							offset.xy += dir * 2.0 * forwardOffset;

						}

						// adjust for linewidth
						offset *= linewidth * 0.5;

						// set the world position
						worldPos = ( position.y < 0.5 ) ? start : end;
						worldPos.xyz += offset;

						// project the worldpos
						vec4 clip = projectionMatrix * worldPos;

						// shift the depth of the projected points so the line
						// segments overlap neatly
						vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
						clip.z = clipPose.z * clip.w;

					#else

						vec2 offset = vec2( dir.y, - dir.x );
						// undo aspect ratio adjustment
						dir.x /= aspect;
						offset.x /= aspect;

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						// endcaps
						if ( position.y < 0.0 ) {

							offset += - dir;

						} else if ( position.y > 1.0 ) {

							offset += dir;

						}

						// adjust for linewidth
						offset *= linewidth;

						// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
						offset /= resolution.y;

						// select end
						vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

						// back to clip space
						offset *= clip.w;

						clip.xy += offset;

					#endif

					gl_Position = clip;

					vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

					#include <logdepthbuf_vertex>
					#include <clipping_planes_vertex>
					#include <fog_vertex>

				}
			`,fragmentShader:`
				uniform vec3 diffuse;
				uniform float opacity;
				uniform float linewidth;

				#ifdef USE_DASH

					uniform float dashOffset;
					uniform float dashSize;
					uniform float gapSize;

				#endif

				varying float vLineDistance;

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#include <common>
				#include <fog_pars_fragment>
				#include <logdepthbuf_pars_fragment>
				#include <clipping_planes_pars_fragment>

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
					#else
						varying vec3 vLineColor;
					#endif
				#endif

				vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

					float mua;
					float mub;

					vec3 p13 = p1 - p3;
					vec3 p43 = p4 - p3;

					vec3 p21 = p2 - p1;

					float d1343 = dot( p13, p43 );
					float d4321 = dot( p43, p21 );
					float d1321 = dot( p13, p21 );
					float d4343 = dot( p43, p43 );
					float d2121 = dot( p21, p21 );

					float denom = d2121 * d4343 - d4321 * d4321;

					float numer = d1343 * d4321 - d1321 * d4343;

					mua = numer / denom;
					mua = clamp( mua, 0.0, 1.0 );
					mub = ( d1343 + d4321 * ( mua ) ) / d4343;
					mub = clamp( mub, 0.0, 1.0 );

					return vec2( mua, mub );

				}

				void main() {

					#include <clipping_planes_fragment>

					#ifdef USE_DASH

						if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

						if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

					#endif

					float alpha = opacity;

					#ifdef WORLD_UNITS

						// Find the closest points on the view ray and the line segment
						vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
						vec3 lineDir = worldEnd - worldStart;
						vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

						vec3 p1 = worldStart + lineDir * params.x;
						vec3 p2 = rayEnd * params.y;
						vec3 delta = p1 - p2;
						float len = length( delta );
						float norm = len / linewidth;

						#ifndef USE_DASH

							#ifdef USE_ALPHA_TO_COVERAGE

								float dnorm = fwidth( norm );
								alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

							#else

								if ( norm > 0.5 ) {

									discard;

								}

							#endif

						#endif

					#else

						#ifdef USE_ALPHA_TO_COVERAGE

							// artifacts appear on some hardware if a derivative is taken within a conditional
							float a = vUv.x;
							float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
							float len2 = a * a + b * b;
							float dlen = fwidth( len2 );

							if ( abs( vUv.y ) > 1.0 ) {

								alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

							}

						#else

							if ( abs( vUv.y ) > 1.0 ) {

								float a = vUv.x;
								float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
								float len2 = a * a + b * b;

								if ( len2 > 1.0 ) discard;

							}

						#endif

					#endif

					vec4 diffuseColor = vec4( diffuse, alpha );
					#ifdef USE_COLOR
						#ifdef USE_LINE_COLOR_ALPHA
							diffuseColor *= vLineColor;
						#else
							diffuseColor.rgb *= vLineColor;
						#endif
					#endif

					#include <logdepthbuf_fragment>

					gl_FragColor = diffuseColor;

					#include <tonemapping_fragment>
					#include <${C>=154?`colorspace_fragment`:`encodings_fragment`}>
					#include <fog_fragment>
					#include <premultiplied_alpha_fragment>

				}
			`,clipping:!0}),this.isLineMaterial=!0,this.onBeforeCompile=function(){this.transparent?this.defines.USE_LINE_COLOR_ALPHA=`1`:delete this.defines.USE_LINE_COLOR_ALPHA},Object.defineProperties(this,{color:{enumerable:!0,get:function(){return this.uniforms.diffuse.value},set:function(e){this.uniforms.diffuse.value=e}},worldUnits:{enumerable:!0,get:function(){return`WORLD_UNITS`in this.defines},set:function(e){e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}},linewidth:{enumerable:!0,get:function(){return this.uniforms.linewidth.value},set:function(e){this.uniforms.linewidth.value=e}},dashed:{enumerable:!0,get:function(){return`USE_DASH`in this.defines},set(e){!!e!=`USE_DASH`in this.defines&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}},dashScale:{enumerable:!0,get:function(){return this.uniforms.dashScale.value},set:function(e){this.uniforms.dashScale.value=e}},dashSize:{enumerable:!0,get:function(){return this.uniforms.dashSize.value},set:function(e){this.uniforms.dashSize.value=e}},dashOffset:{enumerable:!0,get:function(){return this.uniforms.dashOffset.value},set:function(e){this.uniforms.dashOffset.value=e}},gapSize:{enumerable:!0,get:function(){return this.uniforms.gapSize.value},set:function(e){this.uniforms.gapSize.value=e}},opacity:{enumerable:!0,get:function(){return this.uniforms.opacity.value},set:function(e){this.uniforms.opacity.value=e}},resolution:{enumerable:!0,get:function(){return this.uniforms.resolution.value},set:function(e){this.uniforms.resolution.value.copy(e)}},alphaToCoverage:{enumerable:!0,get:function(){return`USE_ALPHA_TO_COVERAGE`in this.defines},set:function(e){!!e!=`USE_ALPHA_TO_COVERAGE`in this.defines&&(this.needsUpdate=!0),e===!0?(this.defines.USE_ALPHA_TO_COVERAGE=``,this.extensions.derivatives=!0):(delete this.defines.USE_ALPHA_TO_COVERAGE,this.extensions.derivatives=!1)}}}),this.setValues(e)}},A=new o,j=new S,M=new S,N=new o,P=new o,F=new o,I=new S,L=new p,R=new g,z=new S,B=new b,V=new l,H=new o,U,W;function G(e,t,n){return H.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),H.multiplyScalar(1/H.w),H.x=W/n.width,H.y=W/n.height,H.applyMatrix4(e.projectionMatrixInverse),H.multiplyScalar(1/H.w),Math.abs(Math.max(H.x,H.y))}function oe(e,t){let n=e.matrixWorld,r=e.geometry,i=r.attributes.instanceStart,a=r.attributes.instanceEnd,o=Math.min(r.instanceCount,i.count);for(let r=0,s=o;r<s;r++){R.start.fromBufferAttribute(i,r),R.end.fromBufferAttribute(a,r),R.applyMatrix4(n);let o=new S,s=new S;U.distanceSqToSegment(R.start,R.end,s,o),s.distanceTo(o)<W*.5&&t.push({point:s,pointOnLine:o,distance:U.origin.distanceTo(s),object:e,face:null,faceIndex:r,uv:null,[w]:null})}}function se(e,t,n){let r=t.projectionMatrix,i=e.material.resolution,a=e.matrixWorld,o=e.geometry,s=o.attributes.instanceStart,c=o.attributes.instanceEnd,l=Math.min(o.instanceCount,s.count),u=-t.near;U.at(1,F),F.w=1,F.applyMatrix4(t.matrixWorldInverse),F.applyMatrix4(r),F.multiplyScalar(1/F.w),F.x*=i.x/2,F.y*=i.y/2,F.z=0,I.copy(F),L.multiplyMatrices(t.matrixWorldInverse,a);for(let t=0,o=l;t<o;t++){if(N.fromBufferAttribute(s,t),P.fromBufferAttribute(c,t),N.w=1,P.w=1,N.applyMatrix4(L),P.applyMatrix4(L),N.z>u&&P.z>u)continue;if(N.z>u){let e=N.z-P.z,t=(N.z-u)/e;N.lerp(P,t)}else if(P.z>u){let e=P.z-N.z,t=(P.z-u)/e;P.lerp(N,t)}N.applyMatrix4(r),P.applyMatrix4(r),N.multiplyScalar(1/N.w),P.multiplyScalar(1/P.w),N.x*=i.x/2,N.y*=i.y/2,P.x*=i.x/2,P.y*=i.y/2,R.start.copy(N),R.start.z=0,R.end.copy(P),R.end.z=0;let o=R.closestPointToPointParameter(I,!0);R.at(o,z);let l=m.lerp(N.z,P.z,o),d=l>=-1&&l<=1,f=I.distanceTo(z)<W*.5;if(d&&f){R.start.fromBufferAttribute(s,t),R.end.fromBufferAttribute(c,t),R.start.applyMatrix4(a),R.end.applyMatrix4(a);let r=new S,i=new S;U.distanceSqToSegment(R.start,R.end,i,r),n.push({point:i,pointOnLine:r,distance:U.origin.distanceTo(i),object:e,face:null,faceIndex:t,uv:null,[w]:null})}}}var K=class extends s{constructor(e=new D,t=new k({color:Math.random()*0xffffff})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)j.fromBufferAttribute(t,e),M.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+j.distanceTo(M);let i=new f(r,2,1);return e.setAttribute(`instanceDistanceStart`,new y(i,1,0)),e.setAttribute(`instanceDistanceEnd`,new y(i,1,1)),this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`);let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;U=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material;W=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),V.copy(o.boundingSphere).applyMatrix4(a);let c;if(c=n?W*.5:G(r,Math.max(r.near,V.distanceToPoint(U.origin)),s.resolution),V.radius+=c,U.intersectsSphere(V)===!1)return;o.boundingBox===null&&o.computeBoundingBox(),B.copy(o.boundingBox).applyMatrix4(a);let l;l=n?W*.5:G(r,Math.max(r.near,B.distanceToPoint(U.origin)),s.resolution),B.expandByScalar(l),U.intersectsBox(B)!==!1&&(n?oe(this,t):se(this,r,t))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(A),this.material.uniforms.resolution.value.set(A.z,A.w))}},ce=class extends K{constructor(e=new O,t=new k({color:Math.random()*0xffffff})){super(e,t),this.isLine2=!0,this.type=`Line2`}},q=t(e()),J=q.forwardRef(function({points:e,color:t=0xffffff,vertexColors:n,linewidth:i,lineWidth:a,segments:s,dashed:l,...u},d){var f;let p=c(e=>e.size),m=q.useMemo(()=>s?new K:new ce,[s]),[h]=q.useState(()=>new k),g=(n==null||(f=n[0])==null?void 0:f.length)===4?4:3,v=q.useMemo(()=>{let i=s?new D:new O,a=e.map(e=>{let t=Array.isArray(e);return e instanceof S||e instanceof o?[e.x,e.y,e.z]:e instanceof r?[e.x,e.y,0]:t&&e.length===3?[e[0],e[1],e[2]]:t&&e.length===2?[e[0],e[1],0]:e});if(i.setPositions(a.flat()),n){t=0xffffff;let e=n.map(e=>e instanceof ee?e.toArray():e);i.setColors(e.flat(),g)}return i},[e,s,n,g]);return q.useLayoutEffect(()=>{m.computeLineDistances()},[e,m]),q.useLayoutEffect(()=>{l?h.defines.USE_DASH=``:delete h.defines.USE_DASH,h.needsUpdate=!0},[l,h]),q.useEffect(()=>()=>{v.dispose(),h.dispose()},[v]),q.createElement(`primitive`,_({object:m,ref:d},u),q.createElement(`primitive`,{object:v,attach:`geometry`}),q.createElement(`primitive`,_({object:h,attach:`material`,color:t,vertexColors:!!n,resolution:[p.width,p.height],linewidth:i??a??1,dashed:l,transparent:g===4},u)))}),Y=n(),X={frontend:[-.72,.52,.52],backend:[-.72,.54,-.48],database:[-.25,.62,-.35],architecture:[-.25,.66,.35],"problem-solving":[.72,.52,.5],"code-analysis":[.82,.61,.02],"debugging-testing":[.64,.5,-.45],"security-optimization":[.18,.64,-.28]};function le(e){let t=e>>>0;return()=>(t=t*1664525+0x3c6ef35f>>>0,t/4294967296)}function Z(e){let t=[],n=[];for(let n=0;n<=88;n+=1){let r=n/88,i=Math.sqrt(Math.max(0,1-r*r));for(let n=0;n<=112;n+=1){let a=n/112*Math.PI*2,o=Math.cos(a),s=Math.sin(a),c=Math.sin(a*10+r*19)*Math.sin(a*5-r*11),l=Math.sin(a*17-r*8)*Math.cos(a*8+r*14),u=i*(1+c*.018+l*.009);t.push(e*(.055+r*1.04+c*.006),o*u*.73,s*u*.91)}}for(let t=0;t<88;t+=1)for(let r=0;r<112;r+=1){let i=t*113+r,a=i+112+1;e>0?n.push(i,i+1,a,i+1,a+1,a):n.push(i,a,i+1,i+1,a,a+1)}let r=new u;return r.setAttribute(`position`,new x(t,3)),r.setIndex(n),r.computeVertexNormals(),r}function ue(){let e=new ie(1,64,48),t=e.attributes.position,n=new S;for(let e=0;e<t.count;e+=1){n.fromBufferAttribute(t,e);let{x:r,y:i,z:a}=n,o=Math.sin(i*30+Math.sin(a*5))*.014+Math.sin(i*17+r*5)*.01;t.setXYZ(e,r*(1+o),i*(1+o),a*(1+o))}return t.needsUpdate=!0,e.computeVertexNormals(),e}function Q([e,t,n],r=.035){let i=Math.min(Math.max((Math.abs(e)-.055)/1.04,0),.995),a=Math.sqrt(1-i*i),o=a*.73,s=a*.91,c=Math.hypot(t/o,n/s)||1,l=t/c,u=n/c,d=l/(o*o),f=u/(s*s),p=Math.hypot(d,f)||1;return[e,l+d/p*r,u+f/p*r]}function $(e){let t=X[e.region]||X[`problem-solving`],n=le([...e.id].reduce((e,t)=>e+t.charCodeAt(0),131)),r=n()*Math.PI*2,i=.035+n()*.075;return Q([t[0]+(n()-.5)*.04,t[1]+Math.cos(r)*i,t[2]+Math.sin(r)*i],.045)}function de(){return(0,Y.jsx)(`meshPhysicalMaterial`,{color:`#89969d`,roughness:.88,metalness:.02,clearcoat:.08,clearcoatRoughness:.72,side:2})}function fe(){return(0,q.useMemo)(()=>{let e=[];for(let t of[-1,1])for(let[n,r]of[.38,.68].entries()){let i=t*.8+n*1.7,a=Array.from({length:49},(e,n)=>{let a=n/48,o=t*(r+Math.sin(a*Math.PI*3+i)*.055+Math.sin(a*Math.PI*7+i)*.018),s=-.53+a*1.06+Math.sin(a*Math.PI*4+i)*.025,c=Math.min(Math.max((Math.abs(o)-.055)/1.04,0),.995),l=Math.sqrt(1-c*c),u=l*.91,d=Math.min(Math.abs(s/u),.96);return[o,l*.73*Math.sqrt(1-d*d)+.004,s]});e.push({id:`${t}-${n}`,points:a})}return e},[]).map(e=>(0,Y.jsx)(J,{points:e.points,color:`#48555d`,lineWidth:.85,transparent:!0,opacity:.27},e.id))}function pe(){let e=(0,q.useMemo)(()=>Z(-1),[]),t=(0,q.useMemo)(()=>Z(1),[]),n=(0,q.useMemo)(ue,[]),r=(0,q.useMemo)(()=>Array.from({length:41},(e,t)=>{let n=-.75+t*.0375;return[0,.73*Math.sqrt(Math.max(0,1-(n/.91)**2))+.012,n]}),[]);return(0,Y.jsxs)(`group`,{children:[(0,Y.jsx)(`mesh`,{geometry:e,children:(0,Y.jsx)(de,{})}),(0,Y.jsx)(`mesh`,{geometry:t,children:(0,Y.jsx)(de,{})}),(0,Y.jsx)(fe,{}),(0,Y.jsx)(`mesh`,{geometry:n,position:[0,-.48,-.61],scale:[.43,.26,.36],children:(0,Y.jsx)(`meshPhysicalMaterial`,{color:`#69767e`,roughness:.9,metalness:.01})}),(0,Y.jsxs)(`mesh`,{position:[0,-.79,-.48],rotation:[.12,0,0],scale:[.17,.38,.16],children:[(0,Y.jsx)(`cylinderGeometry`,{args:[.7,1,1,28,12]}),(0,Y.jsx)(`meshPhysicalMaterial`,{color:`#75828a`,roughness:.9,metalness:.01})]}),(0,Y.jsx)(J,{points:r,color:`#26323a`,lineWidth:1.2,transparent:!0,opacity:.82})]})}function me({regions:e,selectedRegionId:t,activeRegionIds:n,onSelectRegion:r}){return e.map(e=>{let i=Q(X[e.id]||[0,0,0],.055),a=n.has(e.id),o=t===e.id;return(0,Y.jsxs)(`group`,{position:i,children:[(0,Y.jsxs)(`mesh`,{onClick:t=>{t.stopPropagation(),r(e.id)},onPointerOver:()=>{document.body.style.cursor=`pointer`},onPointerOut:()=>{document.body.style.cursor=``},children:[(0,Y.jsx)(`sphereGeometry`,{args:[.07,16,16]}),(0,Y.jsx)(`meshBasicMaterial`,{color:e.color,transparent:!0,opacity:0,colorWrite:!1})]}),(0,Y.jsxs)(`mesh`,{children:[(0,Y.jsx)(`sphereGeometry`,{args:[o||a?.038:.027,16,16]}),(0,Y.jsx)(`meshStandardMaterial`,{color:e.color,emissive:e.color,emissiveIntensity:o||a?.32:.08,roughness:.48,toneMapped:!1})]}),(o||a)&&(0,Y.jsxs)(`mesh`,{rotation:[Math.PI/2,0,0],children:[(0,Y.jsx)(`torusGeometry`,{args:[.062,.0025,4,40]}),(0,Y.jsx)(`meshBasicMaterial`,{color:e.color,transparent:!0,opacity:.72})]})]},e.id)})}function he({skills:e,regions:t,selectedRegionId:n,activeSkillIds:r,selectedSkillId:i,onSelectSkill:a}){return e.map(e=>{let o=$(e),s=t.find(t=>t.id===e.region),c=r.has(e.id),l=i===e.id,u=n===e.region;return(0,Y.jsxs)(`mesh`,{position:o,onClick:t=>{t.stopPropagation(),a(e.id)},onPointerOver:()=>{document.body.style.cursor=`pointer`},onPointerOut:()=>{document.body.style.cursor=``},children:[(0,Y.jsx)(`sphereGeometry`,{args:[c||l?.039:.027,12,12]}),(0,Y.jsx)(`meshStandardMaterial`,{color:s?.color||`#83f7f4`,emissive:s?.color||`#83f7f4`,emissiveIntensity:c||l?.48:.12,roughness:.55,transparent:!0,opacity:c||l?1:u?.88:.34,toneMapped:!1})]},e.id)})}function ge({skills:e,regions:t,relationships:n,activeSkillIds:r,selectedSkillId:i,showRelationships:a}){let o=(0,q.useRef)([]),s=(0,q.useMemo)(()=>{let a=n.filter(e=>r.has(e.from)&&r.has(e.to)),o=i?n.filter(e=>e.from===i||e.to===i):[];return[...new Map([...o,...a].map(e=>[`${e.from}:${e.to}:${e.type}`,{...e,active:a.some(t=>t.from===e.from&&t.to===e.to)}])).values()].slice(0,12).map(n=>{let r=e.find(e=>e.id===n.from),i=e.find(e=>e.id===n.to);if(!r||!i)return null;let a=new S(...$(r)),o=new S(...$(i)),s=a.clone().add(o).multiplyScalar(.5).add(new S(0,.07,0)),c=t.find(e=>e.id===r.region);return{id:`link-${n.from}-${n.to}`,active:n.active,color:c?.color||`#83aaa8`,curve:new re(a,s,o)}}).filter(Boolean)},[r,t,n,i,e]);if(h(({clock:e})=>{let t=s.filter(e=>e.active),n=e.elapsedTime*.85;o.current.forEach((e,r)=>{e&&t[r]&&e.position.copy(t[r].curve.getPoint((n+r*.19)%1))})}),!a||s.length===0)return null;let c=s.filter(e=>e.active).slice(0,5);return(0,Y.jsxs)(`group`,{children:[s.map(e=>(0,Y.jsx)(J,{points:e.curve.getPoints(24),color:e.active?`#e1bc77`:e.color,transparent:!0,opacity:e.active?.84:.48,lineWidth:e.active?1.4:.85},e.id)),c.map((e,t)=>(0,Y.jsxs)(`mesh`,{ref:e=>{o.current[t]=e},children:[(0,Y.jsx)(`sphereGeometry`,{args:[.014,10,10]}),(0,Y.jsx)(`meshBasicMaterial`,{color:`#f0d7a4`,toneMapped:!1})]},`pulse-${e.id}`))]})}function _e(e){return(0,Y.jsxs)(`group`,{children:[(0,Y.jsx)(pe,{}),(0,Y.jsx)(me,{...e}),(0,Y.jsx)(he,{...e}),(0,Y.jsx)(ge,{...e})]})}function ve(e){let t=(0,q.useRef)();return(0,q.useEffect)(()=>{t.current?.reset()},[e.viewResetKey]),(0,Y.jsxs)(te,{camera:{position:[.45,3.4,.7],fov:42},dpr:[1,1.5],gl:{antialias:!0,alpha:!0,powerPreference:`high-performance`},onPointerMissed:()=>e.onSelectSkill(null),children:[(0,Y.jsx)(`color`,{attach:`background`,args:[`#121a21`]}),(0,Y.jsx)(`ambientLight`,{intensity:1.15}),(0,Y.jsx)(`directionalLight`,{position:[3.5,4,4],color:`#e5e3d8`,intensity:2.1}),(0,Y.jsx)(`directionalLight`,{position:[-3,1,-2],color:`#90a5b0`,intensity:.72}),(0,Y.jsx)(_e,{...e}),(0,Y.jsx)(ne,{ref:t,makeDefault:!0,enableDamping:!0,dampingFactor:.12,enablePan:!0,enableZoom:!0,minDistance:2.2,maxDistance:7,minPolarAngle:.16,maxPolarAngle:Math.PI-.16})]})}export{ve as default};