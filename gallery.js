/* ═══ DATA ═══ — 갤러리 전용 영상 목록 (3D 페이지와 별개)
   배치 순서로 row-major 흐름. Tansirion 01은 가로 영상이라 자동 span 2. */
const items = [
    { id:7, cat:'alphabet', title:'Full', desc:'Letterform motion — full set.', file:'alphabet_full.mp4', y:'2025' },
    { id:5, cat:'alphabet', title:'O', desc:'Letterform motion — O.', file:'alphabet_O.mp4', y:'2025' },
    { id:8, cat:'transition', title:'Tansirion 01', desc:'Transition study — 01.', file:'tansirion01.mp4', y:'2025' },
    { id:6, cat:'alphabet', title:'C', desc:'Letterform motion — C.', file:'alphabet_C.mp4', y:'2025' },
    { id:4, cat:'alphabet', title:'S', desc:'Letterform motion — S.', file:'alphabet_S.mp4', y:'2025' },
    { id:3, cat:'alphabet', title:'M', desc:'Letterform motion — M.', file:'alphabet_M.mp4', y:'2025' },
    { id:2, cat:'alphabet', title:'A', desc:'Letterform motion — A.', file:'alphabet_A.mp4', y:'2025' },
    { id:1, cat:'alphabet', title:'X', desc:'Letterform motion — X.', file:'alphabet_X.mp4', y:'2025' },
];

const grid = document.getElementById('grid');
const section = document.querySelector('.work-section');

const tilePairs = []; // {tile, video} — masonry 계산용

items.forEach(item => {
    const tile = document.createElement('article');
    tile.className = 'tile';
    tile.innerHTML = `
        <div class="tile-media">
            <video
                src="assets/videos/${item.file}"
                muted loop playsinline autoplay
                preload="auto"></video>
        </div>
        <div class="tile-meta">
            <h2 class="tile-title">${item.title}</h2>
            <span class="tile-cat">${item.cat} · ${item.y}</span>
        </div>
        <p class="tile-desc">${item.desc}</p>
    `;
    grid.appendChild(tile);

    const media = tile.querySelector('.tile-media');
    const video = tile.querySelector('video');
    const applyRatio = () => {
        if (video.videoWidth && video.videoHeight) {
            media.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
        }
    };
    video.addEventListener('loadedmetadata', applyRatio);
    if (video.readyState >= 1) applyRatio();

    tilePairs.push({ tile, video });
});

/* ═══ MASONRY LAYOUT ═══
   row-major 순서로 좌→우 채우고, 각 카드는 위 카드 바로 아래에 붙음.
   이 두 값(--gap-col, --gap-row)은 cqi 단위인데 JS에서 동일한 % 비율로 재현. */
const GAP_COL_PCT = 0.022; // 2.2cqi → 컨테이너 폭의 2.2%
const GAP_ROW_PCT = 0.04;  // 4cqi   → 컨테이너 폭의 4%

function getColumnCount() {
    const w = window.innerWidth;
    if (w <= 480) return 1;       // 30em
    if (w <= 900) return 2;       // 56.25em
    if (w <= 1200) return 3;      // 75em
    return 4;
}

/* 카드의 컬럼 점유 수 결정 — 가로 영상(가로:세로 > 1.2)은 2컬럼 차지 */
function getTileSpan(video, cols) {
    if (!video.videoWidth || !video.videoHeight) return 1;
    const ratio = video.videoWidth / video.videoHeight;
    if (ratio > 1.2 && cols >= 2) return 2;
    return 1;
}

function layoutMasonry() {
    if (!tilePairs.length || !section) return;

    const cols = getColumnCount();
    const sectionW = section.clientWidth;
    const colGap = sectionW * GAP_COL_PCT;
    const rowGap = sectionW * GAP_ROW_PCT;
    const gridW = grid.clientWidth;
    const colW = (gridW - colGap * (cols - 1)) / cols;

    // 1) 각 타일 폭 설정 (span 반영)
    const spans = tilePairs.map(({ video }) => getTileSpan(video, cols));
    tilePairs.forEach(({ tile }, i) => {
        const span = spans[i];
        const w = span * colW + (span - 1) * colGap;
        tile.style.width = `${w}px`;
    });

    // 2) row-major 배치 — span 고려해 다음 컬럼 위치 결정
    const colHeights = new Array(cols).fill(0);
    let cursor = 0; // 현재 채우려는 컬럼 인덱스

    tilePairs.forEach(({ tile }, i) => {
        const span = spans[i];

        // 현재 행에서 span개 칸이 안 들어가면 다음 행으로
        if (cursor % cols + span > cols) {
            cursor = Math.ceil(cursor / cols) * cols;
        }
        const col = cursor % cols;

        // span 컬럼들 중 가장 높은 y에서 시작 (전부 가려야 함)
        let y = 0;
        for (let c = col; c < col + span; c++) {
            if (colHeights[c] > y) y = colHeights[c];
        }
        const x = col * (colW + colGap);
        tile.style.left = `${x}px`;
        tile.style.top = `${y}px`;

        const tileBottom = y + tile.offsetHeight + rowGap;
        for (let c = col; c < col + span; c++) {
            colHeights[c] = tileBottom;
        }
        cursor += span;
    });

    grid.style.height = `${Math.max(...colHeights) - rowGap}px`;
    grid.classList.add('layouted');
}

/* 모든 영상 메타데이터 로드 후 첫 레이아웃 */
const metaReady = tilePairs.map(({ video }) =>
    new Promise(resolve => {
        if (video.readyState >= 1) return resolve();
        const done = () => resolve();
        video.addEventListener('loadedmetadata', done, { once: true });
        video.addEventListener('error', done, { once: true });
        // 안전망: 3초 후엔 강제로 진행
        setTimeout(done, 3000);
    })
);
Promise.all(metaReady).then(() => requestAnimationFrame(layoutMasonry));

/* 리사이즈 시 재계산 (debounce) */
let resizeTimer = null;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layoutMasonry, 120);
});

/* 탭이 백그라운드일 때 영상 정지 (배터리/CPU 절약) */
document.addEventListener('visibilitychange', () => {
    const videos = document.querySelectorAll('.tile-media video');
    videos.forEach(v => {
        if (document.hidden) v.pause();
        else v.play().catch(() => {});
    });
});

/* 헤더 시계 — 3D 페이지와 동일 */
const dateEl = document.getElementById('date');
const timeEl = document.getElementById('time');
const mn = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function tick() {
    const n = new Date();
    if (dateEl) dateEl.textContent = `${mn[n.getMonth()]} ${String(n.getDate()).padStart(2,'0')}, ${n.getFullYear()}`;
    if (timeEl) timeEl.textContent = [n.getHours(),n.getMinutes(),n.getSeconds()].map(v => String(v).padStart(2,'0')).join(':');
}
tick(); setInterval(tick, 1000);
