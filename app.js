const defaultConfig = {
    configVersion: "2.0",
    dryRun: false,
    rollbackOnError: true,
    skipIfExists: false,
    onlineFolderPattern: "*-Online",
    onlineCountPolicy: "exact",
    attachments: [".zip", ".gz"],
    expectedAttachmentCount: 2,
    compress: {
        enabled: true,
        excludeSelfZip: true
    },
    groups: []
};

let config = JSON.parse(JSON.stringify(defaultConfig));
let initialConfig = JSON.parse(JSON.stringify(defaultConfig));
let hasImportedConfig = false;
let importedConfigName = '';
let currentGroupId = null;

document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();
    await loadConfig();
    renderUI();
    updateJsonPreview();
    
    setupEventListeners();
});

async function loadConfig() {
    try {
        const response = await fetch('config_template.json');
        if (response.ok) {
            const templateConfig = await response.json();
            config = JSON.parse(JSON.stringify({ ...defaultConfig, ...templateConfig }));
            initialConfig = JSON.parse(JSON.stringify(config));
            addLog('success', '模板配置加载成功');
        } else {
            config = JSON.parse(JSON.stringify(defaultConfig));
            initialConfig = JSON.parse(JSON.stringify(defaultConfig));
            addLog('info', '未找到模板配置，使用默认配置');
        }
    } catch (error) {
        config = JSON.parse(JSON.stringify(defaultConfig));
        initialConfig = JSON.parse(JSON.stringify(defaultConfig));
        addLog('info', '无法读取模板配置，使用默认配置');
    }
}

function importConfig(file) {
    addLog('info', `正在导入配置文件: ${file.name}`);
    
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const importedConfig = JSON.parse(e.target.result);
            
            if (!validateConfig(importedConfig)) {
                addLog('error', '配置文件格式无效');
                alert('配置文件格式无效，请检查文件内容');
                return;
            }
            
            if (confirm(`确定要导入配置文件 "${file.name}" 吗？当前配置将被覆盖。`)) {
                config = JSON.parse(JSON.stringify({ ...defaultConfig, ...importedConfig }));
                initialConfig = JSON.parse(JSON.stringify(config));
                hasImportedConfig = true;
                importedConfigName = file.name;
                renderUI();
                updateJsonPreview();
                addLog('success', `配置文件导入成功: ${file.name}`);
            }
        } catch (error) {
            addLog('error', '配置文件解析失败: ' + error.message);
            alert('配置文件解析失败，请检查文件格式');
        }
    };
    
    reader.onerror = () => {
        addLog('error', '配置文件读取失败');
        alert('配置文件读取失败');
    };
    
    reader.readAsText(file, 'UTF-8');
}

function validateConfig(data) {
    if (!data || typeof data !== 'object') return false;
    if (typeof data.dryRun !== 'boolean') return false;
    if (typeof data.rollbackOnError !== 'boolean') return false;
    if (typeof data.skipIfExists !== 'boolean') return false;
    if (typeof data.onlineFolderPattern !== 'string') return false;
    if (!['exact', 'atLeast', 'allowMissing'].includes(data.onlineCountPolicy)) return false;
    if (typeof data.expectedAttachmentCount !== 'number') return false;
    if (!Array.isArray(data.attachments)) return false;
    if (!data.compress || typeof data.compress !== 'object') return false;
    if (typeof data.compress.enabled !== 'boolean') return false;
    if (!Array.isArray(data.groups)) return false;
    
    for (const group of data.groups) {
        if (!group.name || !group.dataFolderKeyword || !group.targetFolderKeyword) return false;
        if (!Array.isArray(group.mapping)) return false;
        if (!Array.isArray(group.ignoreFolders)) return false;
    }
    
    return true;
}

function renderUI() {
    document.getElementById('dryRun').checked = config.dryRun;
    document.getElementById('rollbackOnError').checked = config.rollbackOnError;
    document.getElementById('skipIfExists').checked = config.skipIfExists;
    document.getElementById('onlineFolderPattern').value = config.onlineFolderPattern;
    document.getElementById('onlineCountPolicy').value = config.onlineCountPolicy;
    document.getElementById('expectedAttachmentCount').value = config.expectedAttachmentCount;
    document.getElementById('compress-enabled').checked = config.compress.enabled;
    document.getElementById('compress-exclude').checked = config.compress.excludeSelfZip;
    
    renderAttachments();
    renderGroups();
}

function renderAttachments() {
    const container = document.getElementById('attachment-list');
    container.innerHTML = '';
    
    config.attachments.forEach((ext, index) => {
        const div = document.createElement('div');
        div.className = 'attachment-item flex items-center gap-xs bg-canvas rounded-md px-md py-sm border border-hairline';
        div.innerHTML = `
            <span class="text-body">${ext}</span>
            <button class="remove-attachment text-muted hover:text-error" onclick="removeAttachment(${index})">
                <i data-lucide="x" class="w-4 h-4"></i>
            </button>
        `;
        container.appendChild(div);
    });
    
    lucide.createIcons();
}

function removeAttachment(index) {
    config.attachments.splice(index, 1);
    renderAttachments();
    updateJsonPreview();
}

function renderGroups() {
    const container = document.getElementById('group-list');
    container.innerHTML = '';
    
    config.groups.forEach((group, index) => {
        const card = document.createElement('div');
        card.className = 'group-card';
        card.innerHTML = `
            <div class="group-header" onclick="toggleGroup(${index})">
                <div class="flex items-center gap-md">
                    <i data-lucide="chevron-right" class="w-5 h-5 text-muted transition-transform group-icon"></i>
                    <h3>${group.name}</h3>
                    <span class="badge-pill text-xs">${group.mapping.length} 映射</span>
                </div>
                <div class="group-actions">
                    <button onclick="editGroup(${index})">
                        <i data-lucide="pencil" class="w-4 h-4"></i>
                    </button>
                    <button onclick="deleteGroup(${index})">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
            <div class="group-content">
                <div class="keyword-row">
                    <div class="keyword-item">
                        <div class="keyword-label">数据源关键词</div>
                        <div class="keyword-value">${group.dataFolderKeyword}</div>
                    </div>
                    <div class="keyword-item">
                        <div class="keyword-label">目标目录关键词</div>
                        <div class="keyword-value">${group.targetFolderKeyword}</div>
                    </div>
                </div>
                
                <div class="mapping-section">
                    <div class="section-title">
                        <i data-lucide="arrow-right-left" class="w-4 h-4 text-muted"></i>
                        场景映射规则
                    </div>
                    <div class="mapping-list" id="mapping-list-${index}">
                        ${group.mapping.map((m, i) => `
                            <div class="mapping-item">
                                <span>${m}</span>
                                <button onclick="removeMapping(${index}, ${i})">
                                    <i data-lucide="x" class="w-3 h-3"></i>
                                </button>
                            </div>
                        `).join('')}
                    </div>
                    <div class="add-input-row">
                        <input type="text" placeholder="输入场景名称，如：站着_向前" id="new-mapping-${index}">
                        <button onclick="addMapping(${index})">
                            <i data-lucide="plus" class="w-4 h-4"></i>
                        </button>
                    </div>
                </div>
                
                <div class="ignore-section">
                    <div class="section-title">
                        <i data-lucide="eye-off" class="w-4 h-4 text-muted"></i>
                        忽略目录
                    </div>
                    <div class="ignore-list" id="ignore-list-${index}">
                        ${group.ignoreFolders.map((m, i) => `
                            <div class="ignore-item">
                                <span>${m}</span>
                                <button onclick="removeIgnore(${index}, ${i})">
                                    <i data-lucide="x" class="w-3 h-3"></i>
                                </button>
                            </div>
                        `).join('')}
                    </div>
                    <div class="add-input-row">
                        <input type="text" placeholder="输入忽略关键词，如：睡眠" id="new-ignore-${index}">
                        <button onclick="addIgnore(${index})">
                            <i data-lucide="plus" class="w-4 h-4"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
    
    lucide.createIcons();
}

function toggleGroup(index) {
    const card = document.querySelectorAll('.group-card')[index];
    const content = card.querySelector('.group-content');
    const icon = card.querySelector('.group-icon');
    
    content.classList.toggle('open');
    icon.style.transform = content.classList.contains('open') ? 'rotate(90deg)' : 'rotate(0deg)';
}

function addMapping(groupIndex) {
    const input = document.getElementById(`new-mapping-${groupIndex}`);
    const value = input.value.trim();
    
    if (value) {
        config.groups[groupIndex].mapping.push(value);
        input.value = '';
        renderGroups();
        updateJsonPreview();
        addLog('info', `添加映射: ${value}`);
    }
}

function removeMapping(groupIndex, mappingIndex) {
    const removed = config.groups[groupIndex].mapping.splice(mappingIndex, 1)[0];
    renderGroups();
    updateJsonPreview();
    addLog('info', `移除映射: ${removed}`);
}

function addIgnore(groupIndex) {
    const input = document.getElementById(`new-ignore-${groupIndex}`);
    const value = input.value.trim();
    
    if (value) {
        config.groups[groupIndex].ignoreFolders.push(value);
        input.value = '';
        renderGroups();
        updateJsonPreview();
        addLog('info', `添加忽略: ${value}`);
    }
}

function removeIgnore(groupIndex, ignoreIndex) {
    const removed = config.groups[groupIndex].ignoreFolders.splice(ignoreIndex, 1)[0];
    renderGroups();
    updateJsonPreview();
    addLog('info', `移除忽略: ${removed}`);
}

function editGroup(index) {
    currentGroupId = index;
    const group = config.groups[index];
    
    document.getElementById('group-name').value = group.name;
    document.getElementById('group-data-keyword').value = group.dataFolderKeyword;
    document.getElementById('group-target-keyword').value = group.targetFolderKeyword;
    
    document.getElementById('group-modal').classList.remove('hidden');
}

function deleteGroup(index) {
    if (confirm(`确定要删除分组 "${config.groups[index].name}" 吗？`)) {
        const removed = config.groups.splice(index, 1)[0];
        renderGroups();
        updateJsonPreview();
        addLog('warning', `删除分组: ${removed.name}`);
    }
}

function updateJsonPreview() {
    const preview = document.getElementById('json-preview');
    preview.textContent = JSON.stringify(config, null, 2);
}

function addLog(type, message) {
    const output = document.getElementById('log-output');
    const timestamp = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    
    let colorClass = 'text-on-dark-soft';
    if (type === 'success') colorClass = 'text-success';
    if (type === 'warning') colorClass = 'text-accent-amber';
    if (type === 'error') colorClass = 'text-error';
    if (type === 'info') colorClass = 'text-accent-teal';
    
    const logLine = document.createElement('div');
    logLine.className = `${colorClass} mb-xs`;
    logLine.textContent = `[${timestamp}] ${message}`;
    
    output.appendChild(logLine);
    output.scrollTop = output.scrollHeight;
}

function setupEventListeners() {
    document.getElementById('dryRun').addEventListener('change', (e) => {
        config.dryRun = e.target.checked;
        updateJsonPreview();
        addLog('info', `模拟运行模式: ${e.target.checked ? '开启' : '关闭'}`);
    });
    
    document.getElementById('rollbackOnError').addEventListener('change', (e) => {
        config.rollbackOnError = e.target.checked;
        updateJsonPreview();
        addLog('info', `错误回滚: ${e.target.checked ? '开启' : '关闭'}`);
    });
    
    document.getElementById('skipIfExists').addEventListener('change', (e) => {
        config.skipIfExists = e.target.checked;
        updateJsonPreview();
        addLog('info', `跳过已存在: ${e.target.checked ? '开启' : '关闭'}`);
    });
    
    document.getElementById('onlineFolderPattern').addEventListener('input', (e) => {
        config.onlineFolderPattern = e.target.value;
        updateJsonPreview();
    });
    
    document.getElementById('onlineCountPolicy').addEventListener('change', (e) => {
        config.onlineCountPolicy = e.target.value;
        updateJsonPreview();
        addLog('info', `数量策略: ${e.target.value}`);
    });
    
    document.getElementById('expectedAttachmentCount').addEventListener('input', (e) => {
        const value = parseInt(e.target.value) || 0;
        config.expectedAttachmentCount = value;
        updateJsonPreview();
    });
    
    document.getElementById('compress-enabled').addEventListener('change', (e) => {
        config.compress.enabled = e.target.checked;
        updateJsonPreview();
        addLog('info', `压缩功能: ${e.target.checked ? '开启' : '关闭'}`);
    });
    
    document.getElementById('compress-exclude').addEventListener('change', (e) => {
        config.compress.excludeSelfZip = e.target.checked;
        updateJsonPreview();
    });
    
    document.getElementById('btn-add-attachment').addEventListener('click', () => {
        const input = document.getElementById('new-attachment');
        const value = input.value.trim();
        
        if (value) {
            if (!value.startsWith('.')) {
                input.value = '';
                alert('请输入带点号的扩展名，如 .csv');
                return;
            }
            config.attachments.push(value);
            input.value = '';
            renderAttachments();
            updateJsonPreview();
            addLog('info', `添加附件类型: ${value}`);
        }
    });
    
    document.getElementById('new-attachment').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('btn-add-attachment').click();
        }
    });
    
    document.getElementById('btn-add-group').addEventListener('click', () => {
        currentGroupId = null;
        document.getElementById('group-form').reset();
        document.getElementById('group-modal').classList.remove('hidden');
    });
    
    document.getElementById('group-form').addEventListener('submit', (e) => {
        e.preventDefault();
        
        const name = document.getElementById('group-name').value.trim();
        const dataKeyword = document.getElementById('group-data-keyword').value.trim();
        const targetKeyword = document.getElementById('group-target-keyword').value.trim();
        
        if (!name || !dataKeyword || !targetKeyword) {
            alert('请填写完整信息');
            return;
        }
        
        if (currentGroupId !== null) {
            config.groups[currentGroupId] = {
                ...config.groups[currentGroupId],
                name,
                dataFolderKeyword: dataKeyword,
                targetFolderKeyword: targetKeyword
            };
            addLog('info', `更新分组: ${name}`);
        } else {
            config.groups.push({
                name,
                dataFolderKeyword: dataKeyword,
                targetFolderKeyword: targetKeyword,
                mapping: [],
                ignoreFolders: []
            });
            addLog('success', `添加分组: ${name}`);
        }
        
        document.getElementById('group-modal').classList.add('hidden');
        renderGroups();
        updateJsonPreview();
    });
    
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('group-modal').classList.add('hidden');
        });
    });
    
    document.getElementById('group-modal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('group-modal')) {
            document.getElementById('group-modal').classList.add('hidden');
        }
    });
    
    document.getElementById('btn-import').addEventListener('click', () => {
        document.getElementById('file-import').click();
    });
    
    document.getElementById('file-import').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            importConfig(file);
        }
        e.target.value = '';
    });
    
    document.getElementById('btn-reset').addEventListener('click', () => {
        const resetTarget = hasImportedConfig ? importedConfigName : '默认配置';
        const resetDescription = hasImportedConfig 
            ? `将恢复到导入的配置文件 "${importedConfigName}" 的初始状态`
            : '将恢复到程序默认的初始配置状态';
        
        const confirmMessage = `⚠️ 确认重置配置？\n\n${resetDescription}\n\n所有当前修改（包括新增/删除的分组、修改的配置值等）都将丢失，且无法撤销。\n\n确定要继续吗？`;
        
        if (confirm(confirmMessage)) {
            config = JSON.parse(JSON.stringify(initialConfig));
            renderUI();
            updateJsonPreview();
            addLog('warning', `配置已重置为: ${resetTarget}`);
        }
    });
    
    document.getElementById('btn-save').addEventListener('click', async () => {
        const jsonContent = JSON.stringify(config, null, 2);
        
        try {
            const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'config.json';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            addLog('success', '配置文件已下载');
            
            if (confirm('配置文件已下载，是否立即运行脚本？')) {
                runScript();
            }
        } catch (error) {
            addLog('error', '保存失败: ' + error.message);
        }
    });
    
    document.getElementById('btn-copy').addEventListener('click', () => {
        const jsonContent = JSON.stringify(config, null, 2);
        navigator.clipboard.writeText(jsonContent).then(() => {
            addLog('success', 'JSON 已复制到剪贴板');
        }).catch(() => {
            addLog('error', '复制失败');
        });
    });
    
    document.getElementById('btn-download').addEventListener('click', () => {
        const jsonContent = JSON.stringify(config, null, 2);
        const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'config.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        addLog('success', '配置文件已下载');
    });
    
    document.getElementById('btn-run').addEventListener('click', runScript);
}

function runScript() {
    addLog('info', '正在准备运行脚本...');
    
    const runScriptContent = `@echo off
chcp 65001 >nul

echo ==========================
echo DataPackager
echo ==========================
echo.

powershell -ExecutionPolicy Bypass -File process.ps1

echo.
pause`;
    
    try {
        const blob = new Blob([runScriptContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'run_datapackager.bat';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        addLog('success', '启动脚本已下载: run_datapackager.bat');
        addLog('info', '请双击下载的 run_datapackager.bat 文件来运行脚本');
        addLog('info', '确保将下载的文件放在 Data_Arrange_v3 目录下');
        
        setTimeout(() => {
            alert('启动脚本已下载！\n\n请将 run_datapackager.bat 文件复制到 Data_Arrange_v3 目录下，然后双击运行。');
        }, 500);
    } catch (error) {
        addLog('error', '无法创建启动脚本: ' + error.message);
        addLog('warning', '请手动运行以下命令：');
        addLog('info', '1. 打开 PowerShell');
        addLog('info', '2. 切换到 Data_Arrange_v3 目录');
        addLog('info', '3. 执行: powershell -ExecutionPolicy Bypass -File process.ps1');
    }
}