// SEO Content Rewriter Popup JavaScript
// Version: 2.0.1

document.addEventListener('DOMContentLoaded', function() {
    console.log('Popup loaded');
    
    // DOM元素引用
    const elements = {
        openSidebarBtn: document.getElementById('openSidebarBtn'),
        captureCurrentBtn: document.getElementById('captureCurrentBtn'),
        quickAnalyzeBtn: document.getElementById('quickAnalyzeBtn'),
        openSettingsBtn: document.getElementById('openSettingsBtn'),
        apiWarning: document.getElementById('apiWarning'),
        quickStats: document.getElementById('quickStats'),
        wordsStat: document.getElementById('wordsStat'),
        keywordsStat: document.getElementById('keywordsStat'),
        statusDot: document.getElementById('statusDot'),
        statusText: document.getElementById('statusText')
    };
    
    // 状态
    let currentState = {
        hasApiKey: false,
        currentPageInfo: null,
        contentStats: null
    };
    
    // 初始化
    async function init() {
        // 检查API密钥状态
        await checkApiStatus();
        
        // 获取当前页面信息
        await getCurrentPageInfo();
        
        // 设置事件监听器
        setupEventListeners();
        
        // 更新UI
        updateUI();
    }
    
    // 检查API状态
    async function checkApiStatus() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
            if (response.success && response.data) {
                currentState.hasApiKey = !!response.data.apiKey;
                updateApiWarning();
            }
        } catch (error) {
            console.error('检查API状态失败:', error);
        }
    }
    
    // 获取当前页面信息
    async function getCurrentPageInfo() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab && tab.url && tab.url.startsWith('http')) {
                currentState.currentPageInfo = {
                    url: tab.url,
                    title: tab.title,
                    id: tab.id
                };
                
                // 尝试获取内容统计信息
                try {
                    const response = await chrome.runtime.sendMessage({ 
                        action: 'captureContent' 
                    });
                    
                    if (response.success && response.content) {
                        currentState.contentStats = {
                            words: response.content.wordCount,
                            keywords: 0 // 需要分析才能得到
                        };
                        updateStats();
                    }
                } catch (e) {
                    // 忽略内容获取错误
                    console.log('无法获取内容统计:', e.message);
                }
            }
        } catch (error) {
            console.error('获取页面信息失败:', error);
        }
    }
    
    // 更新UI
    function updateUI() {
        // 更新状态指示器
        updateStatus();
        
        // 更新统计信息显示
        if (currentState.contentStats) {
            elements.quickStats.style.display = 'grid';
        } else {
            elements.quickStats.style.display = 'none';
        }
    }
    
    function updateApiWarning() {
        if (currentState.hasApiKey) {
            elements.apiWarning.style.display = 'none';
        } else {
            elements.apiWarning.style.display = 'flex';
        }
    }
    
    function updateStats() {
        if (currentState.contentStats) {
            elements.wordsStat.textContent = currentState.contentStats.words.toLocaleString();
            elements.keywordsStat.textContent = currentState.contentStats.keywords;
        }
    }
    
    function updateStatus() {
        if (currentState.hasApiKey) {
            elements.statusDot.className = 'status-dot';
            elements.statusText.textContent = 'Ready';
        } else {
            elements.statusDot.className = 'status-dot offline';
            elements.statusText.textContent = 'API Needed';
        }
    }
    
    // 设置事件监听器
    function setupEventListeners() {
        // 打开侧边栏
        elements.openSidebarBtn.addEventListener('click', async () => {
            try {
                await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
                window.close();
            } catch (error) {
                console.error('打开侧边栏失败:', error);
                showError('无法打开侧边栏，请确保已启用侧边栏功能');
            }
        });
        
        // 捕获当前页面
        elements.captureCurrentBtn.addEventListener('click', async () => {
            try {
                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                
                if (tab && tab.url && tab.url.startsWith('http')) {
                    // 发送消息开始捕获
                    await chrome.runtime.sendMessage({ 
                        action: 'captureContent' 
                    });
                    
                    // 打开侧边栏
                    await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
                    window.close();
                } else {
                    showError('无法从当前页面捕获内容');
                }
            } catch (error) {
                console.error('捕获失败:', error);
                showError('捕获内容失败: ' + error.message);
            }
        });
        
        // 快速分析
        elements.quickAnalyzeBtn.addEventListener('click', async () => {
            try {
                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                
                if (tab && tab.url && tab.url.startsWith('http')) {
                    // 捕获内容
                    const captureResponse = await chrome.runtime.sendMessage({ 
                        action: 'captureContent' 
                    });
                    
                    if (captureResponse.success) {
                        // 分析内容
                        const analyzeResponse = await chrome.runtime.sendMessage({
                            action: 'analyzeKeywords',
                            content: captureResponse.content.text
                        });
                        
                        if (analyzeResponse.success) {
                            // 打开侧边栏并切换到分析标签页
                            await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
                            
                            // 这里可以添加代码来通知侧边栏显示分析结果
                            // 由于侧边栏是独立的环境，可能需要通过存储来通信
                            await chrome.storage.local.set({
                                quickAnalysisResult: analyzeResponse.data
                            });
                            
                            window.close();
                        }
                    }
                } else {
                    showError('无法分析当前页面');
                }
            } catch (error) {
                console.error('快速分析失败:', error);
                showError('分析失败: ' + error.message);
            }
        });
        
        // 打开设置
        elements.openSettingsBtn.addEventListener('click', () => {
            chrome.runtime.openOptionsPage();
            window.close();
        });
        
        // 点击API警告
        elements.apiWarning.addEventListener('click', () => {
            chrome.runtime.openOptionsPage();
            window.close();
        });
    }
    
    // 显示错误消息
    function showError(message) {
        alert(`错误: ${message}`);
    }
    
    // 启动初始化
    init();
});