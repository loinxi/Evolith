import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type RouteDef = {
  start: [number, number];
  controlA: [number, number];
  controlB: [number, number];
  end: [number, number];
  color: number;
  opacity: number;
  speed: number;
  offset: number;
};

const ROUTES: RouteDef[] = [
  {
    start: [-1.02, -0.3],
    controlA: [-0.42, 0.32],
    controlB: [0.3, 0.58],
    end: [1.02, 0.16],
    color: 0x2a63ff,
    opacity: 0.25,
    speed: 0.035,
    offset: 0.16,
  },
  {
    start: [-0.92, -0.58],
    controlA: [-0.45, -0.1],
    controlB: [0.22, -0.04],
    end: [0.94, -0.45],
    color: 0x2a63ff,
    opacity: 0.12,
    speed: 0.028,
    offset: 0.54,
  },
  {
    start: [0.08, 0.47],
    controlA: [0.34, 0.7],
    controlB: [0.73, 0.58],
    end: [1.02, 0.25],
    color: 0xff7847,
    opacity: 0.24,
    speed: 0.042,
    offset: 0.78,
  },
  {
    start: [-1.0, 0.5],
    controlA: [-0.7, 0.7],
    controlB: [-0.38, 0.8],
    end: [-0.08, 0.92],
    color: 0xffffff,
    opacity: 0.46,
    speed: 0.03,
    offset: 0.3,
  },
];

function makeDotTexture(hex: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rgb = {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, `rgba(${rgb.r},${rgb.g},${rgb.b},0.95)`);
  gradient.addColorStop(0.45, `rgba(${rgb.r},${rgb.g},${rgb.b},0.32)`);
  gradient.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * A subtle Three.js air-traffic layer: four curved flight corridors with
 * travelling points of light above the sky wash. It is deliberately quiet and
 * serves as the "vision" layer revealed by the optical lens.
 */
export function FlightCanvas({ className = '' }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 2;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const curves = ROUTES.map((route) => {
      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(route.start[0], route.start[1], 0),
        new THREE.Vector3(route.controlA[0], route.controlA[1], 0),
        new THREE.Vector3(route.controlB[0], route.controlB[1], 0),
        new THREE.Vector3(route.end[0], route.end[1], 0),
      );

      const lineGeometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(110));
      const lineMaterial = new THREE.LineBasicMaterial({
        color: route.color,
        transparent: true,
        opacity: route.opacity,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeometry, lineMaterial);
      line.renderOrder = 1;
      scene.add(line);
      geometries.push(lineGeometry);
      materials.push(lineMaterial);

      return curve;
    });

    const textureBlue = makeDotTexture('#2a63ff');
    const textureCoral = makeDotTexture('#ff7847');
    const textureWhite = makeDotTexture('#ffffff');
    [textureBlue, textureCoral, textureWhite].forEach((texture) => {
      if (texture) textures.push(texture);
    });

    const dots = ROUTES.map((route, index) => {
      const dotGeometry = new THREE.BufferGeometry();
      dotGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(3), 3),
      );
      const isCoral = route.color === 0xff7847;
      const isWhite = route.color === 0xffffff;
      const dotMaterial = new THREE.PointsMaterial({
        map: isCoral ? textureCoral : isWhite ? textureWhite : textureBlue,
        size: isCoral ? 24 : 18,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        depthTest: false,
        blending: THREE.NormalBlending,
      });
      const points = new THREE.Points(dotGeometry, dotMaterial);
      points.renderOrder = 2;
      scene.add(points);
      geometries.push(dotGeometry);
      materials.push(dotMaterial);
      return { points, material: dotMaterial, curve: curves[index] };
    });

    const positionDots = (elapsed: number) => {
      ROUTES.forEach((route, index) => {
        const t = (route.offset + elapsed * route.speed) % 1;
        const point = curves[index].getPoint(t);
        const target = dots[index].points.geometry.getAttribute('position') as THREE.BufferAttribute;
        target.setXYZ(0, point.x, point.y, 0);
        target.needsUpdate = true;
        dots[index].material.opacity = Math.max(0, Math.sin(Math.PI * t)) * 0.92;
      });
    };

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
    };

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const startedAt = performance.now();

    const draw = (now: number) => {
      const elapsed = reduceMotion ? 0 : (now - startedAt) / 1000;
      positionDots(elapsed);
      renderer.render(scene, camera);
      if (!reduceMotion) frame = requestAnimationFrame(draw);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      textures.forEach((texture) => texture.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={`hero-canvas pointer-events-none absolute inset-0 ${className}`}
      aria-hidden="true"
    />
  );
}
