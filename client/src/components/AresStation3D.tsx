import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ResourceState } from '@signal-delay/shared';

interface AresStation3DProps {
  resources: ResourceState;
  messageCount: number;
  distortionActive: boolean;
  height?: number;
}

function resourceColorHex(val: number): number {
  if (val <= 25) return 0xc92a2a;
  if (val <= 50) return 0xff5a1f;
  return 0x2f8f83;
}

export function AresStation3D({
  resources,
  messageCount,
  distortionActive,
  height = 176,
}: AresStation3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ resources, messageCount, distortionActive });
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    stateRef.current = { resources, messageCount, distortionActive };
  }, [resources, messageCount, distortionActive]);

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

    const width = container.clientWidth || 320;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x101214, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    const baseCamPos = new THREE.Vector3(3.4, 2.3, 3.8);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 0.35, 0);

    scene.add(new THREE.AmbientLight(0xe9e4d8, 0.5));
    const dirLight = new THREE.DirectionalLight(0xe9e4d8, 1.1);
    dirLight.position.set(3, 5, 2);
    scene.add(dirLight);

    // Mars terrain wireframe grid
    const grid = new THREE.GridHelper(6, 16, 0xff5a1f, 0x35393d);
    scene.add(grid);

    // Ares Habitat Dome
    const domeGeo = new THREE.SphereGeometry(0.65, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const domeMat = new THREE.MeshStandardMaterial({
      color: 0xe9e4d8,
      roughness: 0.75,
      flatShading: true,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.set(-0.55, 0, 0.25);
    scene.add(dome);

    const domeWire = new THREE.Mesh(
      new THREE.SphereGeometry(0.66, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x101214, wireframe: true })
    );
    domeWire.position.copy(dome.position);
    scene.add(domeWire);

    // High-Gain Comms Tower & Rotating Dish
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, 0.9, 6),
      new THREE.MeshStandardMaterial({ color: 0xe9e4d8, flatShading: true })
    );
    tower.position.set(0.75, 0.45, -0.35);
    scene.add(tower);

    const dishPivot = new THREE.Group();
    dishPivot.position.set(0.75, 0.95, -0.35);
    scene.add(dishPivot);

    const dish = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.16, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, wireframe: true, side: THREE.DoubleSide })
    );
    dish.rotation.x = Math.PI / 3;
    dishPivot.add(dish);

    // 3 Physical Resource Pillars (O2, Power, Crew Trust)
    const pillarGeo = new THREE.BoxGeometry(0.22, 1, 0.22);
    const makePillar = (x: number) => {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2f8f83, flatShading: true });
      const mesh = new THREE.Mesh(pillarGeo, mat);
      mesh.position.set(x, 0.5, 1.05);
      scene.add(mesh);
      return { mesh, mat };
    };
    const pO2 = makePillar(-0.45);
    const pPwr = makePillar(0);
    const pTrust = makePillar(0.45);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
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
      t += 0.018;

      const { resources: r, messageCount: mc, distortionActive: dist } = stateRef.current;

      // Update resource pillars smoothly
      const updatePillar = (p: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }, val: number) => {
        const h = Math.max(0.08, (val / 100) * 1.15);
        p.mesh.scale.y += (h - p.mesh.scale.y) * 0.12;
        p.mesh.position.y = p.mesh.scale.y * 0.5;
        p.mat.color.setHex(resourceColorHex(val));
      };
      updatePillar(pO2, r.oxygen);
      updatePillar(pPwr, r.power);
      updatePillar(pTrust, r.crewTrust);

      // Dish slews toward incoming message angle
      if (!reducedMotion) {
        const targetYaw = mc * 0.55 + Math.sin(t * 0.6) * 0.25;
        dishPivot.rotation.y += (targetYaw - dishPivot.rotation.y) * 0.08;
      }

      // Camera shake ONLY on impostor exposed / system failure
      if (dist && !reducedMotion) {
        camera.position.set(
          baseCamPos.x + (Math.random() - 0.5) * 0.18,
          baseCamPos.y + (Math.random() - 0.5) * 0.12,
          baseCamPos.z
        );
      } else {
        camera.position.lerp(baseCamPos, 0.2);
      }
      camera.lookAt(0, 0.35, 0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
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
  }, [height]);

  if (webglError) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="3D Ares Station habitat dome, dish antenna, and live resource pillars"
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
