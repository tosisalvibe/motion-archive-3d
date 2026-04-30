import * as THREE from 'three';

/* ═══ DATA ═══ */
const items = [
    { id:1,  cat:'alphabet',   title:'alphabet X', desc:'Letterform motion — X.', file:'alphabet_X.mp4', y:'2025', h:220,s:'42%',l:'62%' },
    { id:2,  cat:'alphabet',   title:'alphabet A', desc:'Letterform motion — A.', file:'alphabet_A.mp4', y:'2025', h:195,s:'35%',l:'58%' },
    { id:3,  cat:'alphabet',   title:'alphabet M', desc:'Letterform motion — M.', file:'alphabet_M.mp4', y:'2025', h:165,s:'32%',l:'55%' },
    { id:4,  cat:'alphabet',   title:'alphabet S', desc:'Letterform motion — S.', file:'alphabet_S.mp4', y:'2025', h:32, s:'45%',l:'60%' },
    { id:5,  cat:'alphabet',   title:'alphabet O', desc:'Letterform motion — O.', file:'alphabet_O.mp4', y:'2025', h:272,s:'28%',l:'58%' },
    { id:6,  cat:'alphabet',   title:'alphabet C', desc:'Letterform motion — C.', file:'alphabet_C.mp4', y:'2025', h:205,s:'18%',l:'50%' },
];

const VISIBLE_COUNT = 6;
const visibleItems = items.slice(0, VISIBLE_COUNT);

/* ═══ THREE.JS SETUP ═══ */
const canvas = document.getElementById('canvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);

// 정면 + 약간 위에서 — 처음 상태
const camera = new THREE.PerspectiveCamera(12, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 10, 55);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

/* ═══ CARDS ═══ */
const CARD_W = 5;
const CARD_H = 5;
const CARD_Y_ROT = -Math.PI / 6;  // -30° 회전 (진짜 3D)
const SPACING = 2;               // 카드 간격 — 좁을수록 더 겹침

const cards = [];
const textureLoader = new THREE.TextureLoader();

visibleItems.forEach((item, i) => {
    const geometry = new THREE.PlaneGeometry(CARD_W, CARD_H);

    // 모든 카드 동일한 흰색 베이스 — 비디오 색상 그대로 표시 (채도 통일)
    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
    });

    // 비디오 텍스처 즉시 생성 + 자동재생 (모든 카드 처음부터 영상 재생)
    const video = document.createElement('video');
    video.src = `assets/videos/${item.file}`;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.autoplay = true;
    video.play().catch(() => {});
    const videoTexture = new THREE.VideoTexture(video);
    videoTexture.colorSpace = THREE.SRGBColorSpace;
    material.map = videoTexture;

    const mesh = new THREE.Mesh(geometry, material);

    // 원래 레이아웃 — X 따라 펼침 + Z 깊이
    const offset = (i - (visibleItems.length - 1) / 2) * SPACING;
    mesh.position.x = -offset;
    mesh.position.y = 0;
    mesh.position.z = offset * 0.6;
    mesh.rotation.y = CARD_Y_ROT;

    scene.add(mesh);

    cards.push({
        item, mesh, material, video, videoTexture,
        basePos: mesh.position.clone(),
        targetPos: mesh.position.clone(),
        targetScale: 1, currentScale: 1,
        targetAlpha: 1, currentAlpha: 1,
        targetRotY: CARD_Y_ROT, currentRotY: CARD_Y_ROT,
        hovered: false,
    });
});

/* ═══ HOVER ═══ 모든 카드 영상 항상 재생 — 호버 시 위치만 변경 */
function setHovered(card, hovered) {
    if (card.hovered === hovered) return;
    card.hovered = hovered;
    if (hovered) {
        card.targetPos.set(card.basePos.x, card.basePos.y + 0.15, card.basePos.z + 0.6);
        card.targetScale = 1.08;
    } else {
        card.targetPos.copy(card.basePos);
        card.targetScale = 1;
    }
}

/* ═══ MOUSE INTERACTION ═══ */
const raycaster = new THREE.Raycaster();
const mouseNDC = new THREE.Vector2();
let hoveredCard = null;
let isDragging = false;
let dragMoved = false;
let dragStartX = 0;
let panStartX = 0;
let panX = 0;
let panTargetX = 0;
let clickAnimating = false;

canvas.addEventListener('mousemove', (e) => {
    if (isDragging) {
        const dx = e.clientX - dragStartX;
        panTargetX = panStartX + dx * 0.005;
        if (Math.abs(dx) > 4) dragMoved = true;
        canvas.style.cursor = 'grabbing';
        return;
    }

    const rect = canvas.getBoundingClientRect();
    mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouseNDC, camera);
    const meshes = cards.filter(c => c.targetAlpha > 0.3).map(c => c.mesh);
    const hits = raycaster.intersectObjects(meshes);
    const hitCard = hits.length > 0 ? cards.find(c => c.mesh === hits[0].object) : null;

    if (hoveredCard !== hitCard) {
        if (hoveredCard) setHovered(hoveredCard, false);
        hoveredCard = hitCard;
        if (hoveredCard) setHovered(hoveredCard, true);
    }

    canvas.style.cursor = hoveredCard ? 'pointer' : 'default';
});

canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    panStartX = panTargetX;
});

window.addEventListener('mouseup', () => {
    isDragging = false;
    canvas.style.cursor = hoveredCard ? 'pointer' : 'default';
});

canvas.addEventListener('mouseleave', () => {
    if (hoveredCard) {
        setHovered(hoveredCard, false);
        hoveredCard = null;
    }
    canvas.style.cursor = 'default';
});

/* ═══ CLICK → DETAIL ═══ */
const detail = document.getElementById('detail');

canvas.addEventListener('click', () => {
    if (dragMoved || clickAnimating || !hoveredCard) return;
    clickAnimating = true;
    const targetCard = hoveredCard;
    const item = targetCard.item;

    // 클릭한 카드 중앙으로 + 회전 0 (정면) + 스케일업
    targetCard.targetPos.set(0, 0, 4);
    targetCard.targetRotY = 0;
    targetCard.targetScale = 1.4;
    cards.forEach(c => { if (c !== targetCard) c.targetAlpha = 0; });

    setTimeout(() => {
        openDetail(item);
        clickAnimating = false;
    }, 500);
});

function openDetail(item) {
    const lVal = parseInt(item.l);
    const bg = `linear-gradient(135deg, hsl(${item.h},${item.s},${item.l}), hsl(${(item.h + 30) % 360},${item.s},${lVal - 12}%))`;
    document.getElementById('detailHero').style.setProperty('--bg', bg);
    document.getElementById('dTitle').textContent = item.title;
    document.getElementById('dDesc').textContent = item.desc;
    document.getElementById('dCat').textContent = item.cat;
    document.getElementById('dYear').textContent = item.y;
    const dl = document.getElementById('dDownload');
    dl.href = `assets/videos/${item.file}`; dl.download = item.file;
    const v = document.getElementById('detailVideo');
    v.src = `assets/videos/${item.file}`; v.play().catch(() => {});
    detail.classList.add('active');
    detail.scrollTop = 0;
}

function closeDetail() {
    detail.classList.remove('active');
    const v = document.getElementById('detailVideo'); v.pause(); v.src = '';
    cards.forEach(c => {
        c.targetPos.copy(c.basePos);
        c.targetScale = 1;
        c.targetAlpha = 1;
        c.targetRotY = CARD_Y_ROT;
        c.hovered = false;
        // 메인 페이지 영상 다시 재생
        if (c.video && c.video.paused) c.video.play().catch(() => {});
    });
    hoveredCard = null;
}

document.getElementById('dBack').addEventListener('click', closeDetail);
document.getElementById('homeLink').addEventListener('click', e => {
    e.preventDefault(); if (detail.classList.contains('active')) closeDetail();
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && detail.classList.contains('active')) closeDetail();
});

/* ═══ FILTER ═══ */
let activeFilter = 'all';
document.querySelectorAll('.sidebar-item').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.sidebar-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.f;
        cards.forEach(c => {
            c.targetAlpha = (activeFilter === 'all' || c.item.cat === activeFilter) ? 1 : 0.07;
        });
    });
});

/* ═══ CLOCK ═══ */
const dateEl = document.getElementById('date');
const timeEl = document.getElementById('time');
const mn = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function tick() {
    const n = new Date();
    dateEl.textContent = `${mn[n.getMonth()]} ${String(n.getDate()).padStart(2,'0')}, ${n.getFullYear()}`;
    timeEl.textContent = [n.getHours(),n.getMinutes(),n.getSeconds()].map(v => String(v).padStart(2,'0')).join(':');
}
tick(); setInterval(tick, 1000);

document.getElementById('total').textContent = visibleItems.length;

/* ═══ RESIZE ═══ */
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
});

/* ═══ ANIMATION LOOP ═══ */
const lerp = (a, b, t) => a + (b - a) * t;
const LERP = 0.18;

function animate() {
    requestAnimationFrame(animate);

    panX = lerp(panX, panTargetX, 0.12);

    cards.forEach(c => {
        c.mesh.position.x = lerp(c.mesh.position.x, c.targetPos.x + panX, LERP);
        c.mesh.position.y = lerp(c.mesh.position.y, c.targetPos.y, LERP);
        c.mesh.position.z = lerp(c.mesh.position.z, c.targetPos.z, LERP);

        c.currentScale = lerp(c.currentScale, c.targetScale, LERP);
        c.mesh.scale.set(c.currentScale, c.currentScale, 1);

        c.currentRotY = lerp(c.currentRotY, c.targetRotY, LERP);
        c.mesh.rotation.y = c.currentRotY;

        c.currentAlpha = lerp(c.currentAlpha, c.targetAlpha, LERP);
        c.material.opacity = c.currentAlpha;
    });

    renderer.render(scene, camera);
}
animate();
