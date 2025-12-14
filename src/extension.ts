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
				// 函数模式
				asyncArrowFunction: /const\s+([\w$]+)\s*=\s*async\s*\(.*?\)\s*=>\s*{/, // 异步箭头函数
				arrowFunction: /const\s+([\w$]+)\s*=\s*(?!async\s*)\(.*?\)\s*=>\s*{/, // 普通箭头函数
				asyncFunctionDeclaration: /async\s+function\s+([\w$]+)\s*\(.*?\)\s*{/, // 异步普通函数
				functionDeclaration: /function\s+([\w$]+)\s*\(.*?\)\s*{/, // 普通函数
				
				// Hook模式
				useState: /const\s+\[(\w+)\s*,.*?\]\s*=\s*useState\(/, // useState Hook
				useCallback: /const\s+(\w+)\s*=\s*useCallback\(/, // useCallback Hook
				useMemo: /const\s+(\w+)\s*=\s*useMemo\(/, // useMemo Hook
				useRef: /const\s+(\w+)\s*=\s*useRef\(/, // useRef Hook
				useEffect: /useEffect\s*\(\s*\([^)]*\)\s*,\s*\[([^\]]*)\]\s*\)/, // useEffect Hook with dependency array
				useEffectNoDep: /useEffect\s*\(\s*\([^)]*\)\s*\)\s*\)/, // useEffect Hook without dependency array
				// 解构赋值Hook
				hookDestructure: /const\s+\{([^}]+)\}\s*=\s*use([A-Z]\w+)\s*\(/, // 解构赋值形式的Hook调用
				otherHook: /use([A-Z]\w+)\s*\(/, // 其他Hooks
				
				// 嵌套组件
				nestedComponent: /const\s+([\w$]+)\s*=\s*\(.*?\)\s*=>\s*</ // 嵌套组件
			};

		lines.forEach((line, lineNumber) => {
			// 检查函数类型
			if (this.config.showArrowFunctions || this.config.showFunctionDeclarations) {
				// 异步箭头函数
				let match = line.match(patterns.asyncArrowFunction);
				if (match && this.config.showArrowFunctions) {
					const node = new CodeNode(
						`⚡ ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// 普通箭头函数
				match = line.match(patterns.arrowFunction);
				if (match && this.config.showArrowFunctions) {
					const node = new CodeNode(
						`⏩ ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// 异步普通函数
				match = line.match(patterns.asyncFunctionDeclaration);
				if (match && this.config.showFunctionDeclarations) {
					const node = new CodeNode(
						`🔄 ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// 普通函数
				match = line.match(patterns.functionDeclaration);
				if (match && this.config.showFunctionDeclarations) {
					const node = new CodeNode(
						`🔧 ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}
			}

			// 检查React Hooks
			if (this.config.showHooks) {
				// 解构赋值Hook
				let match = line.match(patterns.hookDestructure);
				if (match) {
					const hookName = match[2];
					const destructuredVars = match[1].split(',').map(varName => varName.trim());
					destructuredVars.forEach(varName => {
						// 移除可能的别名赋值
						const cleanVarName = varName.split(':')[0].trim();
						const node = new CodeNode(
							`🪝 use${hookName}: ${cleanVarName}`,
							vscode.TreeItemCollapsibleState.None,
							{
								command: 'react-code-view.gotoLine',
								title: 'Go to Line',
								arguments: [lineNumber + 1]
							}
						);
						nodes.push(node);
					});
					return;
				}

				// useState Hook
				match = line.match(patterns.useState);
				if (match) {
					const node = new CodeNode(
						`🪝 useState: ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// useCallback Hook
				match = line.match(patterns.useCallback);
				if (match) {
					const node = new CodeNode(
						`🪝 useCallback: ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// useMemo Hook
				match = line.match(patterns.useMemo);
				if (match) {
					const node = new CodeNode(
						`🪝 useMemo: ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// useRef Hook
				match = line.match(patterns.useRef);
				if (match) {
					const node = new CodeNode(
						`� useRef: ${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// useEffect Hook with dependency array
				match = line.match(patterns.useEffect);
				if (match) {
					const deps = match[1].trim() || '';
					const node = new CodeNode(
						`♻️ useEffect: [${deps}]`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}

				// 修复后的useEffect正则表达式，匹配更广泛的useEffect模式
				const useEffectRegex = /useEffect\s*\(\s*(?:\([^)]*\)|[^,]+)\s*(?:,\s*\[([^\]]*)\])?\s*\)/;
				match = line.match(useEffectRegex);
				if (match) {
					if (match[1] !== undefined) {
						const deps = match[1].trim() || '';
						const node = new CodeNode(
							`♻️ useEffect: [${deps}]`,
							vscode.TreeItemCollapsibleState.None,
							{
								command: 'react-code-view.gotoLine',
								title: 'Go to Line',
								arguments: [lineNumber + 1]
							}
						);
						nodes.push(node);
					} else {
						const node = new CodeNode(
							`♻️ useEffect`,
							vscode.TreeItemCollapsibleState.None,
							{
								command: 'react-code-view.gotoLine',
								title: 'Go to Line',
								arguments: [lineNumber + 1]
							}
						);
						nodes.push(node);
					}
					return;
				}

				// 其他Hooks
				match = line.match(patterns.otherHook);
				if (match) {
					const node = new CodeNode(
						`🪝 use${match[1]}`,
						vscode.TreeItemCollapsibleState.None,
						{
							command: 'react-code-view.gotoLine',
							title: 'Go to Line',
							arguments: [lineNumber + 1]
						}
					);
					nodes.push(node);
					return;
				}
			}

			// 检查嵌套组件
			if (this.config.showNestedComponents) {
				const componentMatch = line.match(patterns.nestedComponent);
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

// 实现跳转后的闪烁提示效果
function flashLine(lineNumber: number) {
	const activeEditor = vscode.window.activeTextEditor;
	if (!activeEditor) return;

	const startPos = new vscode.Position(lineNumber - 1, 0);
	const endPos = new vscode.Position(lineNumber - 1, activeEditor.document.lineAt(lineNumber - 1).text.length);
	const range = new vscode.Range(startPos, endPos);

	// 创建装饰类型
	const flashDecoration = vscode.window.createTextEditorDecorationType({
		backgroundColor: 'rgba(255, 255, 0, 0.5)',
		isWholeLine: true
	});

	// 应用装饰
	activeEditor.setDecorations(flashDecoration, [range]);

	// 1秒后移除装饰
	setTimeout(() => {
		flashDecoration.dispose();
	}, 200);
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
			
			// 添加闪烁提示
			flashLine(lineNumber);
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
