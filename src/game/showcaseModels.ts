import * as THREE from 'three';
import { createClockFaceTexture } from './terrain';

/**
 * Multi-part procedural street centerpieces (6–12 parts each, bottom-center pivoted)
 * placed along the street and pedestrian plaza.
 */
export function buildProceduralShowcase(
  key: 'clock' | 'fountain' | 'astrolabe',
  maxAnisotropy: number,
): THREE.Group {
  if (key === 'clock') return buildStreetClock(maxAnisotropy);
  if (key === 'fountain') return buildPlazaFountain();
  return buildAstrolabe();
}

function enableShadows(group: THREE.Group): void {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function buildStreetClock(maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Klasik Sokak Saati';

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262b2d, roughness: 0.4, metalness: 0.86 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99c4d, roughness: 0.25, metalness: 0.92 });
  const faceTex = createClockFaceTexture(maxAnisotropy);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.35, metalness: 0.12 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.48, 8), ironMat);
  plinth.position.y = 0.24;
  g.add(plinth);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.32, 12), ironMat);
  collar.position.y = 0.62;
  g.add(collar);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 2.08, 12), ironMat);
  shaft.position.y = 1.8;
  g.add(shaft);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 8, 20), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 2.82;
  g.add(ring);

  // Double-sided real-scale street clock housing drum (0.76 m diameter, center at 3.24 m)
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 28), ironMat);
  drum.rotation.x = Math.PI / 2;
  drum.position.y = 3.24;
  g.add(drum);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 10, 32), brassMat);
  bezel.position.set(0, 3.24, 0.115);
  g.add(bezel);
  const bezelB = bezel.clone();
  bezelB.position.z = -0.115;
  g.add(bezelB);

  const faceF = new THREE.Mesh(new THREE.CircleGeometry(0.35, 28), faceMat);
  faceF.position.set(0, 3.24, 0.132);
  g.add(faceF);

  const faceB = new THREE.Mesh(new THREE.CircleGeometry(0.35, 28), faceMat);
  faceB.position.set(0, 3.24, -0.132);
  faceB.rotation.y = Math.PI;
  g.add(faceB);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 10), brassMat);
  finial.position.y = 3.74;
  g.add(finial);

  enableShadows(g);
  return g;
}

function buildPlazaFountain(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Meydan Çeşmesi';

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd4ccbd, roughness: 0.82, metalness: 0.04 });
  const wetStoneMat = new THREE.MeshStandardMaterial({ color: 0x9b978c, roughness: 0.48, metalness: 0.08 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3f8f9b,
    roughness: 0.1,
    metalness: 0.28,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const dropletMat = new THREE.MeshStandardMaterial({
    color: 0xcbeff5,
    emissive: 0x5ca4b5,
    emissiveIntensity: 0.22,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x5c5340, roughness: 0.38, metalness: 0.78 });

  // Recessed outer stone basin profile (floor at y=0.20, comfortable real-world 0.54 m rim height)
  const basinProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.96, 0.0),
    new THREE.Vector2(1.88, 0.4),
    new THREE.Vector2(1.95, 0.48),
    new THREE.Vector2(1.86, 0.54),
    new THREE.Vector2(1.66, 0.54),
    new THREE.Vector2(1.6, 0.44),
    new THREE.Vector2(1.6, 0.2),
    new THREE.Vector2(0.0, 0.2),
  ];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinProfile, 32), stoneMat);
  g.add(basin);

  const wetFloor = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.02, 28), wetStoneMat);
  wetFloor.position.y = 0.21;
  g.add(wetFloor);

  const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(1.59, 1.59, 0.02, 32), waterMat);
  waterPool.position.y = 0.44;
  waterPool.renderOrder = 2;
  g.add(waterPool);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.18, 14), stoneMat);
  stem.position.y = 0.78;
  g.add(stem);

  // Recessed upper stone bowl profile
  const bowlProfile = [
    new THREE.Vector2(0.0, 1.28),
    new THREE.Vector2(0.3, 1.28),
    new THREE.Vector2(0.7, 1.46),
    new THREE.Vector2(0.9, 1.6),
    new THREE.Vector2(0.87, 1.66),
    new THREE.Vector2(0.76, 1.66),
    new THREE.Vector2(0.68, 1.52),
    new THREE.Vector2(0.26, 1.44),
    new THREE.Vector2(0.0, 1.44),
  ];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 28), stoneMat);
  g.add(bowl);

  const upperWater = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.71, 0.02, 24), waterMat);
  upperWater.position.y = 1.58;
  upperWater.renderOrder = 2;
  g.add(upperWater);

  const spoutStem = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.14, 0.68, 12), bronzeMat);
  spoutStem.position.y = 1.82;
  g.add(spoutStem);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), bronzeMat);
  finial.position.y = 2.24;
  g.add(finial);

  enableShadows(g);

  // --- Animated flowing fountain water jets & ripples ---
  // 4 upper nozzle arcs + 6 cascading rim streams rendered via a single lightweight InstancedMesh
  const upperDropsPerArc = 7;
  const upperArcs = 4;
  const lowerDropsPerArc = 8;
  const lowerArcs = 6;
  const totalDrops = upperArcs * upperDropsPerArc + lowerArcs * lowerDropsPerArc;

  const dropGeo = new THREE.SphereGeometry(0.036, 7, 6);
  const dropInst = new THREE.InstancedMesh(dropGeo, dropletMat, totalDrops);
  dropInst.frustumCulled = false;
  dropInst.renderOrder = 3;
  g.add(dropInst);

  // Expanding splash rings on the lower basin surface
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xdff6fa,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rGeo = new THREE.RingGeometry(0.82, 0.88, 32);
    rGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(rGeo, rippleMat.clone());
    ring.position.y = 0.46;
    ring.renderOrder = 3;
    g.add(ring);
    ripples.push(ring);
  }

  const dummy = new THREE.Object3D();
  g.userData.animate = (elapsed: number) => {
    let idx = 0;

    // 1. Upper fountain crown jets arcing from top finial (y=2.28) into upper bowl (y=1.59)
    for (let a = 0; a < upperArcs; a++) {
      const angle = (a / upperArcs) * Math.PI * 2 + 0.3;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let d = 0; d < upperDropsPerArc; d++) {
        const phase = (elapsed * 1.45 + d / upperDropsPerArc + a * 0.17) % 1;
        const r = 0.08 + phase * 0.52;
        const y = 2.28 + phase * 0.36 - phase * phase * 1.05;
        const scale = 0.65 + Math.sin(phase * Math.PI) * 0.55;
        dummy.position.set(cos * r, y, sin * r);
        dummy.scale.set(scale * 0.85, scale * 1.35, scale * 0.85);
        dummy.updateMatrix();
        dropInst.setMatrixAt(idx++, dummy.matrix);
      }
    }

    // 2. Cascading waterfalls spilling over upper bowl rim (r=0.84, y=1.62) into lower pool (y=0.45)
    for (let a = 0; a < lowerArcs; a++) {
      const angle = (a / lowerArcs) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let d = 0; d < lowerDropsPerArc; d++) {
        const phase = (elapsed * 1.25 + d / lowerDropsPerArc + a * 0.13) % 1;
        const r = 0.84 + phase * 0.4;
        const y = 1.62 - phase * phase * 1.18;
        const scale = 0.72 + Math.sin(phase * Math.PI) * 0.5;
        dummy.position.set(cos * r, y, sin * r);
        dummy.scale.set(scale * 0.8, scale * 1.5, scale * 0.8);
        dummy.updateMatrix();
        dropInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    dropInst.instanceMatrix.needsUpdate = true;

    // 3. Gentle expanding ripples in the lower basin
    ripples.forEach((ring, i) => {
      const p = (elapsed * 0.65 + i / ripples.length) % 1;
      const sc = 0.92 + p * 0.7;
      ring.scale.setScalar(sc);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - p) * 0.36;
    });

    // Subtle shimmer rise on water surface
    waterPool.position.y = 0.44 + Math.sin(elapsed * 2.4) * 0.006;
    upperWater.position.y = 1.58 + Math.cos(elapsed * 2.8) * 0.005;
  };

  return g;
}

function buildAstrolabe(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Bronz Usturlap Heykeli';

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbc4b6, roughness: 0.85, metalness: 0.03 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd0a252, roughness: 0.22, metalness: 0.94 });
  const patinaMat = new THREE.MeshStandardMaterial({ color: 0x4f6d61, roughness: 0.5, metalness: 0.65 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.52, 8), stoneMat);
  plinth.position.y = 0.26;
  g.add(plinth);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.12, 0.5, 14), patinaMat);
  stem.position.y = 0.75;
  g.add(stem);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.025, 12, 42), brassMat);
  ring1.position.y = 1.54;
  ring1.rotation.set(0.35, 0.4, 0.2);
  g.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.022, 12, 42), brassMat);
  ring2.position.y = 1.54;
  ring2.rotation.set(1.25, -0.3, 0.6);
  g.add(ring2);

  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.56, 10), brassMat);
  axis.position.y = 1.56;
  axis.rotation.z = -0.38;
  g.add(axis);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 22, 22),
    new THREE.MeshStandardMaterial({ color: 0x3b6c7a, roughness: 0.25, metalness: 0.58 }),
  );
  orb.position.y = 1.54;
  g.add(orb);

  enableShadows(g);
  return g;
}
