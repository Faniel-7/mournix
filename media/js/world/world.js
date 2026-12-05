(() => {
    const WIDTH = 480;
    const HEIGHT = 720;

    const COLS = 12;
    const ROWS = 14;

    const TILE_W = 32;
    const TILE_H = 16;

    const ORIGIN_X = 240;
    const ORIGIN_Y = 170;

    const canvas = document.getElementById('world-canvas');
    const ctx = canvas.getContext('2d', { alpha: false });

    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const blocked = new Set([
        '4,5',
        '4,6'
    ]);

    const paths = new Set([
        '5,10', '5,11', '5,12',
        '6,10', '6,11', '6,12',
        '7,10', '7,11',
        '8,10', '8,11',
        '8,9', '8,8',
        '7,8', '6,8',
        '5,8', '4,8'
    ]);

    const character = {
        col: 8,
        row: 12,
        path: [],
        target: null,
        speed: 2.4,
        facing: 1,
        walkTime: 0,
        idleTime: 0
    };

    let lastFrame = 0;
    let animationFrame = null;
    let wanderTimer = 4;
    let visible = true;
    let running = false;

    function key(col, row) {
        return `${col},${row}`;
    }

    function iso(col, row) {
        return {
            x: ORIGIN_X + (col - row) * TILE_W / 2,
            y: ORIGIN_Y + (col + row) * TILE_H / 2
        };
    }

    function drawDiamond(x, y, color) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + TILE_W / 2, y + TILE_H / 2);
        ctx.lineTo(x, y + TILE_H);
        ctx.lineTo(x - TILE_W / 2, y + TILE_H / 2);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    function drawGround() {
        for (let row = 0; row < ROWS; row++) {
            for (let col = 0; col < COLS; col++) {
                const p = iso(col, row);
                const isPath = paths.has(key(col, row));
                const alternate = (col + row) % 2 === 0;

                let color;

                if (isPath) {
                    color = alternate ? '#303b57' : '#28344e';
                } else {
                    color = alternate ? '#172943' : '#14243b';
                }

                drawDiamond(p.x, p.y, color);

                ctx.strokeStyle = 'rgba(112, 145, 170, 0.10)';
                ctx.lineWidth = 0.6;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
                ctx.lineTo(p.x, p.y + TILE_H);
                ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
                ctx.closePath();
                ctx.stroke();
            }
        }
    }

    function drawTombstone() {
        const p = iso(4, 5);

        ctx.save();
        ctx.translate(p.x, p.y);

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(3, 4, 19, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stone body
        ctx.fillStyle = '#53617a';
        ctx.beginPath();
        ctx.moveTo(-11, -3);
        ctx.lineTo(-11, -30);
        ctx.quadraticCurveTo(-11, -40, 0, -40);
        ctx.quadraticCurveTo(11, -40, 11, -30);
        ctx.lineTo(11, -3);
        ctx.closePath();
        ctx.fill();

        // Side shading
        ctx.fillStyle = '#34425f';
        ctx.fillRect(5, -31, 6, 28);

        // Highlight
        ctx.fillStyle = '#8a9ab0';
        ctx.fillRect(-9, -30, 2, 23);

        // Code inscription
        ctx.fillStyle = '#78c8d4';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('{ }', 0, -19);

        ctx.restore();
    }

    function drawCharacter(time) {
        const p = iso(character.col, character.row);

        const walking = character.path.length > 0;
        const bounce = walking
            ? Math.abs(Math.sin(character.walkTime * 9)) * 2
            : Math.sin(time / 550) * 1;

        ctx.save();
        ctx.translate(p.x, p.y - 9 - bounce);

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(0, 9 + bounce, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Boots
        ctx.fillStyle = '#20283a';
        ctx.fillRect(-6, 1, 5, 8);
        ctx.fillRect(2, 1, 5, 8);

        // Coat
        ctx.fillStyle = '#364b68';
        ctx.fillRect(-8, -11, 16, 14);

        ctx.fillStyle = '#607b9b';
        ctx.fillRect(-7, -10, 3, 11);

        // Hood
        ctx.fillStyle = '#172238';
        ctx.beginPath();
        ctx.arc(0, -13, 8, 0, Math.PI * 2);
        ctx.fill();

        // Face shadow
        ctx.fillStyle = '#91c8d2';
        ctx.fillRect(-3, -14, 2, 2);
        ctx.fillRect(2, -14, 2, 2);

        // Small cyan detail
        ctx.fillStyle = '#55d6e8';
        ctx.fillRect(-1, -8, 2, 3);

        ctx.restore();
    }

    function drawWorld(time) {
        ctx.fillStyle = '#090f20';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Background atmosphere
        const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        gradient.addColorStop(0, '#10152e');
        gradient.addColorStop(0.55, '#142642');
        gradient.addColorStop(1, '#080e1b');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Moon
        ctx.fillStyle = 'rgba(183, 57, 83, 0.12)';
        ctx.beginPath();
        ctx.arc(240, 77, 47, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#a94760';
        ctx.beginPath();
        ctx.arc(240, 77, 31, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#d16a75';
        ctx.fillRect(225, 65, 8, 5);
        ctx.fillRect(247, 88, 9, 4);

        drawGround();

        // Draw objects in world order
        drawTombstone();
        drawCharacter(time);

        // Small atmospheric lights
        const glow = 0.55 + Math.sin(time / 700) * 0.15;

        ctx.fillStyle = `rgba(61, 203, 225, ${glow})`;
        ctx.beginPath();
        ctx.arc(355, 380, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(89, 170, 203, 0.08)';
        ctx.beginPath();
        ctx.ellipse(240, 440, 170, 24, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    function findPath(start, goal) {
        const open = [start];
        const cameFrom = new Map();
        const gScore = new Map([[key(start.col, start.row), 0]]);
        const fScore = new Map([
            [key(start.col, start.row),
                Math.abs(start.col - goal.col) +
                Math.abs(start.row - goal.row)]
        ]);

        const directions = [
            [1, 0], [-1, 0], [0, 1], [0, -1]
        ];

        while (open.length > 0) {
            open.sort((a, b) =>
                (fScore.get(key(a.col, a.row)) ?? Infinity) -
                (fScore.get(key(b.col, b.row)) ?? Infinity)
            );

            const current = open.shift();
            const currentKey = key(current.col, current.row);

            if (current.col === goal.col && current.row === goal.row) {
                const result = [current];
                let cursor = currentKey;

                while (cameFrom.has(cursor)) {
                    const previous = cameFrom.get(cursor);
                    result.unshift(previous);
                    cursor = key(previous.col, previous.row);
                }

                return result.slice(1);
            }

            for (const [dc, dr] of directions) {
                const col = current.col + dc;
                const row = current.row + dr;
                const nextKey = key(col, row);

                if (
                    col < 0 || col >= COLS ||
                    row < 0 || row >= ROWS ||
                    blocked.has(nextKey)
                ) {
                    continue;
                }

                const tentative =
                    (gScore.get(currentKey) ?? Infinity) + 1;

                if (tentative < (gScore.get(nextKey) ?? Infinity)) {
                    cameFrom.set(nextKey, current);
                    gScore.set(nextKey, tentative);

                    fScore.set(
                        nextKey,
                        tentative +
                        Math.abs(col - goal.col) +
                        Math.abs(row - goal.row)
                    );

                    if (!open.some(
                        item => item.col === col && item.row === row
                    )) {
                        open.push({ col, row });
                    }
                }
            }
        }

        return [];
    }

    function moveTo(col, row) {
        if (
            col < 0 || col >= COLS ||
            row < 0 || row >= ROWS ||
            blocked.has(key(col, row))
        ) {
            return;
        }

        const route = findPath(
            { col: Math.round(character.col), row: Math.round(character.row) },
            { col, row }
        );

        if (route.length > 0) {
            character.path = route;
            character.target = route[route.length - 1];
        }
    }

    function updateCharacter(dt) {
        if (character.path.length === 0) {
            return;
        }

        const next = character.path[0];
        const dx = next.col - character.col;
        const dy = next.row - character.row;
        const distance = Math.hypot(dx, dy);
        const step = character.speed * dt;

        if (distance <= step) {
            character.col = next.col;
            character.row = next.row;
            character.path.shift();
        } else {
            character.col += (dx / distance) * step;
            character.row += (dy / distance) * step;
        }

        if (Math.abs(dx) > 0.01) {
            character.facing = Math.sign(dx);
        }

        character.walkTime += dt;
    }

    function chooseWanderDestination() {
        if (character.path.length > 0) {
            return;
        }

        const candidates = [];

        for (let row = 0; row < ROWS; row++) {
            for (let col = 0; col < COLS; col++) {
                if (blocked.has(key(col, row))) {
                    continue;
                }

                const distance =
                    Math.abs(col - character.col) +
                    Math.abs(row - character.row);

                if (distance >= 3 && distance <= 7) {
                    candidates.push({ col, row });
                }
            }
        }

        if (candidates.length > 0) {
            const destination = candidates[
                Math.floor(Math.random() * candidates.length)
            ];

            moveTo(destination.col, destination.row);
        }
    }

    function pointerToTile(event) {
        const rect = canvas.getBoundingClientRect();

        const x = (event.clientX - rect.left) * WIDTH / rect.width;
        const y = (event.clientY - rect.top) * HEIGHT / rect.height;

        const dx = (x - ORIGIN_X) / (TILE_W / 2);
        const dy = (y - ORIGIN_Y) / (TILE_H / 2);

        return {
            col: Math.round((dx + dy) / 2),
            row: Math.round((dy - dx) / 2)
        };
    }

    canvas.addEventListener('click', (event) => {
        const tile = pointerToTile(event);
        moveTo(tile.col, tile.row);
    });

    function frame(timestamp) {
        if (!visible || !running) {
            return;
        }

        if (timestamp - lastFrame < 1000 / 30) {
            animationFrame = requestAnimationFrame(frame);
            return;
        }

        const dt = Math.min((timestamp - lastFrame) / 1000, 0.05);
        lastFrame = timestamp;

        updateCharacter(dt);

        if (character.path.length === 0) {
            wanderTimer -= dt;

            if (wanderTimer <= 0) {
                chooseWanderDestination();
                wanderTimer = 4 + Math.random() * 4;
            }
        }

        drawWorld(timestamp);
        animationFrame = requestAnimationFrame(frame);
    }

    function start() {
        if (running || !visible) {
            return;
        }

        running = true;
        lastFrame = performance.now();
        animationFrame = requestAnimationFrame(frame);
    }

    function stop() {
        running = false;

        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }
    }

    function setVisible(nextVisible) {
        visible = nextVisible;

        if (visible) {
            start();
        } else {
            stop();
        }
    }

    drawWorld(0);
    start();

    window.MournixWorld = {
        setVisible,
        moveTo
    };
})();
