import './world/world.js';

(() => {
    const vscode = acquireVsCodeApi();
    const status = document.getElementById('world-status');

    window.addEventListener('message', (event) => {
        const message = event.data;

        if (message.type === 'visibility') {
            document.body.classList.toggle(
                'paused',
                !message.visible
            );
        }
    });

    vscode.postMessage({
        type: 'world-ready'
    });
})();
