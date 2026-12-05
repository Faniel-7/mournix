import * as vscode from 'vscode';
import { AfterlifeViewProvider } from './providers/afterlife-view-provider';

export function activate(context: vscode.ExtensionContext): void {
    console.log('MOURNIX is entering the afterlife.');

    const provider = new AfterlifeViewProvider(
        context.extensionUri
    );

    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            AfterlifeViewProvider.viewType,
            provider
        )
    );
}

export function deactivate(): void {}
