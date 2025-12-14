// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

// 定义树节点类型
export class CodeNode extends vscode.TreeItem {
	constructor(
		public readonly label: string,
		public readonly collapsibleState: vscode.TreeItemCollapsibleState,
		public readonly command?: vscode.Command
	) {
		super(label, collapsibleState);
	}
}

// 插件配置类型
interface ReactCodeViewConfig {
	recognizeDepth: number;
	showArrowFunctions: boolean;
	showFunctionDeclarations: boolean;
	showHooks: boolean;
	showNestedComponents: boolean;
}

// 获取插件配置
function getConfig(): ReactCodeViewConfig {
	const config = vscode.workspace.getConfiguration('reactCodeView');
	return {
		recognizeDepth: config.get<number>('recognizeDepth') || 1,
		showArrowFunctions: config.get<boolean>('showArrowFunctions') || true,
		showFunctionDeclarations: config.get<boolean>('showFunctionDeclarations') || true,
		showHooks: config.get<boolean>('showHooks') || true,
		showNestedComponents: config.get<boolean>('showNestedComponents') || true
	};
}

// 代码解析器，用于分析TSX文件结构
class CodeParser {
	private currentDocument: vscode.TextDocument | undefined;
	private config: ReactCodeViewConfig;

	constructor(private document: vscode.TextDocument) {
		this.currentDocument = document;
		this.config = getConfig();
	}

	// 解析文件，提取代码结构
	public parse(): CodeNode[] {
		const nodes: CodeNode[] = [];
		const text = this.currentDocument?.getText() || '';
		const lines = text.split('\n');

		// 正则表达式模式
		const patterns = {
			arrowFunction: /const\s+([\w$]+)\s*=\s*(async\s+)?\(.*?\)\s*=>\s*{/, // 箭头函数
			functionDeclaration: /function\s+([\w$]+)\s*\(.*?\)\s*{/, // 普通函数
			hook: /use[A-Z]\w+\s*\(/, // React Hooks
			nestedComponent: /const\s+([\w$]+)\s*=\s*\(.*?\)\s*=>\s*</ // 嵌套组件
		};

		lines.forEach((line, lineNumber) => {
			// 检查箭头函数
			if (this.config.showArrowFunctions) {
				const arrowMatch = line.match(patterns.arrowFunction);
				if (arrowMatch) {
					const node = new CodeNode(
						`⏩ ${arrowMatch[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
				}
			}

			// 检查普通函数
			if (this.config.showFunctionDeclarations) {
				const funcMatch = line.match(patterns.functionDeclaration);
				if (funcMatch) {
					const node = new CodeNode(
						`🔧 ${funcMatch[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
				}
			}

			// 检查React Hooks
			if (this.config.showHooks) {
				if (patterns.hook.test(line)) {
					// 提取Hook名称
					const hookMatch = line.match(/(use[A-Z]\w+)\s*\(/);
					if (hookMatch) {
						const node = new CodeNode(
							`🪝 ${hookMatch[1]}`,
							vscode.TreeItemCollapsibleState.None,
							{
								command: 'react-code-view.gotoLine',
								title: 'Go to Line',
								arguments: [lineNumber + 1]
							}
						);
						nodes.push(node);
					}
				}
			}

			// 检查嵌套组件
			if (this.config.showNestedComponents) {
				if (patterns.nestedComponent.test(line)) {
					const componentMatch = line.match(/const\s+([\w$]+)\s*=\s*\(.*?\)\s*=>\s*</);
					if (componentMatch) {
						const node = new CodeNode(
							`🧩 ${componentMatch[1]}`,
							vscode.TreeItemCollapsibleState.None,
							{
								command: 'react-code-view.gotoLine',
								title: 'Go to Line',
								arguments: [lineNumber + 1]
							}
						);
						nodes.push(node);
					}
				}
			}
		});

		return nodes;
	}
}

// 树状视图提供者
class CodeTreeDataProvider implements vscode.TreeDataProvider<CodeNode> {
	private _onDidChangeTreeData: vscode.EventEmitter<CodeNode | undefined | void> = new vscode.EventEmitter<CodeNode | undefined | void>();
	readonly onDidChangeTreeData: vscode.Event<CodeNode | undefined | void> = this._onDidChangeTreeData.event;

	private currentDocument: vscode.TextDocument | undefined;

	constructor() {
		// 监听当前活动编辑器变化
		vscode.window.onDidChangeActiveTextEditor(editor => {
			if (editor && editor.document.languageId === 'typescriptreact') {
				this.currentDocument = editor.document;
				this.refresh();
			}
		});

		// 监听文档内容变化
		vscode.workspace.onDidChangeTextDocument(event => {
			if (event.document === this.currentDocument) {
				this.refresh();
			}
		});

		// 监听配置变化
		vscode.workspace.onDidChangeConfiguration(event => {
			if (event.affectsConfiguration('reactCodeView')) {
				this.refresh();
			}
		});

		// 初始化当前文档
		const activeEditor = vscode.window.activeTextEditor;
		if (activeEditor && activeEditor.document.languageId === 'typescriptreact') {
			this.currentDocument = activeEditor.document;
		}
	}

	// 刷新视图
	public refresh(): void {
		this._onDidChangeTreeData.fire();
	}

	// 获取树节点
	public getTreeItem(element: CodeNode): vscode.TreeItem {
		return element;
	}

	// 获取子节点
	public getChildren(element?: CodeNode): Thenable<CodeNode[]> {
		if (!element) {
			// 根节点，返回解析结果
			if (this.currentDocument) {
				const parser = new CodeParser(this.currentDocument);
				return Promise.resolve(parser.parse());
			}
		}
		return Promise.resolve([]);
	}
}

// 扩展激活函数
export function activate(context: vscode.ExtensionContext) {
	// 创建树状视图提供者
	const treeDataProvider = new CodeTreeDataProvider();
	const treeView = vscode.window.createTreeView('reactCodeView.treeView', {
		treeDataProvider
	});

	// 注册跳转到行命令
	const gotoLineCommand = vscode.commands.registerCommand('react-code-view.gotoLine', (lineNumber: number) => {
		const activeEditor = vscode.window.activeTextEditor;
		if (activeEditor) {
			const position = new vscode.Position(lineNumber - 1, 0);
			const range = new vscode.Range(position, position);
			activeEditor.revealRange(range, vscode.TextEditorRevealType.AtTop);
			activeEditor.selection = new vscode.Selection(position, position);
		}
	});

	// 注册刷新命令
	const refreshCommand = vscode.commands.registerCommand('react-code-view.refresh', () => {
		treeDataProvider.refresh();
	});

	// 订阅命令和视图
	context.subscriptions.push(
		treeView,
		gotoLineCommand,
		refreshCommand
	);
}

// 扩展停用函数
export function deactivate() {}
