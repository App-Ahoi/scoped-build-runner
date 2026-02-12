import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";

let watchTerminal: vscode.Terminal | undefined;
let buildTerminal: vscode.Terminal | undefined;
let statusBarItem: vscode.StatusBarItem;

function findPackageRoot(filePath: string): string | undefined {
  let dir: string;
  try {
    dir = fs.statSync(filePath).isDirectory() ? filePath : path.dirname(filePath);
  } catch {
    dir = path.dirname(filePath);
  }
  const root = path.parse(dir).root;
  while (dir !== root) {
    if (fs.existsSync(path.join(dir, "pubspec.yaml"))) {
      return dir;
    }
    dir = path.dirname(dir);
  }
  return undefined;
}

function getActiveFileUri(uri?: vscode.Uri): vscode.Uri | undefined {
  if (uri) {
    return uri;
  }
  return vscode.window.activeTextEditor?.document.uri;
}

function getDartCommand(): string {
  const config = vscode.workspace.getConfiguration("scopedBuildRunner");
  const useFvm = config.get<boolean>("useFvm", false);
  return useFvm ? "fvm dart" : "dart";
}

function getDeleteConflictingFlag(): string {
  const config = vscode.workspace.getConfiguration("scopedBuildRunner");
  const deleteConflicting = config.get<boolean>("deleteConflictingOutputs", true);
  return deleteConflicting ? "--delete-conflicting-outputs " : "";
}

function updateStatusBar() {
  if (watchTerminal) {
    statusBarItem.text = "$(eye) build_runner";
    statusBarItem.tooltip = "build_runner watch is running — click to stop";
    statusBarItem.command = "scopedBuildRunner.stopWatch";
    statusBarItem.show();
  } else {
    statusBarItem.hide();
  }
}

function findGeneratedFiles(filePath: string): string[] {
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const basename = path.basename(filePath, ext);
  const pattern = new RegExp(`^${escapeRegExp(basename)}\\..*\\.dart$`);

  try {
    return fs.readdirSync(dir)
      .filter(file => pattern.test(file))
      .map(file => path.join(dir, file));
  } catch {
    return [];
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function activate(context: vscode.ExtensionContext) {
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 0);
  context.subscriptions.push(statusBarItem);

  context.subscriptions.push(
    // Run build_runner build for a single file
    vscode.commands.registerCommand("scopedBuildRunner.run", (uri?: vscode.Uri) => {
      const fileUri = getActiveFileUri(uri);
      if (!fileUri) {
        vscode.window.showErrorMessage("No file selected.");
        return;
      }
      const packageRoot = findPackageRoot(fileUri.fsPath);
      if (!packageRoot) {
        vscode.window.showErrorMessage("No pubspec.yaml found for this file.");
        return;
      }

      const dartCmd = getDartCommand();
      const deleteFlag = getDeleteConflictingFlag();
      const isFolder = fs.statSync(fileUri.fsPath).isDirectory();
      const filterPath = isFolder
        ? path.relative(packageRoot, fileUri.fsPath) + "/**"
        : path.relative(packageRoot, fileUri.fsPath).replace(/\.dart$/, ".*.dart");
      if (buildTerminal) {
        buildTerminal.show();
        buildTerminal.sendText("\x03");
        buildTerminal.sendText(
          `cd "${packageRoot}" && ${dartCmd} run build_runner build ${deleteFlag}--build-filter="${filterPath}"`
        );
      } else {
        buildTerminal = vscode.window.createTerminal({ name: "build_runner build", cwd: packageRoot });
        buildTerminal.show();
        buildTerminal.sendText(
          `${dartCmd} run build_runner build ${deleteFlag}--build-filter="${filterPath}"`
        );
      }

      const displayName = isFolder ? path.basename(fileUri.fsPath) + "/" : path.basename(fileUri.fsPath);
      vscode.window.showInformationMessage(`build_runner build started for ${displayName}`);
    }),

    // Watch build_runner for a single file
    vscode.commands.registerCommand("scopedBuildRunner.watch", (uri?: vscode.Uri) => {
      const fileUri = getActiveFileUri(uri);
      if (!fileUri) {
        vscode.window.showErrorMessage("No file selected.");
        return;
      }
      const packageRoot = findPackageRoot(fileUri.fsPath);
      if (!packageRoot) {
        vscode.window.showErrorMessage("No pubspec.yaml found for this file.");
        return;
      }

      const dartCmd = getDartCommand();
      const isFolder = fs.statSync(fileUri.fsPath).isDirectory();
      const filterPath = isFolder
        ? path.relative(packageRoot, fileUri.fsPath) + "/**"
        : path.relative(packageRoot, fileUri.fsPath).replace(/\.dart$/, ".*.dart");

      if (watchTerminal) {
        watchTerminal.show();
        watchTerminal.sendText("\x03");
        watchTerminal.sendText(
          `cd "${packageRoot}" && ${dartCmd} run build_runner watch --build-filter="${filterPath}"`
        );
      } else {
        watchTerminal = vscode.window.createTerminal({ name: "build_runner watch", cwd: packageRoot });
        watchTerminal.show();
        watchTerminal.sendText(
          `${dartCmd} run build_runner watch --build-filter="${filterPath}"`
        );
      }

      updateStatusBar();
      const displayName = isFolder ? path.basename(fileUri.fsPath) + "/" : path.basename(fileUri.fsPath);
      vscode.window.showInformationMessage(`build_runner watch started for ${displayName}`);
    }),

    // Run build_runner build for the full project
    vscode.commands.registerCommand("scopedBuildRunner.runAll", () => {
      const fileUri = getActiveFileUri();
      if (!fileUri) {
        vscode.window.showErrorMessage("No file open to determine project root.");
        return;
      }
      const packageRoot = findPackageRoot(fileUri.fsPath);
      if (!packageRoot) {
        vscode.window.showErrorMessage("No pubspec.yaml found for this file.");
        return;
      }

      const dartCmd = getDartCommand();
      const deleteFlag = getDeleteConflictingFlag();
      if (buildTerminal) {
        buildTerminal.show();
        buildTerminal.sendText("\x03");
        buildTerminal.sendText(
          `cd "${packageRoot}" && ${dartCmd} run build_runner build ${deleteFlag}`.trimEnd()
        );
      } else {
        buildTerminal = vscode.window.createTerminal({ name: "build_runner build", cwd: packageRoot });
        buildTerminal.show();
        buildTerminal.sendText(`${dartCmd} run build_runner build ${deleteFlag}`.trimEnd());
      }

      vscode.window.showInformationMessage("build_runner build started for full project");
    }),

    // Go to generated part file
    vscode.commands.registerCommand("scopedBuildRunner.goToPartFile", (uri?: vscode.Uri) => {
      const fileUri = getActiveFileUri(uri);
      if (!fileUri) {
        vscode.window.showErrorMessage("No file selected.");
        return;
      }

      const generatedFiles = findGeneratedFiles(fileUri.fsPath);

      if (generatedFiles.length === 0) {
        vscode.window.showInformationMessage("No generated part files found.");
        return;
      }

      if (generatedFiles.length === 1) {
        vscode.window.showTextDocument(vscode.Uri.file(generatedFiles[0]));
        return;
      }

      const items = generatedFiles.map(f => ({
        label: path.basename(f),
        description: path.dirname(f),
        filePath: f,
      }));

      vscode.window.showQuickPick(items, { placeHolder: "Select a generated file to open" }).then(selected => {
        if (selected) {
          vscode.window.showTextDocument(vscode.Uri.file(selected.filePath));
        }
      });
    }),

    // Delete generated files
    vscode.commands.registerCommand("scopedBuildRunner.deleteGenerated", (uri?: vscode.Uri) => {
      const fileUri = getActiveFileUri(uri);
      if (!fileUri) {
        vscode.window.showErrorMessage("No file selected.");
        return;
      }

      const generatedFiles = findGeneratedFiles(fileUri.fsPath);

      if (generatedFiles.length === 0) {
        vscode.window.showInformationMessage("No generated part files found.");
        return;
      }

      const fileNames = generatedFiles.map(f => path.basename(f)).join(", ");
      vscode.window.showWarningMessage(
        `Delete generated files: ${fileNames}?`,
        { modal: true },
        "Delete"
      ).then(choice => {
        if (choice === "Delete") {
          for (const file of generatedFiles) {
            try {
              fs.unlinkSync(file);
            } catch {
              vscode.window.showErrorMessage(`Failed to delete ${path.basename(file)}`);
            }
          }
          vscode.window.showInformationMessage(`Deleted ${generatedFiles.length} generated file(s).`);
        }
      });
    }),

    // Stop watch (used by status bar click)
    vscode.commands.registerCommand("scopedBuildRunner.stopWatch", () => {
      if (watchTerminal) {
        watchTerminal.sendText("\x03");
        watchTerminal.dispose();
        watchTerminal = undefined;
        updateStatusBar();
        vscode.window.showInformationMessage("build_runner watch stopped");
      }
    }),

    // Track terminal close to update watch state
    vscode.window.onDidCloseTerminal((terminal) => {
      if (terminal === watchTerminal) {
        watchTerminal = undefined;
        updateStatusBar();
      }
      if (terminal === buildTerminal) {
        buildTerminal = undefined;
      }
    })
  );
}

export function deactivate() {}
