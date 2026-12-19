import * as THREE from 'three';

const SKIN_TONES = ['#f3cfb3', '#e5b28f', '#d29770', '#b17650', '#845234', '#5c3621'];
const HAIR_COLORS = [0x141110, 0x2f1e14, 0x5c3c22, 0x9e713e, 0xc7a265, 0x4b5563, 0x7c2d12];
const OUTFIT_COLORS = [0x0ea5e9, 0xf43f5e, 0xeab308, 0xa855f7, 0x22c55e, 0xe2e8f0, 0xf97316, 0x334155, 0x0f766e, 0xbe123c, 0x3b82f6, 0x64748b];
const PANTS_COLORS = [0x1e293b, 0x0f172a, 0x334155, 0x3b3026, 0x1e3a5f, 0x27272a];
const SHOE_COLORS = [0xf8fafc, 0x111827, 0x991b1b, 0x1d4ed8, 0x78350f];
const UMBRELLA_COLORS = [0x0f172a, 0xbe123c, 0x0369a1, 0x1e293b, 0x4c1d95, 0x047857];

const shared = {
  geo: {},
  mat: {},
  faceTex: []
};

function getGeo(key, fn) {
  if (!shared.geo[key]) shared.geo[key] = fn();
  return shared.geo[key];
}

function getMat(key, fn) {
  if (!shared.mat[key]) shared.mat[key] = fn();
  return shared.mat[key];
}

/**
 * Generates 8 unique canvas face textures with varied skin tones, eyes, brows,
 * noses, smiles/expressions, beards, and glasses/sunglasses!
 */
function ensureFaceTextures() {
  if (shared.faceTex.length > 0) return shared.faceTex;

  for (let i = 0; i < 8; i++) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    const skin = SKIN_TONES[i % SKIN_TONES.length];

    // Base skin fill
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, 128, 64);

    // Subtle facial shading on cheeks
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 48, 128, 16);

    // Face centered at u=0.5 (x=64)
    const cx = 64;

    // Hairline shadow / back hair color
    ctx.fillStyle = i % 3 === 0 ? '#181412' : i % 3 === 1 ? '#4a311f' : '#261c15';
    ctx.fillRect(0, 0, 128, 11);

    // Eyebrows
    ctx.fillStyle = '#141110';
    const browY = 23 + (i % 2);
    ctx.fillRect(cx - 13, browY, 8, 2.5);
    ctx.fillRect(cx + 5, browY, 8, 2.5);

    // Eyes or Sunglasses
    if (i === 2 || i === 6) {
      // Stylish dark sunglasses
      ctx.fillStyle = '#090d16';
      ctx.fillRect(cx - 14, 27, 11, 7);
      ctx.fillRect(cx + 3, 27, 11, 7);
      ctx.fillRect(cx - 3, 29, 6, 2);
      ctx.fillStyle = 'rgba(120,220,255,0.45)';
      ctx.fillRect(cx - 12, 28, 4, 2);
      ctx.fillRect(cx + 5, 28, 4, 2);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 11, 27, 7, 5);
      ctx.fillRect(cx + 4, 27, 7, 5);
      ctx.fillStyle = i % 4 === 0 ? '#1e40af' : '#1f1612';
      ctx.fillRect(cx - 9, 28, 3.5, 4);
      ctx.fillRect(cx + 6, 28, 3.5, 4);
    }

    // Nose
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(cx - 2, 33, 4, 7);

    // Mouth / Smile / Expression
    ctx.strokeStyle = i % 2 === 0 ? '#7c2d2d' : '#4a201d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (i % 3 === 0) {
      // Big smile
      ctx.arc(cx, 41, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (i % 3 === 1) {
      // Neutral calm mouth
      ctx.moveTo(cx - 5, 44);
      ctx.lineTo(cx + 5, 44);
    } else {
      // Slight smirk
      ctx.moveTo(cx - 5, 44);
      ctx.quadraticCurveTo(cx + 2, 46, cx + 6, 42);
    }
    ctx.stroke();

    // Optional beard / goatee on 2 faces
    if (i === 1 || i === 5) {
      ctx.fillStyle = 'rgba(24, 18, 15, 0.72)';
      ctx.fillRect(cx - 10, 47, 20, 9);
      ctx.fillRect(cx - 12, 41, 4, 10);
      ctx.fillRect(cx + 8, 41, 4, 10);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    shared.faceTex.push(tex);
  }
  return shared.faceTex;
}

const ACTIONS = ['walk', 'walk', 'jog', 'phone', 'wave', 'talk', 'look'];

export class PersonFactory {
  /**
   * Builds an articulated, unique procedural human character with distinct face,
   * body proportions, hair/hat style, outfit, accessories, and animation action.
   */
  static createPerson(seed = 0, options = {}) {
    const faces = ensureFaceTextures();
    const s = Math.abs(Math.floor(seed));
    const role = options.role || 'civilian'; // 'civilian' | 'student' | 'police' | 'emt' | 'shopper'

    // Diverse realistic body sizes & proportions
    const heightScale = role === 'student'
      ? 0.80 + (s % 4) * 0.045
      : 0.90 + ((s * 7) % 10) * 0.025; // 0.90..1.125
    const widthScale = role === 'police'
      ? 1.06 + (s % 3) * 0.04
      : 0.86 + ((s * 11) % 10) * 0.036; // 0.86..1.18
    const depthScale = 0.88 + ((s * 5) % 6) * 0.05;

    const shirtColor = options.shirtColor !== undefined
      ? options.shirtColor
      : role === 'police' ? 0x1e3a8a
      : role === 'emt' ? 0x059669
      : OUTFIT_COLORS[s % OUTFIT_COLORS.length];

    const pantsColor = role === 'police' ? 0x0f172a : PANTS_COLORS[(s * 3) % PANTS_COLORS.length];
    const shoeColor = SHOE_COLORS[(s * 2) % SHOE_COLORS.length];
    const hairColor = HAIR_COLORS[(s * 5) % HAIR_COLORS.length];
    const faceIdx = s % faces.length;
    const action = options.action || ACTIONS[s % ACTIONS.length];

    const root = new THREE.Group();
    const body = new THREE.Group();
    body.scale.set(widthScale, heightScale, depthScale);
    root.add(body);

    const shirtMat = getMat(`shirt_${shirtColor}`, () => new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 }));
    const pantsMat = getMat(`pants_${pantsColor}`, () => new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 }));
    const shoeMat = getMat(`shoe_${shoeColor}`, () => new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.55 }));
    const hairMat = getMat(`hair_${hairColor}`, () => new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 }));
    const faceMat = getMat(`face_${faceIdx}`, () => new THREE.MeshStandardMaterial({ map: faces[faceIdx], roughness: 0.68 }));
    const skinToneMat = getMat(`skin_${faceIdx % SKIN_TONES.length}`, () => new THREE.MeshStandardMaterial({ color: SKIN_TONES[faceIdx % SKIN_TONES.length], roughness: 0.72 }));

    // Rounded Torso / Jacket + Waist Belt
    const torso = new THREE.Mesh(
      getGeo('p_torso', () => new THREE.CylinderGeometry(0.19, 0.16, 0.56, 8)),
      shirtMat
    );
    torso.position.y = 1.00;
    torso.scale.set(1.15, 1, 0.72);
    body.add(torso);

    const belt = new THREE.Mesh(
      getGeo('p_belt', () => new THREE.BoxGeometry(0.36, 0.06, 0.23)),
      getMat('belt', () => new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 }))
    );
    belt.position.y = 0.74;
    body.add(belt);

    // Neck + Detailed Head with Unique Canvas Face facing +Z
    const neck = new THREE.Mesh(
      getGeo('p_neck', () => new THREE.CylinderGeometry(0.06, 0.07, 0.10, 6)),
      skinToneMat
    );
    neck.position.y = 1.31;
    body.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.46, 0);
    const head = new THREE.Mesh(
      getGeo('p_head', () => {
        const g = new THREE.SphereGeometry(0.145, 12, 10);
        // Align texture u=0.5 squarely toward +Z front!
        g.rotateY(-Math.PI / 2);
        return g;
      }),
      faceMat
    );
    headGroup.add(head);

    // Varied Hair & Hat styles
    const hairStyle = role === 'police' ? 5 : s % 6;
    if (hairStyle === 0) {
      // Short cropped hair cap
      const cap = new THREE.Mesh(getGeo('h_short', () => new THREE.SphereGeometry(0.152, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairMat);
      cap.position.y = 0.015;
      headGroup.add(cap);
    } else if (hairStyle === 1) {
      // Long hair / ponytail
      const top = new THREE.Mesh(getGeo('h_short', () => new THREE.SphereGeometry(0.152, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairMat);
      top.position.y = 0.015;
      headGroup.add(top);
      const back = new THREE.Mesh(getGeo('h_pony', () => new THREE.BoxGeometry(0.22, 0.24, 0.10)), hairMat);
      back.position.set(0, -0.04, -0.13);
      headGroup.add(back);
    } else if (hairStyle === 2) {
      // Curly / afro volume
      const afro = new THREE.Mesh(getGeo('h_afro', () => new THREE.SphereGeometry(0.175, 10, 8)), hairMat);
      afro.position.set(0, 0.05, -0.02);
      headGroup.add(afro);
    } else if (hairStyle === 3) {
      // Baseball cap + brim
      const hatMat = getMat(`hat_${s % 4}`, () => new THREE.MeshStandardMaterial({ color: [0x1d4ed8, 0xdc2626, 0x111827, 0x059669][s % 4], roughness: 0.65 }));
      const dome = new THREE.Mesh(getGeo('h_cap', () => new THREE.CylinderGeometry(0.13, 0.155, 0.09, 10)), hatMat);
      dome.position.y = 0.095;
      headGroup.add(dome);
      const brim = new THREE.Mesh(getGeo('h_brim', () => new THREE.BoxGeometry(0.18, 0.02, 0.14)), hatMat);
      brim.position.set(0, 0.055, 0.15);
      headGroup.add(brim);
    } else if (hairStyle === 4) {
      // Knit beanie
      const beanieMat = getMat(`beanie_${s % 3}`, () => new THREE.MeshStandardMaterial({ color: [0xf59e0b, 0x7c3aed, 0x334155][s % 3], roughness: 0.9 }));
      const beanie = new THREE.Mesh(getGeo('h_beanie', () => new THREE.SphereGeometry(0.156, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), beanieMat);
      beanie.position.y = 0.02;
      headGroup.add(beanie);
    } else {
      // Police peak cap with badge
      const capMat = getMat('pol_cap', () => new THREE.MeshStandardMaterial({ color: 0x0f1e3a, roughness: 0.5 }));
      const crown = new THREE.Mesh(getGeo('h_cap', () => new THREE.CylinderGeometry(0.13, 0.155, 0.09, 10)), capMat);
      crown.position.y = 0.10;
      headGroup.add(crown);
      const visor = new THREE.Mesh(getGeo('h_brim', () => new THREE.BoxGeometry(0.18, 0.02, 0.14)), getMat('visor', () => new THREE.MeshStandardMaterial({ color: 0x090b10 })));
      visor.position.set(0, 0.06, 0.15);
      headGroup.add(visor);
      const badge = new THREE.Mesh(getGeo('badge', () => new THREE.BoxGeometry(0.04, 0.04, 0.02)), getMat('gold', () => new THREE.MeshBasicMaterial({ color: 0xfacc15 })));
      badge.position.set(0, 0.11, 0.155);
      headGroup.add(badge);
    }
    body.add(headGroup);

    // Articulated Arms + Hands
    const armGeo = getGeo('p_arm', () => {
      const g = new THREE.CylinderGeometry(0.052, 0.044, 0.44, 6);
      g.translate(0, -0.20, 0);
      return g;
    });
    const handGeo = getGeo('p_hand', () => new THREE.SphereGeometry(0.046, 6, 6));

    const armL = new THREE.Group();
    armL.position.set(-0.24, 1.22, 0);
    armL.add(new THREE.Mesh(armGeo, shirtMat));
    const handL = new THREE.Mesh(handGeo, skinToneMat);
    handL.position.y = -0.43;
    armL.add(handL);
    body.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.24, 1.22, 0);
    armR.add(new THREE.Mesh(armGeo, shirtMat));
    const handR = new THREE.Mesh(handGeo, skinToneMat);
    handR.position.y = -0.43;
    armR.add(handR);
    body.add(armR);

    // Smartphone prop for 'phone' action
    if (action === 'phone') {
      const phone = new THREE.Mesh(
        getGeo('p_phone', () => new THREE.BoxGeometry(0.06, 0.11, 0.015)),
        getMat('phone_glow', () => new THREE.MeshBasicMaterial({ color: 0x7ae7ff }))
      );
      phone.position.set(0, -0.42, 0.06);
      armR.add(phone);
    }

    // Articulated Legs + Sneakers/Shoes
    const legGeo = getGeo('p_leg', () => {
      const g = new THREE.CylinderGeometry(0.068, 0.056, 0.66, 6);
      g.translate(0, -0.32, 0);
      return g;
    });
    const shoeGeo = getGeo('p_shoe', () => new THREE.BoxGeometry(0.11, 0.075, 0.21));

    const legL = new THREE.Group();
    legL.position.set(-0.10, 0.72, 0);
    legL.add(new THREE.Mesh(legGeo, pantsMat));
    const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
    shoeL.position.set(0, -0.66, 0.045);
    legL.add(shoeL);
    body.add(legL);

    const legR = new THREE.Group();
    legR.position.set(0.10, 0.72, 0);
    legR.add(new THREE.Mesh(legGeo, pantsMat));
    const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
    shoeR.position.set(0, -0.66, 0.045);
    legR.add(shoeR);
    body.add(legR);

    // Backpacks / Shopping bags
    if (options.hasBackpack || role === 'student' || (role === 'civilian' && s % 5 === 0)) {
      const packColor = role === 'student' ? [0xf59e0b, 0x0ea5e9, 0xef4444, 0x22c55e][s % 4] : 0x334155;
      const pack = new THREE.Mesh(
        getGeo('p_pack', () => new THREE.BoxGeometry(0.28, 0.36, 0.14)),
        getMat(`pack_${packColor}`, () => new THREE.MeshStandardMaterial({ color: packColor, roughness: 0.72 }))
      );
      pack.position.set(0, 1.00, -0.17);
      body.add(pack);
    }

    // Rain Umbrella (toggled automatically during rain!)
    const umbColor = UMBRELLA_COLORS[s % UMBRELLA_COLORS.length];
    const umbrella = new THREE.Mesh(
      getGeo('p_umb', () => new THREE.ConeGeometry(0.58, 0.24, 8)),
      getMat(`umb_${umbColor}`, () => new THREE.MeshStandardMaterial({ color: umbColor, roughness: 0.35 }))
    );
    umbrella.position.set(0, 1.88, 0);
    umbrella.visible = !!options.showUmbrella;
    body.add(umbrella);

    return {
      mesh: root,
      body,
      headGroup,
      armL,
      armR,
      legL,
      legR,
      umbrella,
      action,
      phase: (s * 1.13) % (Math.PI * 2)
    };
  }

  /**
   * Drives distinct human animations per action: walk, jog, phone, wave, talk, look.
   */
  static animate(rig, time, moving = true) {
    const t = time + rig.phase;
    const action = rig.action;

    if (action === 'jog' && moving) {
      const s = Math.sin(t * 11.5);
      rig.legL.rotation.x = s * 0.72;
      rig.legR.rotation.x = -s * 0.72;
      rig.armL.rotation.x = -s * 0.85;
      rig.armR.rotation.x = s * 0.85;
      rig.armL.rotation.z = 0;
      rig.armR.rotation.z = 0;
      rig.body.rotation.x = 0.14;
      rig.body.position.y = Math.abs(Math.cos(t * 11.5)) * 0.055;
      rig.headGroup.rotation.y = 0;
    } else if (action === 'phone') {
      const s = moving ? Math.sin(t * 4.5) : 0;
      rig.legL.rotation.x = s * 0.30;
      rig.legR.rotation.x = -s * 0.30;
      rig.armL.rotation.x = -s * 0.20;
      rig.armR.rotation.x = -1.05; // holding glowing phone up in front of chest/face
      rig.armR.rotation.z = -0.22;
      rig.body.rotation.x = 0.06;
      rig.headGroup.rotation.x = 0.24; // looking down at phone!
      rig.headGroup.rotation.y = Math.sin(t * 1.1) * 0.15;
    } else if (action === 'wave') {
      const s = moving ? Math.sin(t * 5.0) : 0;
      rig.legL.rotation.x = s * 0.32;
      rig.legR.rotation.x = -s * 0.32;
      rig.armL.rotation.x = -s * 0.25;
      rig.armR.rotation.x = -2.6; // raised overhead
      rig.armR.rotation.z = -0.35 + Math.sin(t * 7.5) * 0.28; // waving hand!
      rig.body.rotation.x = 0;
      rig.headGroup.rotation.x = 0;
      rig.headGroup.rotation.y = Math.sin(t * 1.8) * 0.35;
    } else if (action === 'talk') {
      const s = moving ? Math.sin(t * 4.2) : 0;
      rig.legL.rotation.x = s * 0.22;
      rig.legR.rotation.x = -s * 0.22;
      rig.armL.rotation.x = -0.65 + Math.sin(t * 4.5) * 0.32;
      rig.armR.rotation.x = -0.75 + Math.cos(t * 5.2) * 0.35;
      rig.armL.rotation.z = 0.18;
      rig.armR.rotation.z = -0.18;
      rig.body.rotation.x = 0;
      rig.headGroup.rotation.x = Math.sin(t * 3.1) * 0.12;
      rig.headGroup.rotation.y = Math.sin(t * 1.9) * 0.32;
    } else if (action === 'look') {
      const s = moving ? Math.sin(t * 6.0) : 0;
      rig.legL.rotation.x = s * 0.42;
      rig.legR.rotation.x = -s * 0.42;
      rig.armL.rotation.x = -s * 0.36;
      rig.armR.rotation.x = s * 0.36;
      rig.armL.rotation.z = 0;
      rig.armR.rotation.z = 0;
      rig.body.rotation.x = 0;
      rig.headGroup.rotation.y = Math.sin(t * 1.5) * 0.62; // admiring neon skyline!
    } else {
      // Natural brisk walk
      const s = moving ? Math.sin(t * 6.8) : 0;
      rig.legL.rotation.x = s * 0.48;
      rig.legR.rotation.x = -s * 0.48;
      rig.armL.rotation.x = -s * 0.42;
      rig.armR.rotation.x = s * 0.42;
      rig.armL.rotation.z = 0;
      rig.armR.rotation.z = 0;
      rig.body.rotation.x = 0;
      rig.body.position.y = moving ? Math.abs(Math.cos(t * 6.8)) * 0.028 : 0;
      rig.headGroup.rotation.x = 0;
      rig.headGroup.rotation.y = 0;
    }
  }
}
