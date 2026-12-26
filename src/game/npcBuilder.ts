import * as THREE from 'three';

export interface NpcAnimationHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

export interface NpcSpec {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  role: 'barista-cashier' | 'barista-espresso' | 'customer-standing' | 'customer-seated' | 'customer-laptop';
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  hairStyle: 'short' | 'bun' | 'long' | 'cap';
  phase: number;
}

/**
 * Creates a stylized, articulated low-poly NPC (Galata Kahvecisi ustası with Ottoman-burgundy apron
 * or coffeehouse guest sitting/standing/chatting) with gentle procedural idle animations.
 */
export function createCafeNpc(
  spec: NpcSpec,
  apronMat: THREE.Material,
  emblemTex?: THREE.Texture,
): NpcAnimationHandle {
  const group = new THREE.Group();
  group.position.set(spec.x, spec.y, spec.z);
  group.rotation.y = spec.rotationY;

  const skinMat = new THREE.MeshStandardMaterial({ color: spec.skinColor, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: spec.pantsColor, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.86 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.78 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1d1f21, roughness: 0.4 });

  const isSeated = spec.role === 'customer-seated' || spec.role === 'customer-laptop';
  const isBarista = spec.role === 'barista-cashier' || spec.role === 'barista-espresso';

  // Natural adult stature variation (~1.66 m – 1.72 m) matching the 1.70 m player
  const statureScale = 0.94 + ((Math.sin(spec.phase * 3.7) + 1) * 0.5) * 0.04;
  group.scale.setScalar(statureScale);

  // --- Legs ---
  const hipY = isSeated ? 0.455 : 0.84;
  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.1, hipY, 0);

    if (isSeated) {
      // Thigh forward (+Z), calf straight down to floor
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.125, 0.4), pantsMat);
      thigh.position.set(0, -0.02, 0.18);
      thigh.castShadow = true;
      legGroup.add(thigh);

      const calf = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.4, 0.12), pantsMat);
      calf.position.set(0, -0.225, 0.34);
      calf.castShadow = true;
      legGroup.add(calf);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), shoeMat);
      shoe.position.set(0, -0.415, 0.39);
      legGroup.add(shoe);
    } else {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.77, 0.14), pantsMat);
      leg.position.set(0, -0.385, 0);
      leg.castShadow = true;
      legGroup.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.08, 0.23), shoeMat);
      shoe.position.set(0, -0.8, 0.04);
      legGroup.add(shoe);
    }
    group.add(legGroup);
  }

  // --- Upper Body Pivot (for subtle breathing) ---
  const upperBody = new THREE.Group();
  upperBody.position.set(0, hipY, 0);
  group.add(upperBody);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.22), shirtMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  upperBody.add(torso);

  // Traditional Galata Kahvecisi burgundy apron + brass crest patch
  if (isBarista) {
    const apronBib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.03), apronMat);
    apronBib.position.set(0, 0.24, 0.118);
    upperBody.add(apronBib);

    const apronSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.38, 0.24), apronMat);
    apronSkirt.position.set(0, -0.14, 0.015);
    upperBody.add(apronSkirt);

    // Apron neck strap
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 14, Math.PI), apronMat);
    strap.rotation.x = Math.PI * 0.42;
    strap.position.set(0, 0.52, 0.04);
    upperBody.add(strap);

    if (emblemTex) {
      const patch = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.11),
        new THREE.MeshStandardMaterial({
          map: emblemTex,
          transparent: true,
          alphaTest: 0.15,
          roughness: 0.4,
        }),
      );
      patch.position.set(0, 0.32, 0.138);
      upperBody.add(patch);
    }
  }

  // --- Head Pivot (for natural gentle look-around) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0);
  upperBody.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 10), skinMat);
  neck.position.y = 0.01;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  head.scale.set(0.94, 1.06, 0.96);
  head.position.y = 0.16;
  head.castShadow = true;
  headGroup.add(head);

  // Subtle eyes
  for (const sx of [-0.048, 0.048]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), eyeMat);
    eye.position.set(sx, 0.175, 0.13);
    headGroup.add(eye);
  }

  // Hairstyle / Kahveci Cap
  if (spec.hairStyle === 'cap') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      apronMat,
    );
    capDome.position.y = 0.185;
    headGroup.add(capDome);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.15), apronMat);
    brim.position.set(0, 0.215, 0.14);
    brim.rotation.x = 0.12;
    headGroup.add(brim);
  } else {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.154, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hairCap.position.set(0, 0.175, -0.015);
    headGroup.add(hairCap);

    if (spec.hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), hairMat);
      bun.position.set(0, 0.28, -0.13);
      headGroup.add(bun);
    } else if (spec.hairStyle === 'long') {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.26, 0.1), hairMat);
      backHair.position.set(0, 0.07, -0.1);
      headGroup.add(backHair);
    }
  }

  // --- Articulated Arms ---
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.255, 0.5, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), shirtMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.095), skinMat);
    forearm.position.set(0, -0.36, 0.03);
    forearm.rotation.x = -0.25;
    pivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), skinMat);
    hand.position.set(0, -0.47, 0.07);
    pivot.add(hand);

    upperBody.add(pivot);
    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Role-specific default arm poses
  if (spec.role === 'customer-laptop') {
    leftArm.rotation.x = -0.95;
    rightArm.rotation.x = -0.95;
    leftArm.rotation.z = -0.14;
    rightArm.rotation.z = 0.14;
  } else if (spec.role === 'customer-seated') {
    leftArm.rotation.x = -0.52;
    rightArm.rotation.x = -0.68;
  } else if (spec.role === 'barista-cashier') {
    leftArm.rotation.x = -0.45;
    rightArm.rotation.x = -0.65;
  } else if (spec.role === 'barista-espresso') {
    leftArm.rotation.x = -0.75;
    rightArm.rotation.x = -0.85;
  } else {
    leftArm.rotation.x = -0.18;
    rightArm.rotation.x = -0.42;
  }

  const phase = spec.phase;

  const update = (elapsed: number) => {
    const t = elapsed + phase;
    // Gentle breathing
    upperBody.position.y = hipY + Math.sin(t * 2.1) * 0.012;

    if (spec.role === 'barista-cashier') {
      headGroup.rotation.y = Math.sin(t * 0.85) * 0.24;
      headGroup.rotation.x = Math.sin(t * 1.4) * 0.06;
      rightArm.rotation.x = -0.65 + Math.sin(t * 2.4) * 0.16;
      leftArm.rotation.x = -0.42 + Math.cos(t * 1.5) * 0.08;
    } else if (spec.role === 'barista-espresso') {
      headGroup.rotation.y = Math.sin(t * 0.7) * 0.34;
      rightArm.rotation.x = -0.82 + Math.sin(t * 3.0) * 0.2;
      leftArm.rotation.x = -0.72 + Math.cos(t * 2.1) * 0.15;
    } else if (spec.role === 'customer-laptop') {
      headGroup.rotation.x = 0.18 + Math.sin(t * 0.9) * 0.04;
      headGroup.rotation.y = Math.sin(t * 0.55) * 0.12;
      leftArm.rotation.x = -0.95 + Math.sin(t * 6.5) * 0.05;
      rightArm.rotation.x = -0.95 + Math.cos(t * 7.2) * 0.05;
    } else if (spec.role === 'customer-seated') {
      headGroup.rotation.y = Math.sin(t * 0.65) * 0.26;
      rightArm.rotation.x = -0.68 + Math.sin(t * 1.1) * 0.12;
    } else {
      // Standing customer at register
      headGroup.rotation.y = Math.sin(t * 0.75) * 0.22;
      rightArm.rotation.x = -0.4 + Math.sin(t * 1.3) * 0.08;
    }
  };

  return { group, update };
}
