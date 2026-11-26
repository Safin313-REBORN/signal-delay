import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface MarsOrbital3DProps {
  height?: number;
  /** 0..1 when an Earth verification pulse is in flight */
  verificationProgress?: number | null;
  interactive?: boolean;
  label?: string;
}

export function MarsOrbital3D({
  height = 260,
  verificationProgress = null,
  interactive = true,
  label = '3D Mars Orbital Telemetry',
}: MarsOrbital3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<number | null>(verificationProgress);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    progressRef.current = verificationProgress;
  }, [verificationProgress]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 360;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x101214, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.55, 4.2);
    camera.lookAt(0, 0, 0);

    // 1970s editorial lighting: warm paper key + signal-orange rim
    const ambient = new THREE.AmbientLight(0xe9e4d8, 0.42);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xe9e4d8, 1.35);
    keyLight.position.set(4, 2.5, 3);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff5a1f, 0.85);
    rimLight.position.set(-4, -1.5, -2.5);
    scene.add(rimLight);

    // Mars Sphere with NASA PIA02992 mosaic
    const textureLoader = new THREE.TextureLoader();
    const marsTex = textureLoader.load('/assets/mars-map.jpg');
    marsTex.colorSpace = THREE.SRGBColorSpace;

    const marsGeo = new THREE.SphereGeometry(1.12, 48, 32);
    const marsMat = new THREE.MeshStandardMaterial({
      map: marsTex,
      color: 0xe9e4d8,
      roughness: 0.88,
      metalness: 0.05,
    });
    const marsMesh = new THREE.Mesh(marsGeo, marsMat);
    scene.add(marsMesh);

    // Subtle telemetry wireframe graticule shell
    const graticuleGeo = new THREE.SphereGeometry(1.15, 18, 12);
    const graticuleMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    const graticule = new THREE.Mesh(graticuleGeo, graticuleMat);
    scene.add(graticule);

    // Orbiting MRO-RELAY-02 ring & satellite
    const orbitGroup = new THREE.Group();
    orbitGroup.rotation.z = 0.28;
    orbitGroup.rotation.x = 0.18;
    scene.add(orbitGroup);

    const ringGeo = new THREE.RingGeometry(1.48, 1.495, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2f8f83,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    orbitGroup.add(ringMesh);

    const satGeo = new THREE.BoxGeometry(0.08, 0.08, 0.14);
    const satMat = new THREE.MeshBasicMaterial({ color: 0xe9e4d8 });
    const satMesh = new THREE.Mesh(satGeo, satMat);
    orbitGroup.add(satMesh);

    // Earth -> Mars Signal Vector & Verification Pulse
    const earthPoint = new THREE.Vector3(2.8, 0.9, -1.2);
    const marsPoint = new THREE.Vector3(0.7, 0.25, 0.85);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([earthPoint, marsPoint]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x2f8f83,
      transparent: true,
      opacity: 0.45,
    });
    const signalLine = new THREE.Line(lineGeo, lineMat);
    scene.add(signalLine);

    const pulseGeo = new THREE.SphereGeometry(0.075, 16, 16);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
    pulseMesh.visible = false;
    scene.add(pulseMesh);

    // Pointer drag rotation
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let userYaw = 0;
    let userPitch = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      userYaw += dx * 0.008;
      userPitch = Math.max(-0.8, Math.min(0.8, userPitch + dy * 0.006));
    };
    const onPointerUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.style.cursor = interactive ? 'grab' : 'default';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    let t = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!reducedMotion) {
        t += 0.012;
        marsMesh.rotation.y += 0.0022;
        graticule.rotation.y += 0.0022;
      }
      marsMesh.rotation.y += userYaw * 0.08;
      marsMesh.rotation.x = userPitch;
      graticule.rotation.x = userPitch;
      userYaw *= 0.92;

      // Orbit satellite
      satMesh.position.set(Math.cos(t) * 1.49, 0, Math.sin(t) * 1.49);
      satMesh.lookAt(0, 0, 0);

      // Earth->Mars verification pulse
      const p = progressRef.current;
      if (p !== null && p >= 0 && p <= 1) {
        pulseMesh.visible = true;
        pulseMesh.position.lerpVectors(earthPoint, marsPoint, p);
        const s = 1 + Math.sin(t * 6) * 0.22;
        pulseMesh.scale.set(s, s, s);
      } else {
        pulseMesh.visible = false;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      ro.disconnect();
      marsTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [height, interactive]);

  if (webglError) {
    return (
      <div className="mars-globe" aria-label={label}>
        <div className="mars-globe-texture" />
        <div className="mars-globe-reticle" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={label}
      style={{
        width: '100%',
        height,
        border: 'var(--rule)',
        borderRadius: 'var(--radius)',
        overflow: 'hidden',
        background: 'var(--color-ink)',
      }}
    />
  );
}
