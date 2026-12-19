"use strict";

/*
 * Level builder and navigation graph. A mission plan (missions.js) becomes a tile grid, doors, enemies and objects.
 * Pure data and maths: it runs in the page and in Node (accessibility checks).
 *
 * Geometry: every floor is 5 rows high (4 rows of air, 1 row of slab). Ground slab row = H - 3, floor f slab row = H - 3 - 5 f.
 * Standing node (x, y) = the tile row of the feet: air at (x, y) and (x, y - 1), support below.
 */

const ROWS_ETAGE = 5;

function parseListe(texte) {
    const out = [];
    String(texte || '').trim().split(/\s+/).filter(Boolean).forEach(tok => {
        const m = /^([a-z]+):([0-9.]+)(?:\^(\d+))?(?:\/(\d+))?(?:\/(\d+))?$/.exec(tok);
        if (!m) throw new Error('jeton illisible : ' + tok);
        out.push({ k: m[1], x: parseFloat(m[2]), h: m[3] !== undefined ? parseInt(m[3], 10) : (m[4] !== undefined ? parseInt(m[4], 10) : 0), w: m[5] !== undefined ? parseInt(m[5], 10) : 0, mont: m[3] !== undefined });
    });
    return out;
}

function construireNiveau(mission) {
    const F = mission.etages.length;
    const hasToit = Boolean(mission.toit);
    const nbCols = mission.cols.length;
    const H = ROWS_ETAGE * (F + 1) + 8;
    const sr = (f) => H - 3 - ROWS_ETAGE * f;
    const X = [];
    let W = 1;
    mission.cols.forEach((w, c) => { X[c] = W; W += w + 1; });

    const tiles = new Uint8Array(W * H);
    const bg = new Uint8Array(W * H);          // room index + 1 for air tiles inside a room
    const doorAt = new Int16Array(W * H).fill(-1);
    const idx = (x, y) => y * W + x;
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[idx(x, y)] = v; };
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T_SOL : tiles[idx(x, y)]);

    const cell = (f, c) => (f < F ? (mission.etages[f][c] || null) : (hasToit ? (mission.toit[c] || null) : null));
    const niveauxCell = F + (hasToit ? 1 : 0);

    /* Building envelope: the top row of the solid mass of each column. */
    const topCol = [];
    for (let c = 0; c < nbCols; c++) {
        const ground = cell(0, c);
        topCol[c] = sr(F);
        if (ground && ground.ouvert && !cell(1, c)) topCol[c] = sr(0);
        else if (ground && ground.tall) topCol[c] = sr(0) - 10;
    }
    // columns, then walls take the higher neighbour
    const colTop = new Int16Array(W).fill(H);
    for (let c = 0; c < nbCols; c++) for (let x = X[c]; x < X[c] + mission.cols[c]; x++) colTop[x] = topCol[c];
    for (let c = 0; c <= nbCols; c++) {
        const x = c === 0 ? 0 : X[c - 1] + mission.cols[c - 1];
        const a = c > 0 ? topCol[c - 1] : H, b = c < nbCols ? topCol[c] : H;
        colTop[x] = Math.min(a, b);
    }
    for (let x = 0; x < W; x++) for (let y = colTop[x]; y < H; y++) tiles[idx(x, y)] = T_SOL;

    const rooms = [];
    const roomIndex = {};
    const roomAt = (f, c) => roomIndex[f + ',' + c];

    /* Carve rooms. */
    for (let f = 0; f <= F; f++) {
        for (let c = 0; c < nbCols; c++) {
            const spec = cell(f, c);
            if (!spec) continue;
            const w = mission.cols[c];
            const floorRow = sr(f);
            const roof = f === F && hasToit;
            const top = spec.tall ? floorRow - 9 : floorRow - 4;
            const r = {
                id: rooms.length, f, c, nom: spec.nom, x0: X[c], x1: X[c] + w - 1, w, floorRow, topRow: roof || spec.ouvert ? 0 : top,
                ouvert: Boolean(spec.ouvert) || roof, tall: Boolean(spec.tall), boss: spec.boss || null, spec, roof, objets: [], bloque: new Set()
            };
            rooms.push(r);
            roomIndex[f + ',' + c] = r;
            const carveTop = roof || spec.ouvert ? 0 : top;
            for (let x = r.x0; x <= r.x1; x++) {
                for (let y = carveTop; y < floorRow; y++) { set(x, y, T_AIR); if (!(roof || spec.ouvert)) bg[idx(x, y)] = r.id + 1; }
            }
            if (spec.ouvert && !roof) for (let x = r.x0; x <= r.x1; x++) for (let y = carveTop; y < floorRow; y++) bg[idx(x, y)] = 0;
        }
    }

    /* Walls: doors, windows, arches (the wall between column c-1 and c). */
    const doors = [];
    if (hasToit) {
        // roof edges: a wall at the ends of the building, a parapet above open ground
        for (let c = 0; c < nbCols; c++) {
            if (!cell(F, c)) continue;
            const fl = sr(F);
            const left = X[c] - 1, right = X[c] + mission.cols[c];
            if (!cell(F, c - 1)) for (let y = fl - 1; y >= fl - (c === 0 || (cell(0, c - 1) && !cell(0, c - 1).ouvert) ? 3 : 1); y--) set(left, y, T_SOL);
            if (!cell(F, c + 1)) for (let y = fl - 1; y >= fl - (c === nbCols - 1 ? 3 : 1); y--) set(right, y, T_SOL);
        }
    }
    for (let f = 0; f <= F; f++) {
        for (let c = 1; c < nbCols; c++) {
            const a = cell(f, c - 1), b = cell(f, c);
            if (!a || !b) continue;
            const wx = X[c] - 1;
            const fl = sr(f);
            const roof = f === F && hasToit;
            const p = b.porte || 'm';
            if (roof) {
                // roof level: the wall is a parapet; the ground of the roof is the slab, the wall rises three rows (m), one (l) or nothing (o)
                const wallRows = p === 'm' ? 3 : p === 'l' ? 1 : (p === 'r' || p === 'a' || p === 'b' ? 3 : 0);
                for (let y = fl - 1; y >= fl - wallRows; y--) set(wx, y, T_SOL);
                if (wallRows === 3 && p !== 'm') {
                    for (let y = fl - 1; y >= fl - 2; y--) set(wx, y, T_AIR);
                    const d = { id: doors.length, tx: wx, ty: fl - 2, type: p === 'b' ? 'bois' : p === 'r' ? 'renf' : 'acier', ouverte: false, pv: 0, a: roomAt(f, c - 1).id, b: roomAt(f, c).id, f, c };
                    doors.push(d);
                    set(wx, fl - 3, T_SOL);
                    for (let y = fl - 2; y <= fl - 1; y++) doorAt[idx(wx, y)] = d.id;
                } else if (wallRows === 0) {
                    for (let y = fl - 1; y >= fl - 3; y--) set(wx, y, T_AIR);
                }
                continue;
            }
            if (p === 'o') {
                for (let y = fl - 4; y < fl; y++) set(wx, y, T_AIR);
                // the arch keeps a lintel of one row
                set(wx, fl - 4, T_SOL);
            } else if (p === 'b' || p === 'r' || p === 'a') {
                for (let y = fl - 2; y < fl; y++) set(wx, y, T_AIR);
                const d = { id: doors.length, tx: wx, ty: fl - 2, type: p === 'b' ? 'bois' : p === 'r' ? 'renf' : 'acier', ouverte: false, pv: 0, a: roomAt(f, c - 1).id, b: roomAt(f, c).id, f, c };
                doors.push(d);
                for (let y = fl - 2; y < fl; y++) doorAt[idx(wx, y)] = d.id;
            } else if (p === 'f') {
                set(wx, fl - 3, T_VERRE); set(wx, fl - 2, T_VERRE);
            }
        }
    }

    /*
     * Stairs are not solid: a soldier standing at one end and pressing up (at the foot) or down (at the top) rides the
     * diagonal to the other end. The slab above gets a platform bridge where the heads pass, so the upper floor stays one piece
     * and the lower floor stays walkable from one door to the other.
     */
    const escaliers = [];
    rooms.forEach(r => {
        if (!r.spec.esc) return;
        if (r.w < 10) throw new Error('escalier trop étroit : ' + r.nom);
        const up = roomAt(r.f + 1, r.c);
        if (!up) throw new Error('rien au-dessus de l’escalier : ' + r.nom + ' (' + r.f + ',' + r.c + ')');
        const dir = r.spec.esc;
        const sens = dir === 'r' ? 1 : -1;
        const xb = dir === 'r' ? r.x0 + 1 : r.x1 - 1;
        const xt = xb + sens * 5;
        const cols = [];
        for (let k = -1; k <= 6; k++) cols.push(xb + sens * k);
        for (let k = 2; k <= 4; k++) { set(xb + sens * k, up.floorRow, T_PLAT); up.bloque.add(xb + sens * k); }
        cols.forEach(x => { r.bloque.add(x); up.bloque.add(x); });
        r.escalier = { dir, xb, xt, id: escaliers.length };
        escaliers.push({ id: escaliers.length, room: r.id, haute: up.id, dir, xb, xt, yb: r.floorRow, yt: up.floorRow });
    });

    /* Place a column inside a room, away from stairs. */
    const colonne = (r, frac) => {
        let x = r.x0 + Math.round(Math.max(0, Math.min(1, frac)) * (r.w - 1));
        if (r.bloque.has(x)) {
            for (let d = 1; d < r.w; d++) {
                for (const s of [1, -1]) {
                    const q = x + d * s;
                    if (q >= r.x0 && q <= r.x1 && !r.bloque.has(q)) return q;
                }
            }
        }
        return x;
    };

    /* Platforms, crates, skylights, then objects and enemies. */
    const ennemis = [], objets = [], plateformes = [], barricades = [];
    const maxH = (r) => (r.ouvert || r.tall ? 4 : 2);
    function plateforme(r, xc, h, w) {
        h = Math.max(1, Math.min(maxH(r), h));
        // a first step makes a high platform reachable
        if (h > 2) plateforme(r, xc - Math.ceil(w / 2) - 1, 2, 2);
        const half = Math.floor(w / 2);
        for (let x = xc - half; x < xc - half + w; x++) {
            if (x < r.x0 || x > r.x1) continue;
            if (get(x, r.floorRow - h) === T_AIR) set(x, r.floorRow - h, T_PLAT);
        }
        plateformes.push({ room: r.id, x: xc, h, w });
    }

    rooms.forEach(r => {
        parseListe(r.spec.o).forEach(o => {
            let xc = colonne(r, o.x);
            const hh = o.h || 0;
            if (o.k === 'cai' || o.k === 'bar') xc = Math.max(r.x0 + 3 + (r === roomAt(0, 0) ? 5 : 0), Math.min(r.x1 - 3 - (o.w || 1), xc));
            if (o.k === 'plat') plateforme(r, xc, hh || 2, o.w || 4);
            else if (o.k === 'cai' || o.k === 'bar') {
                const hgt = o.k === 'bar' ? Math.max(1, Math.min(4, hh || 3)) : Math.max(1, Math.min(2, hh || 1));
                const wid = Math.max(1, o.w || (o.k === 'bar' ? 2 : 1));
                for (let i = 0; i < wid; i++) {
                    const x = xc + i;
                    if (x > r.x1 || r.bloque.has(x)) continue;
                    for (let j = 1; j <= hgt; j++) if (get(x, r.floorRow - j) === T_AIR) {
                        set(x, r.floorRow - j, T_CAISSE);
                        if (o.k === 'bar') barricades.push({ x, y: r.floorRow - j });
                    }
                }
            } else if (o.k === 'ver') {
                // skylight: two glass tiles in the roof slab, only above an actual room
                if (r.roof && get(xc, r.floorRow + 1) === T_AIR) { set(xc, r.floorRow, T_VERRE); set(Math.min(r.x1, xc + 1), r.floorRow, T_VERRE); }
            } else {
                const sur = o.h || 0;
                if (o.mont && !o.h) { /* "^0": on the floor */ }
                if (sur > 0 && get(xc, r.floorRow - sur) === T_AIR) plateforme(r, xc, sur, 3);
                objets.push({ k: o.k, x: xc, y: r.floorRow - (sur > 0 ? Math.min(sur, maxH(r)) : 0), room: r.id });
            }
        });
    });

    rooms.forEach(r => {
        parseListe(r.spec.e).forEach(e => {
            const xc = colonne(r, e.x);
            let ys = r.floorRow;
            if (e.k === 'se') {
                const hh = e.h || 2;
                ennemis.push({ k: 'se', x: xc, y: r.floorRow - hh, room: r.id, mural: true });
                return;
            }
            if (e.h > 0) { plateforme(r, xc, e.h, 3); ys = r.floorRow - Math.min(e.h, maxH(r)); }
            ennemis.push({ k: e.k, x: xc, y: ys, room: r.id });
        });
    });

    /* Boss arena and start. */
    const bossRoom = rooms.find(r => r.boss) || null;
    const premiere = roomAt(0, 0);
    const depart = { x: (premiere.x0 + 2) * TS + TS / 2, y: premiere.floorRow * TS };

    /* Checkpoints at the foot of every stair, at the start and in front of the boss. */
    const points = [{ x: depart.x, y: depart.y, room: premiere.id, nom: 'départ' }];
    rooms.forEach(r => {
        if (r.escalier) points.push({ x: r.escalier.xb * TS + TS / 2, y: r.floorRow * TS, room: r.id, nom: r.nom, etage: r.f });
    });
    if (bossRoom) {
        const prev = roomAt(bossRoom.f, bossRoom.c - 1);
        if (prev) points.push({ x: (prev.x1 - 1) * TS, y: prev.floorRow * TS, room: prev.id, nom: 'avant le chef' });
    }

    return {
        id: mission.id, mission, W, H, tiles, bg, doorAt, doors, rooms, X, sr, F, hasToit,
        ennemis, objets, plateformes, barricades, escaliers, depart, bossRoom, points, nbCols
    };
}

/* ---------- Navigation graph ---------- */

function construireNav(N) {
    const { W, H, tiles, doorAt } = N;
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T_SOL : tiles[y * W + x]);
    const bloque = (x, y) => { const t = get(x, y); return t === T_SOL || t === T_VERRE || t === T_CAISSE; };
    const libre = (x, y) => !bloque(x, y);
    const appui = (x, y) => { const t = get(x, y); return t === T_SOL || t === T_PLAT || t === T_CAISSE || t === T_VERRE; };
    const debout = (x, y) => libre(x, y) && libre(x, y - 1) && appui(x, y + 1) && y > 1 && y < H - 1;
    const sortantes = new Map();
    const entrantes = new Map();
    const noeuds = [];
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (debout(x, y)) noeuds.push(y * W + x);
    const ajouter = (a, b, cout, porte) => {
        if (!sortantes.has(a)) sortantes.set(a, []);
        if (!entrantes.has(b)) entrantes.set(b, []);
        const e = { a, b, cout, porte: porte === undefined ? -1 : porte, saut: 0, drop: 0 };
        sortantes.get(a).push(e);
        entrantes.get(b).push(e);
        return e;
    };
    const porteSur = (x, y) => {
        // door covering the body of a soldier standing at (x, y)
        const d1 = doorAt[y * W + x], d2 = doorAt[(y - 1) * W + x];
        return d1 >= 0 ? d1 : d2;
    };
    noeuds.forEach(n => {
        const x = n % W, y = (n - x) / W;
        for (const dx of [-1, 1]) {
            const nx = x + dx;
            if (debout(nx, y)) {
                const p = Math.max(porteSur(x, y), porteSur(nx, y));
                ajouter(n, y * W + nx, p >= 0 ? 4 : 1, p);
            } else if (debout(nx, y - 1) && libre(x, y - 2) && libre(nx, y - 2)) {
                ajouter(n, (y - 1) * W + nx, 1.6, Math.max(porteSur(x, y), porteSur(nx, y - 1)));
            } else if (debout(nx, y + 1) && libre(nx, y) && libre(nx, y - 1)) {
                ajouter(n, (y + 1) * W + nx, 1.3, Math.max(porteSur(x, y), porteSur(nx, y + 1)));
            } else if (libre(nx, y) && libre(nx, y - 1) && !appui(nx, y + 1)) {
                // walk off the edge and fall
                for (let yy = y + 1; yy < Math.min(H - 1, y + 12); yy++) {
                    if (!libre(nx, yy) && !(get(nx, yy) === T_PLAT)) break;
                    if (debout(nx, yy)) { const e = ajouter(n, yy * W + nx, 2 + (yy - y) * 0.2, -1); e.drop = 1; break; }
                }
            }
            // jump two rows up onto a platform or a crate stack
            for (const jdx of [0, dx]) {
                const tx = x + jdx;
                if (jdx === 0 && dx === 1) continue;       // do not repeat the vertical jump
                if (debout(tx, y - 2) && libre(x, y - 2) && libre(x, y - 3) && libre(tx, y - 3)) {
                    const e = ajouter(n, (y - 2) * W + tx, 4, Math.max(porteSur(x, y), porteSur(tx, y - 2)));
                    e.saut = 1;
                }
            }
        }
        // drop through a platform
        if (get(x, y + 1) === T_PLAT) {
            for (let yy = y + 2; yy < Math.min(H - 1, y + 10); yy++) {
                if (debout(x, yy)) { const e = ajouter(n, yy * W + x, 3, -1); e.drop = 2; break; }
                if (bloque(x, yy)) break;
            }
        }
    });
    // stairs: a ride from one end to the other, both ways
    (N.escaliers || []).forEach(s => {
        const bas = (s.yb - 1) * W + s.xb, haut = (s.yt - 1) * W + s.xt;
        if (!sortantes.has(bas) && !entrantes.has(bas)) return;
        const e1 = ajouter(bas, haut, 8, -1); e1.esc = s.id; e1.sens = 1;
        const e2 = ajouter(haut, bas, 8, -1); e2.esc = s.id; e2.sens = -1;
    });
    return { noeuds, sortantes, entrantes };
}

/* Distances from every node to the given targets (reverse Dijkstra). portes: Set-like of doors that may be crossed. */
function champDistances(N, nav, cibles, options) {
    const o = options || {};
    const dist = new Float64Array(N.W * N.H).fill(1e9);
    const tas = [];
    const push = (d, n) => {
        tas.push([d, n]);
        let i = tas.length - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; }
    };
    const pop = () => {
        const top = tas[0], last = tas.pop();
        if (tas.length) {
            tas[0] = last;
            let i = 0;
            for (;;) {
                const l = 2 * i + 1, r = l + 1; let m = i;
                if (l < tas.length && tas[l][0] < tas[m][0]) m = l;
                if (r < tas.length && tas[r][0] < tas[m][0]) m = r;
                if (m === i) break;
                [tas[m], tas[i]] = [tas[i], tas[m]]; i = m;
            }
        }
        return top;
    };
    cibles.forEach(n => { dist[n] = 0; push(0, n); });
    const limite = o.limite || 1e9;
    while (tas.length) {
        const [d, n] = pop();
        if (d > dist[n] || d > limite) continue;
        const ins = nav.entrantes.get(n);
        if (!ins) continue;
        for (const e of ins) {
            if (e.porte >= 0) {
                const door = N.doors[e.porte];
                if (!door.ouverte && !o.portes) continue;
                if (!door.ouverte && o.portes && o.portes !== true && !o.portes(door)) continue;
            }
            const nd = d + e.cout + (e.porte >= 0 && !N.doors[e.porte].ouverte ? 6 : 0);
            if (nd < dist[e.a]) { dist[e.a] = nd; push(nd, e.a); }
        }
    }
    return dist;
}

/* Node under a point in pixels (the standing node of a body whose feet are at (x, y)). */
function noeudDe(N, nav, px, py) {
    const x = Math.floor(px / TS);
    let y = Math.floor((py - 1) / TS);
    for (let k = 0; k < 4; k++) {
        const n = (y + k) * N.W + x;
        if (nav.sortantes.has(n) || nav.entrantes.has(n)) return n;
    }
    for (let k = 1; k < 3; k++) {
        const n = (y - k) * N.W + x;
        if (nav.sortantes.has(n) || nav.entrantes.has(n)) return n;
    }
    return -1;
}

/* Rooms reachable from the start when every door and barricade can be broken. */
function accessibilite(N, nav) {
    const depart = noeudDe(N, nav, N.depart.x, N.depart.y);
    const vus = new Set([depart]);
    const pile = [depart];
    while (pile.length) {
        const n = pile.pop();
        (nav.sortantes.get(n) || []).forEach(e => { if (!vus.has(e.b)) { vus.add(e.b); pile.push(e.b); } });
    }
    const par_salle = new Map();
    N.rooms.forEach(r => par_salle.set(r.id, 0));
    vus.forEach(n => {
        const x = n % N.W, y = (n - x) / N.W;
        const b = N.bg[y * N.W + x];
        if (b) par_salle.set(b - 1, (par_salle.get(b - 1) || 0) + 1);
        else { // open rooms have no background mark: find them by position
            const r = N.rooms.find(q => q.ouvert && x >= q.x0 && x <= q.x1 && y <= q.floorRow && y >= q.floorRow - 12);
            if (r) par_salle.set(r.id, (par_salle.get(r.id) || 0) + 1);
        }
    });
    return { vus, par_salle, depart };
}

if (typeof module !== 'undefined') module.exports = { construireNiveau, construireNav, champDistances, noeudDe, accessibilite };
