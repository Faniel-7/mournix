
(() => {
    'use strict';

    const WORLD_WIDTH = 1024;
    const WORLD_HEIGHT = 1536;
    const MAX_PIXEL_RATIO = 1.5;

    const canvas = document.getElementById('world-canvas');
    const background = document.getElementById('world-background');

    if (!(canvas instanceof HTMLCanvasElement)) {
        console.error('MOURNIX: Canvas not found.');
        return;
    }

    if (!(background instanceof HTMLImageElement)) {
        console.error('MOURNIX: Background not found.');
        return;
    }

    const ctx = canvas.getContext('2d', {
        alpha: true
    });

    if (!ctx) {
        console.error('MOURNIX: Canvas initialization failed.');
        return;
    }

    let visible = true;
    let resizeObserver = null;

    let viewportWidth = 0;
    let viewportHeight = 0;

    let worldScale = 1;
    let offsetX = 0;
    let offsetY = 0;

    function resize() {
        const rect = canvas.getBoundingClientRect();

        if (rect.width <= 0 || rect.height <= 0) {
            return;
        }

        viewportWidth = rect.width;
        viewportHeight = rect.height;

        const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            MAX_PIXEL_RATIO
        );

        const pixelWidth = Math.round(
            viewportWidth * pixelRatio
        );

        const pixelHeight = Math.round(
            viewportHeight * pixelRatio
        );

        if (
            canvas.width !== pixelWidth ||
            canvas.height !== pixelHeight
        ) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
        }

        // Match the background's object-fit: cover behavior.
        worldScale = Math.max(
            viewportWidth / WORLD_WIDTH,
            viewportHeight / WORLD_HEIGHT
        );

        const displayedWidth = WORLD_WIDTH * worldScale;
        const displayedHeight = WORLD_HEIGHT * worldScale;

        offsetX = (viewportWidth - displayedWidth) / 2;
        offsetY = (viewportHeight - displayedHeight) / 2;

        render();
    }

    function clearCanvas() {
        const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            MAX_PIXEL_RATIO
        );

        ctx.setTransform(1, 0, 0, 1, 0, 0);

        ctx.clearRect(
            0,
            0,
            canvas.width,
            canvas.height
        );

        return pixelRatio;
    }

    function render() {
        if (!visible || viewportWidth <= 0 || viewportHeight <= 0) {
            return;
        }

        const pixelRatio = clearCanvas();

        // From this point, drawing coordinates match the
        // original 1024 × 1536 cemetery artwork.
        ctx.setTransform(
            pixelRatio * worldScale,
            0,
            0,
            pixelRatio * worldScale,
            pixelRatio * offsetX,
            pixelRatio * offsetY
        );

        // Future environment objects and characters
        // will be rendered here.
    }

    function screenToWorld(screenX, screenY) {
        return {
            x: (screenX - offsetX) / worldScale,
            y: (screenY - offsetY) / worldScale
        };
    }

    function setVisible(nextVisible) {
        visible = Boolean(nextVisible);

        if (visible) {
            resize();
        } else {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    function initialize() {
        if (typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(resize);
            resizeObserver.observe(canvas.parentElement);
        }

        window.addEventListener('resize', resize);

        if (background.complete && background.naturalWidth > 0) {
            resize();
        } else {
            background.addEventListener('load', resize, {
                once: true
            });
        }

        background.addEventListener('error', () => {
            console.error(
                'MOURNIX: Cemetery artwork failed to load.'
            );
        });

        console.log('MOURNIX: World renderer initialized.');
    }

    initialize();

    window.MournixWorld = {
        setVisible,
        resize,
        screenToWorld
    };
})();
