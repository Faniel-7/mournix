(() => {
    'use strict';

    const WORLD_WIDTH = 1024;
    const WORLD_HEIGHT = 1536;
    const MAX_PIXEL_RATIO = 1.5;

    const FRAME_WIDTH = 336;
    const FRAME_HEIGHT = 378;
    const FRAME_COLUMNS = 4;
    const FRAME_COUNT = 8;
    const WALK_FPS = 8;

    const CHARACTER_WIDTH = 168;
    const CHARACTER_HEIGHT = 189;
    const WALK_SPEED = 64;

    // A click must be this close to an approved route.
    const ROUTE_CLICK_RADIUS = 48;

    // Canonical MOURNIX routes.
    // Coordinates are in the original 1024 x 1536 world.
    // Yellow is the main route. The other three routes
    // connect to it at shared junction coordinates.
    const NAVIGATION_PATHS = {
        main: {
            color: '#E9C51B',
            points: [
                [582, 1490],
                [582, 1410],
                [576, 1320],
                [570, 1260],
                [540, 1200],
                [522, 1150],
                [504, 1098],
                [540, 1050],
                [576, 1020],
                [588, 1014],
                [600, 1014],
                [600, 984],
                [576, 948],
                [540, 912],
                [504, 876],
                [468, 840],
                [432, 804],
                [396, 768],
                [360, 732],
                [336, 696],
                [312, 660],
                [300, 624],
                [294, 588],
                [300, 552],
                [300, 504]
            ]
        },

        cart: {
            color: '#36C96B',
            points: [
                [504, 1098],
                [462, 1086],
                [420, 1074],
                [378, 1062],
                [336, 1050],
                [294, 1038],
                [252, 1032],
                [204, 1032]
            ]
        },

        graveWork: {
            color: '#EF514B',
            points: [
                [588, 1014],
                [606, 996],
                [636, 982],
                [666, 974],
                [696, 978],
                [732, 984]
            ]
        },

        crypt: {
            color: '#258CEB',
            points: [
                [600, 1014],
                [642, 990],
                [684, 966],
                [726, 942],
                [768, 912],
                [810, 882],
                [846, 828]
            ]
        }
    };

    let navigationDebugVisible = false;

    const canvas = document.getElementById('world-canvas');
    const background = document.getElementById('world-background');
    const walkSheet = document.getElementById('silent-one-walk-sheet');
    const message = document.getElementById('world-message');

    if (
        !(canvas instanceof HTMLCanvasElement) ||
        !(background instanceof HTMLImageElement) ||
        !(walkSheet instanceof HTMLImageElement)
    ) {
        console.error('MOURNIX: Required world elements are missing.');
        return;
    }

    const ctx = canvas.getContext('2d', { alpha: true });

    if (!ctx) {
        console.error('MOURNIX: Canvas initialization failed.');
        return;
    }

    let visible = true;
    let animationId = 0;
    let lastTime = 0;
    let walkElapsed = 0;

    let viewportWidth = 0;
    let viewportHeight = 0;
    let worldScale = 1;
    let offsetX = 0;
    let offsetY = 0;

    const character = {
        // Start at the main entrance.
        x: 582,
        feetY: 1490,
        path: [],
        pathIndex: 0,
        moving: false
    };

    function setMessage(text) {
        if (message) message.textContent = text;
    }

    function distance(a, b) {
        return Math.hypot(b.x - a.x, b.y - a.y);
    }

    function point(x, y) {
        return { x, y };
    }

    // --------------------------------------------------
    // Build a connected graph from the approved paths.
    // Shared coordinates become shared graph junctions.
    // --------------------------------------------------

    const graphNodes = [];
    const graphEdges = [];
    const adjacency = new Map();
    const nodeLookup = new Map();
    const routeSegments = [];

    function getNodeId(x, y) {
        const key = `${x},${y}`;

        if (nodeLookup.has(key)) {
            return nodeLookup.get(key);
        }

        const id = graphNodes.length;

        graphNodes.push(point(x, y));
        nodeLookup.set(key, id);
        adjacency.set(id, []);

        return id;
    }

    function addGraphEdge(a, b) {
        if (a === b) return;

        const length = distance(graphNodes[a], graphNodes[b]);

        adjacency.get(a).push({ to: b, cost: length });
        adjacency.get(b).push({ to: a, cost: length });

        graphEdges.push({ a, b, length });
    }

    function buildNavigationGraph() {
        for (const [routeName, route] of Object.entries(NAVIGATION_PATHS)) {
            const points = route.points;

            for (let i = 0; i < points.length - 1; i++) {
                const [x1, y1] = points[i];
                const [x2, y2] = points[i + 1];

                const a = getNodeId(x1, y1);
                const b = getNodeId(x2, y2);

                addGraphEdge(a, b);

                routeSegments.push({
                    routeName,
                    a,
                    b,
                    x1,
                    y1,
                    x2,
                    y2,
                    length: Math.hypot(x2 - x1, y2 - y1)
                });
            }
        }

        console.log(
            'MOURNIX: Navigation graph built.',
            `${graphNodes.length} nodes, ${graphEdges.length} connections.`
        );
    }

    // Find the closest point on any approved route segment.
    function projectOntoRoutes(position) {
        let best = null;

        for (const segment of routeSegments) {
            const dx = segment.x2 - segment.x1;
            const dy = segment.y2 - segment.y1;
            const lengthSquared = dx * dx + dy * dy;

            if (lengthSquared === 0) continue;

            let t = (
                (position.x - segment.x1) * dx +
                (position.y - segment.y1) * dy
            ) / lengthSquared;

            t = Math.max(0, Math.min(1, t));

            const projected = point(
                segment.x1 + t * dx,
                segment.y1 + t * dy
            );

            const separation = distance(position, projected);

            if (!best || separation < best.separation) {
                best = {
                    ...segment,
                    t,
                    position: projected,
                    separation
                };
            }
        }

        return best;
    }

    // --------------------------------------------------
    // Find a route between two positions on the network.
    // Both positions are projected onto approved segments.
    // --------------------------------------------------

    function findRoute(startPosition, targetPosition) {
        const start = projectOntoRoutes(startPosition);
        const target = projectOntoRoutes(targetPosition);

        if (!start || !target) return null;

        if (
            start.separation > ROUTE_CLICK_RADIUS ||
            target.separation > ROUTE_CLICK_RADIUS
        ) {
            return null;
        }

        const startId = graphNodes.length;
        const endId = startId + 1;

        const connections = new Map();

        for (let i = 0; i < graphNodes.length + 2; i++) {
            connections.set(i, []);
        }

        for (const [id, edges] of adjacency) {
            connections.set(id, edges.map(edge => ({ ...edge })));
        }

        function connect(a, b, cost) {
            connections.get(a).push({ to: b, cost });
            connections.get(b).push({ to: a, cost });
        }

        function attachProjection(virtualId, projection) {
            const segmentLength = projection.length;

            connect(
                virtualId,
                projection.a,
                segmentLength * projection.t
            );

            connect(
                virtualId,
                projection.b,
                segmentLength * (1 - projection.t)
            );
        }

        attachProjection(startId, start);
        attachProjection(endId, target);

        // If both projections lie on the same segment,
        // allow the direct route along that segment.
        if (start.a === target.a && start.b === target.b) {
            connect(
                startId,
                endId,
                Math.abs(start.t - target.t) * start.length
            );
        }

        const distances = new Map();
        const previous = new Map();
        const visited = new Set();

        for (const id of connections.keys()) {
            distances.set(id, Infinity);
        }

        distances.set(startId, 0);

        while (visited.size < connections.size) {
            let current = null;
            let smallest = Infinity;

            for (const [id, value] of distances) {
                if (!visited.has(id) && value < smallest) {
                    smallest = value;
                    current = id;
                }
            }

            if (current === null || current === endId) break;

            visited.add(current);

            for (const edge of connections.get(current)) {
                if (visited.has(edge.to)) continue;

                const candidate = smallest + edge.cost;

                if (candidate < distances.get(edge.to)) {
                    distances.set(edge.to, candidate);
                    previous.set(edge.to, current);
                }
            }
        }

        if (!previous.has(endId)) return null;

        const ids = [];
        let current = endId;

        while (current !== undefined) {
            ids.unshift(current);
            if (current === startId) break;
            current = previous.get(current);
        }

        if (ids[0] !== startId) return null;

        const result = [start.position];

        for (const id of ids.slice(1, -1)) {
            result.push(graphNodes[id]);
        }

        result.push(target.position);

        // Remove duplicate points.
        return result.filter((p, index, array) => {
            if (index === 0) return true;
            return distance(p, array[index - 1]) > 0.5;
        });
    }

    // --------------------------------------------------
    // Canvas and rendering.
    // --------------------------------------------------

    function resize() {
        const rect = canvas.getBoundingClientRect();

        if (rect.width <= 0 || rect.height <= 0) return;

        viewportWidth = rect.width;
        viewportHeight = rect.height;

        const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            MAX_PIXEL_RATIO
        );

        const width = Math.round(viewportWidth * pixelRatio);
        const height = Math.round(viewportHeight * pixelRatio);

        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }

        worldScale = Math.max(
            viewportWidth / WORLD_WIDTH,
            viewportHeight / WORLD_HEIGHT
        );

        offsetX = (viewportWidth - WORLD_WIDTH * worldScale) / 2;
        offsetY = (viewportHeight - WORLD_HEIGHT * worldScale) / 2;

        render();
    }

    function clearCanvas() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const ratio = Math.min(
            window.devicePixelRatio || 1,
            MAX_PIXEL_RATIO
        );

        ctx.setTransform(
            ratio * worldScale,
            0,
            0,
            ratio * worldScale,
            ratio * offsetX,
            ratio * offsetY
        );
    }

    function getFrameIndex() {
        if (!character.moving) return 0;

        const frameDuration = 1000 / WALK_FPS;

        return (
            Math.floor(walkElapsed / frameDuration) % FRAME_COUNT
        );
    }

    function drawCharacter() {
        if (!walkSheet.complete || walkSheet.naturalWidth === 0) {
            return;
        }

        const frame = getFrameIndex();
        const sourceX = (frame % FRAME_COLUMNS) * FRAME_WIDTH;
        const sourceY = Math.floor(frame / FRAME_COLUMNS) * FRAME_HEIGHT;

        ctx.drawImage(
            walkSheet,
            sourceX,
            sourceY,
            FRAME_WIDTH,
            FRAME_HEIGHT,
            character.x - CHARACTER_WIDTH / 2,
            character.feetY - CHARACTER_HEIGHT,
            CHARACTER_WIDTH,
            CHARACTER_HEIGHT
        );
    }

    function drawNavigationOverlay() {
        if (!navigationDebugVisible) return;

        ctx.save();

        for (const route of Object.values(NAVIGATION_PATHS)) {
            const points = route.points;

            ctx.beginPath();
            ctx.moveTo(points[0][0], points[0][1]);

            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i][0], points[i][1]);
            }

            ctx.strokeStyle = route.color;
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = 0.88;
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.fillStyle = route.color;

            for (const [x, y] of points) {
                ctx.beginPath();
                ctx.arc(x, y, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }

    function render() {
        if (!visible || viewportWidth <= 0 || viewportHeight <= 0) {
            return;
        }

        clearCanvas();
        drawNavigationOverlay();
        drawCharacter();
    }

    // --------------------------------------------------
    // Route-following movement.
    // --------------------------------------------------

    function update(deltaTime) {
        if (!character.moving) return;

        walkElapsed += deltaTime * 1000;

        let remainingDistance = WALK_SPEED * deltaTime;

        while (
            remainingDistance > 0 &&
            character.pathIndex < character.path.length
        ) {
            const target = character.path[character.pathIndex];

            const dx = target.x - character.x;
            const dy = target.y - character.feetY;
            const remaining = Math.hypot(dx, dy);

            if (remaining <= remainingDistance) {
                character.x = target.x;
                character.feetY = target.y;
                remainingDistance -= remaining;
                character.pathIndex++;
            } else {
                const ratio = remainingDistance / remaining;

                character.x += dx * ratio;
                character.feetY += dy * ratio;

                remainingDistance = 0;
            }
        }

        if (character.pathIndex >= character.path.length) {
            character.moving = false;
            character.path = [];
            character.pathIndex = 0;
            walkElapsed = 0;

            setMessage('The Silent One has reached his destination.');
        }
    }

    function animate(timestamp) {
        if (!visible) {
            animationId = 0;
            return;
        }

        if (!lastTime) lastTime = timestamp;

        const deltaTime = Math.min(
            (timestamp - lastTime) / 1000,
            0.05
        );

        lastTime = timestamp;

        update(deltaTime);
        render();

        if (character.moving) {
            animationId = requestAnimationFrame(animate);
        } else {
            animationId = 0;
            lastTime = 0;
            render();
        }
    }

    function startLoop() {
        if (!visible || animationId) return;

        lastTime = 0;
        animationId = requestAnimationFrame(animate);
    }

    function stopLoop() {
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = 0;
        }

        lastTime = 0;
    }

    function screenToWorld(screenX, screenY) {
        return {
            x: (screenX - offsetX) / worldScale,
            y: (screenY - offsetY) / worldScale
        };
    }

    function handleCanvasClick(event) {
        if (!visible || character.moving) return;

        const rect = canvas.getBoundingClientRect();

        const clickedPoint = screenToWorld(
            event.clientX - rect.left,
            event.clientY - rect.top
        );

        const nearest = projectOntoRoutes(clickedPoint);

        if (
            !nearest ||
            nearest.separation > ROUTE_CLICK_RADIUS
        ) {
            setMessage(
                'That destination is outside the approved cemetery paths.'
            );
            return;
        }

        const route = findRoute(
            point(character.x, character.feetY),
            clickedPoint
        );

        if (!route || route.length < 2) {
            setMessage('No connected route to that destination.');
            return;
        }

        character.path = route;
        character.pathIndex = 1;
        character.moving = true;
        walkElapsed = 0;

        setMessage('The Silent One is following the cemetery path.');

        console.log(
            'MOURNIX: Route selected.',
            `${route.length} waypoints`,
            `destination ${Math.round(nearest.position.x)}, ${Math.round(nearest.position.y)}`
        );

        startLoop();
    }

    function setVisible(nextVisible) {
        visible = Boolean(nextVisible);

        if (visible) {
            resize();

            if (character.moving) {
                startLoop();
            }
        } else {
            stopLoop();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    function initialize() {
        buildNavigationGraph();

        canvas.addEventListener('click', handleCanvasClick);

        window.addEventListener('keydown', event => {
            if (event.key.toLowerCase() !== 'n') return;

            const target = event.target;

            if (
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement ||
                target?.isContentEditable
            ) {
                return;
            }

            navigationDebugVisible = !navigationDebugVisible;
            render();

            setMessage(
                navigationDebugVisible
                    ? 'Navigation debug overlay enabled. Press N to hide.'
                    : 'Navigation debug overlay hidden.'
            );
        });

        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(resize);
            observer.observe(canvas.parentElement);
        }

        window.addEventListener('resize', resize);

        const ready = () => {
            if (
                background.complete &&
                background.naturalWidth > 0 &&
                walkSheet.complete &&
                walkSheet.naturalWidth === FRAME_WIDTH * FRAME_COLUMNS &&
                walkSheet.naturalHeight === FRAME_HEIGHT * 2
            ) {
                resize();

                setMessage(
                    'The Silent One is ready. Click an approved path to move.'
                );

                console.log(
                    'MOURNIX: Route-based movement initialized.'
                );
            }
        };

        background.addEventListener('load', ready);
        walkSheet.addEventListener('load', ready);

        background.addEventListener('error', () => {
            console.error('MOURNIX: Cemetery background failed to load.');
        });

        walkSheet.addEventListener('error', () => {
            console.error('MOURNIX: Silent One walk sheet failed to load.');
            setMessage('Character animation could not be loaded.');
        });

        ready();
    }

    initialize();

    window.MournixWorld = {
        setVisible,
        resize,
        screenToWorld
    };
})();
