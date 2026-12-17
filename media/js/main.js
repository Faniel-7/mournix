import './world/world.js';

(() => {
    const vscode = acquireVsCodeApi();

    window.addEventListener('message', (event) => {
        const message = event.data;

        if (message.type === 'visibility') {
            document.body.classList.toggle(
                'paused',
                !message.visible
            );

            window.MournixWorld?.setVisible(message.visible);
        }
    });

    vscode.postMessage({
        type: 'world-ready'
    });
})();
