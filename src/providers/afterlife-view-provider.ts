import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';

export class AfterlifeViewProvider
    implements vscode.WebviewViewProvider {

    public static readonly viewType = 'mournix.afterlife';

    private view?: vscode.WebviewView;

    constructor(
        private readonly extensionUri: vscode.Uri
    ) {}

    public resolveWebviewView(
        webviewView: vscode.WebviewView
    ): void {
        this.view = webviewView;

        const mediaPath = vscode.Uri.joinPath(
            this.extensionUri,
            'media'
        );

        const assetsPath = vscode.Uri.joinPath(
            this.extensionUri,
            'assets'
        );

        const distPath = vscode.Uri.joinPath(
            this.extensionUri,
            'dist'
        );

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                mediaPath,
                assetsPath,
                distPath
            ]
        };

        webviewView.webview.html = this.getHtml(
            webviewView.webview
        );

        webviewView.onDidChangeVisibility(() => {
            this.sendVisibility();
        });

        webviewView.webview.onDidReceiveMessage(
            (message: { type?: string }) => {
                if (message.type === 'world-ready') {
                    this.sendVisibility();
                }
            }
        );
    }

    private getHtml(webview: vscode.Webview): string {
        const htmlPath = path.join(
            this.extensionUri.fsPath,
            'media',
            'index.html'
        );

        const html = fs.readFileSync(htmlPath, 'utf8');

        const cssUri = webview.asWebviewUri(
            vscode.Uri.joinPath(
                this.extensionUri,
                'media',
                'css',
                'main.css'
            )
        );

        const webviewJsUri = webview.asWebviewUri(
            vscode.Uri.joinPath(
                this.extensionUri,
                'dist',
                'webview.js'
            )
        );

        const backgroundUri = webview.asWebviewUri(
    vscode.Uri.joinPath(
        this.extensionUri,
        'assets',
        'environment',
        'graveyard',
        'background.png'
    )
);

        const walkSheetUri = webview.asWebviewUri(
            vscode.Uri.joinPath(
                this.extensionUri,
                'assets',
                'characters',
                'silent-one',
                'animations',
                'walk-down-sheet.webp'
            )
        );

        const nonce = randomBytes(16).toString('base64');

        const csp = [
            "default-src 'none'",
            `style-src ${webview.cspSource}`,
            `script-src 'nonce-${nonce}'`,
            `img-src ${webview.cspSource} data:`
        ].join('; ');

        return html
    .replace('{{CSP}}', csp)
    .replace('{{CSS_URI}}', cssUri.toString())
    .replace('{{BACKGROUND_URI}}', backgroundUri.toString())
    .replace('{{WALK_SHEET_URI}}', walkSheetUri.toString())
    .replace('{{WEBVIEW_JS_URI}}', webviewJsUri.toString())
    .replace('{{NONCE}}', nonce);
    }

    private sendVisibility(): void {
        if (!this.view) {
            return;
        }

        void this.view.webview.postMessage({
            type: 'visibility',
            visible: this.view.visible
        });
    }
}
