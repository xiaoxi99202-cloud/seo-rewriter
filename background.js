// SEO Content Rewriter Background Service Worker
// Version: 2.0.2 - 支持完整文章提取

console.log('SEO Content Rewriter background script loaded');

// ==================== 全局状态和配置 ====================
const CONFIG = {
    apiEndpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    defaultModel: 'qwen-max',
    maxTokens: 4000,
    timeout: 120000, // 120秒超时
    maxArticleLength: 15000 // 最大文章长度
};

let activeRequests = new Map(); // 存储活跃的请求

// ==================== 安装和初始化 ====================
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
    console.log(`SEO Rewriter installed (reason: ${reason})`);
    
    // 初始化默认设置
    await chrome.storage.local.set({
        apiKey: '',
        autoCapture: true,
        defaultTone: 'professional',
        targetPlatform: 'wordpress',
        version: '2.0.2',
        lastUsed: new Date().toISOString(),
        totalUses: 0,
        firstInstall: new Date().toISOString()
    });
    
    // 启用侧边栏
    try {
        await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
        console.log('Side panel behavior set successfully');
    } catch (error) {
        console.error('Failed to set side panel behavior:', error);
    }
    
    // 创建右键菜单
    createContextMenu();
    
    console.log('Extension initialization complete');
});

// 创建右键菜单
function createContextMenu() {
    chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({
            id: 'seo-rewrite-page',
            title: 'SEO重写此页面',
            contexts: ['page']
        });
        
        chrome.contextMenus.create({
            id: 'seo-rewrite-selection',
            title: 'SEO重写选中内容',
            contexts: ['selection']
        });
        
        chrome.contextMenus.create({
            id: 'seo-analyze-page',
            title: '分析页面关键词',
            contexts: ['page']
        });
    });
}

// 处理右键菜单点击
chrome.contextMenus.onClicked.addListener((info, tab) => {
    switch (info.menuItemId) {
        case 'seo-rewrite-page':
            handleContextMenuRewrite(tab);
            break;
        case 'seo-rewrite-selection':
            handleContextMenuSelection(info, tab);
            break;
        case 'seo-analyze-page':
            handleContextMenuAnalyze(tab);
            break;
    }
});

// ==================== 处理扩展图标点击 ====================
chrome.action.onClicked.addListener(async (tab) => {
    console.log('Extension icon clicked on tab:', tab.id);
    
    try {
        // 确保侧边栏已启用
        await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
        
        // 打开侧边栏
        await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
        console.log('Side panel opened');
        
        // 发送通知到侧边栏
        try {
            await chrome.tabs.sendMessage(tab.id, { 
                action: 'showNotification', 
                message: 'SEO重写工具已打开，请使用侧边栏进行内容捕获和分析。'
            });
        } catch (e) {
            // 忽略发送错误
        }
        
    } catch (error) {
        console.error('Failed to open side panel:', error);
        
        // 尝试备用方法
        try {
            await chrome.tabs.sendMessage(tab.id, { 
                action: 'showNotification', 
                message: '请点击浏览器工具栏中的扩展图标，或使用快捷键 Ctrl+Shift+S 打开侧边栏。' 
            });
        } catch (e) {
            console.error('Cannot send message to tab:', e);
        }
    }
});

// ==================== 消息处理器 ====================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Background received message:', request.action, 'from:', sender.tab?.id);
    
    // 为每个请求创建唯一ID
    const requestId = generateRequestId();
    activeRequests.set(requestId, { sendResponse });
    
    // 设置超时
    const timeoutId = setTimeout(() => {
        if (activeRequests.has(requestId)) {
            const req = activeRequests.get(requestId);
            req.sendResponse({ 
                success: false, 
                error: 'Request timeout (120 seconds)' 
            });
            activeRequests.delete(requestId);
        }
    }, CONFIG.timeout);
    
    // 异步处理消息
    const handleMessage = async () => {
        try {
            let result;
            
            switch (request.action) {
                case 'ping':
                    result = await handlePing();
                    break;
                    
                case 'captureContent':
                    result = await handleCaptureContent(sender.tab?.id);
                    break;
                    
                case 'getFullArticle':
                    result = await handleGetFullArticle(sender.tab?.id);
                    break;
                    
                case 'analyzeKeywords':
                    result = await handleAnalyzeKeywords(request.content);
                    break;
                    
                case 'rewriteContent':
                    result = await handleRewriteContent(request);
                    break;
                    
                case 'getCurrentTab':
                    result = await handleGetCurrentTab();
                    break;
                    
                case 'saveSettings':
                    result = await handleSaveSettings(request.settings);
                    break;
                    
                case 'getSettings':
                    result = await handleGetSettings();
                    break;
                    
                case 'openSidePanel':
                    await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
                    result = { success: true };
                    break;
                    
                case 'testApiConnection':
                    result = await handleTestApiConnection(request.apiKey);
                    break;
                    
                case 'extractContentFromUrl':
                    result = await handleExtractContentFromUrl(request.url);
                    break;
                    
                default:
                    throw new Error(`Unknown action: ${request.action}`);
            }
            
            // 更新使用统计
            if (request.action === 'rewriteContent' && result.success) {
                await updateUsageStats();
            }
            
            return result;
            
        } catch (error) {
            console.error(`Error handling action ${request.action}:`, error);
            return { 
                success: false, 
                error: error.message || 'Unknown error occurred',
                stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
            };
        }
    };
    
    // 处理消息并发送响应
    handleMessage().then(result => {
        clearTimeout(timeoutId);
        
        if (activeRequests.has(requestId)) {
            const req = activeRequests.get(requestId);
            req.sendResponse(result);
            activeRequests.delete(requestId);
        }
    }).catch(error => {
        clearTimeout(timeoutId);
        console.error('Message handler failed:', error);
        
        if (activeRequests.has(requestId)) {
            const req = activeRequests.get(requestId);
            req.sendResponse({ 
                success: false, 
                error: 'Internal server error: ' + error.message 
            });
            activeRequests.delete(requestId);
        }
    });
    
    // 返回true表示将异步发送响应
    return true;
});

// ==================== 核心功能处理器 ====================

// 1. Ping测试
async function handlePing() {
    return {
        success: true,
        message: 'Background service is running',
        timestamp: new Date().toISOString(),
        version: '2.0.2'
    };
}

// 2. 捕获页面内容
async function handleCaptureContent(tabId) {
    try {
        let targetTabId = tabId;
        
        // 如果没有提供tabId，获取当前活动标签页
        if (!targetTabId) {
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!activeTab || !activeTab.id) {
                throw new Error('No active tab found');
            }
            targetTabId = activeTab.id;
        }
        
        const tab = await chrome.tabs.get(targetTabId);
        
        if (!tab.url || !tab.url.startsWith('http')) {
            throw new Error('Cannot capture content from this page (invalid URL)');
        }
        
        console.log('Capturing content from tab:', targetTabId, tab.url);
        
        // 执行内容脚本
        const results = await chrome.scripting.executeScript({
            target: { tabId: targetTabId },
            func: extractPageContent,
            world: 'MAIN'
        });
        
        if (!results || !results[0] || !results[0].result) {
            throw new Error('Failed to execute content extraction script');
        }
        
        const content = results[0].result;
        
        // 验证内容
        if (!content.text || content.text.trim().length < 50) {
            throw new Error('Content is too short or empty. Please make sure you are on a content-rich page.');
        }
        
        console.log('Content captured successfully:', {
            url: content.url,
            wordCount: content.wordCount,
            platform: content.platform
        });
        
        return {
            success: true,
            content: content
        };
        
    } catch (error) {
        console.error('Capture content error:', error);
        throw error;
    }
}

// 3. 获取完整文章
async function handleGetFullArticle(tabId) {
    try {
        let targetTabId = tabId;
        
        // 如果没有提供tabId，获取当前活动标签页
        if (!targetTabId) {
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!activeTab || !activeTab.id) {
                throw new Error('No active tab found');
            }
            targetTabId = activeTab.id;
        }
        
        const tab = await chrome.tabs.get(targetTabId);
        
        if (!tab.url || !tab.url.startsWith('http')) {
            throw new Error('Cannot extract content from this page (invalid URL)');
        }
        
        console.log('Getting full article from tab:', targetTabId, tab.url);
        
        // 注入完整文章提取脚本
        try {
            await chrome.scripting.executeScript({
                target: { tabId: targetTabId },
                files: ['extractFullArticle.js'],
                world: 'MAIN'
            });
        } catch (injectError) {
            console.log('Failed to inject extractFullArticle.js, trying alternative method:', injectError);
            // 尝试备用方法：直接执行函数
        }
        
        // 执行完整文章提取
        const results = await chrome.scripting.executeScript({
            target: { tabId: targetTabId },
            func: () => {
                // 检查是否已加载extractFullArticle函数
                if (typeof window.extractFullArticle === 'function') {
                    return window.extractFullArticle();
                } else {
                    // 备用：使用简化的提取方法
                    return (function() {
                        try {
                            // 简化的完整文章提取逻辑
                            let content = '';
                            
                            // 尝试查找主要内容
                            const contentSelectors = [
                                'article', '.entry-content', '.post-content', 
                                '.article-content', '.content', '.main-content',
                                '#content', '.post', '.blog-post'
                            ];
                            
                            for (const selector of contentSelectors) {
                                const element = document.querySelector(selector);
                                if (element && element.textContent.length > 500) {
                                    content = element.textContent;
                                    break;
                                }
                            }
                            
                            // 如果没找到，使用body
                            if (!content) {
                                content = document.body.textContent;
                            }
                            
                            // 清理内容
                            content = content.replace(/\s+/g, ' ').trim();
                            
                            return {
                                text: content,
                                html: `<div>${content}</div>`,
                                wordCount: content.split(/\s+/).length,
                                charCount: content.length,
                                isFullArticle: content.length > 1000,
                                url: window.location.href,
                                title: document.title,
                                timestamp: new Date().toISOString()
                            };
                        } catch (error) {
                            console.error('Error in fallback extraction:', error);
                            throw error;
                        }
                    })();
                }
            },
            world: 'MAIN'
        });
        
        if (!results || !results[0] || !results[0].result) {
            throw new Error('Failed to extract full article');
        }
        
        const content = results[0].result;
        
        // 验证内容
        if (!content.text || content.text.trim().length < 50) {
            throw new Error('Content is too short. Please make sure you are on a content-rich page.');
        }
        
        // 限制内容长度
        if (content.text.length > CONFIG.maxArticleLength) {
            content.text = content.text.substring(0, CONFIG.maxArticleLength) + '... [内容过长，已截断]';
            content.isFullArticle = false;
        }
        
        console.log('Full article extracted successfully:', {
            wordCount: content.wordCount,
            isFullArticle: content.isFullArticle,
            charCount: content.charCount
        });
        
        return {
            success: true,
            content: content
        };
        
    } catch (error) {
        console.error('Full article extraction error:', error);
        throw error;
    }
}

// 4. 关键词分析
async function handleAnalyzeKeywords(content) {
    try {
        if (!content || typeof content !== 'string') {
            throw new Error('Invalid content for analysis');
        }
        
        console.log('Analyzing keywords, content length:', content.length);
        
        // 执行分析
        const analysis = performKeywordAnalysis(content);
        
        return {
            success: true,
            data: analysis
        };
        
    } catch (error) {
        console.error('Keyword analysis error:', error);
        throw error;
    }
}

// 5. AI内容重写
async function handleRewriteContent(request) {
    try {
        const { 
            original, 
            targetKeywords, 
            platform = 'wordpress', 
            tone = 'professional',
            antiDetection = true,
            strictStructure = true,
            includeMeta = true
        } = request;
        
        // 验证输入
        if (!original || original.trim().length < 100) {
            throw new Error('Content is too short for rewriting (minimum 100 characters)');
        }
        
        if (!targetKeywords || targetKeywords.trim().length < 2) {
            throw new Error('Please provide target keywords');
        }
        
        // 限制内容长度
        let processedOriginal = original;
        if (original.length > 10000) {
            processedOriginal = original.substring(0, 10000) + '... [内容过长，已截断]';
            console.log('Content truncated from', original.length, 'to 10000 characters');
        }
        
        // 获取API密钥
        const settings = await chrome.storage.local.get(['apiKey', 'apiModel']);
        const apiKey = settings.apiKey;
        const model = settings.apiModel || CONFIG.defaultModel;
        
        if (!apiKey) {
            throw new Error('API key not set. Please set your API key in settings.');
        }
        
        console.log('Starting AI rewrite with:', {
            contentLength: processedOriginal.length,
            keywords: targetKeywords,
            platform: platform,
            model: model
        });
        
        // 调用AI API
        const result = await callAIAPI(apiKey, model, processedOriginal, targetKeywords, platform, tone, {
            antiDetection,
            strictStructure,
            includeMeta
        });
        
        return {
            success: true,
            data: result
        };
        
    } catch (error) {
        console.error('Rewrite content error:', error);
        throw error;
    }
}

// 6. 获取当前标签页
async function handleGetCurrentTab() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab) {
            throw new Error('No active tab found');
        }
        
        return {
            success: true,
            data: {
                id: tab.id,
                url: tab.url,
                title: tab.title,
                favIconUrl: tab.favIconUrl
            }
        };
        
    } catch (error) {
        console.error('Get current tab error:', error);
        throw error;
    }
}

// 7. 保存设置
async function handleSaveSettings(settings) {
    try {
        await chrome.storage.local.set({
            ...settings,
            lastUpdated: new Date().toISOString()
        });
        
        return { 
            success: true, 
            message: 'Settings saved successfully',
            timestamp: new Date().toISOString()
        };
        
    } catch (error) {
        console.error('Save settings error:', error);
        throw error;
    }
}

// 8. 获取设置
async function handleGetSettings() {
    try {
        const settings = await chrome.storage.local.get([
            'apiKey', 'autoCapture', 'defaultTone', 'targetPlatform', 'apiModel'
        ]);
        
        return {
            success: true,
            data: settings
        };
        
    } catch (error) {
        console.error('Get settings error:', error);
        throw error;
    }
}

// 9. 测试API连接
async function handleTestApiConnection(apiKey) {
    try {
        if (!apiKey) {
            throw new Error('API key is required');
        }
        
        console.log('Testing API connection...');
        
        const response = await fetch(CONFIG.apiEndpoint, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                model: 'qwen-turbo',
                input: {
                    messages: [
                        {
                            role: 'user',
                            content: 'Hello, please respond with "OK" if you can see this message.'
                        }
                    ]
                },
                parameters: {
                    result_format: 'message',
                    max_tokens: 10,
                    temperature: 0.1
                }
            }),
            timeout: 10000
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            let errorMessage = `API request failed with status ${response.status}`;
            
            try {
                const errorData = JSON.parse(errorText);
                errorMessage = errorData.message || errorMessage;
            } catch (e) {
                // 忽略解析错误
            }
            
            throw new Error(errorMessage);
        }
        
        const data = await response.json();
        
        if (data.output?.choices?.[0]?.message?.content) {
            return {
                success: true,
                message: 'API connection successful',
                model: 'qwen-turbo'
            };
        } else {
            throw new Error('Invalid API response format');
        }
        
    } catch (error) {
        console.error('API connection test error:', error);
        throw error;
    }
}

// 10. 从URL提取内容
async function handleExtractContentFromUrl(url) {
    try {
        if (!url || !url.startsWith('http')) {
            throw new Error('Invalid URL');
        }
        
        // 创建一个新标签页来提取内容
        const tab = await chrome.tabs.create({ url, active: false });
        
        // 等待页面加载
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        // 提取内容
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: extractPageContent,
            world: 'MAIN'
        });
        
        // 关闭标签页
        await chrome.tabs.remove(tab.id);
        
        if (!results || !results[0] || !results[0].result) {
            throw new Error('Failed to extract content from URL');
        }
        
        return {
            success: true,
            content: results[0].result
        };
        
    } catch (error) {
        console.error('Extract content from URL error:', error);
        throw error;
    }
}

// ==================== 右键菜单处理器 ====================

async function handleContextMenuRewrite(tab) {
    try {
        // 打开侧边栏
        await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
        
        // 发送消息到侧边栏开始重写
        await chrome.tabs.sendMessage(tab.id, {
            action: 'contextMenuRewrite',
            tabId: tab.id
        });
        
    } catch (error) {
        console.error('Context menu rewrite error:', error);
    }
}

async function handleContextMenuSelection(info, tab) {
    try {
        // 打开侧边栏
        await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
        
        // 发送选中内容到侧边栏
        await chrome.tabs.sendMessage(tab.id, {
            action: 'contextMenuSelection',
            selectionText: info.selectionText,
            tabId: tab.id
        });
        
    } catch (error) {
        console.error('Context menu selection error:', error);
    }
}

async function handleContextMenuAnalyze(tab) {
    try {
        // 打开侧边栏
        await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
        
        // 发送消息到侧边栏开始分析
        await chrome.tabs.sendMessage(tab.id, {
            action: 'contextMenuAnalyze',
            tabId: tab.id
        });
        
    } catch (error) {
        console.error('Context menu analyze error:', error);
    }
}

// ==================== 内容提取函数（将被注入到页面中） ====================

function extractPageContent() {
    console.log('开始提取页面内容');
    
    try {
        // 获取页面基本信息
        const title = document.title || '';
        const url = window.location.href;
        const h1 = document.querySelector('h1')?.textContent?.trim() || '';
        const metaDescription = document.querySelector('meta[name="description"]')?.content || '';
        
        // 平台检测
        let platform = 'generic';
        const htmlContent = document.documentElement.innerHTML.toLowerCase();
        const currentUrl = window.location.href.toLowerCase();
        
        if (htmlContent.includes('wordpress') || htmlContent.includes('wp-content') || htmlContent.includes('wp-includes')) {
            platform = 'wordpress';
        } else if (htmlContent.includes('shopify') || document.querySelector('.shopify-section') || document.querySelector('[data-shopify]')) {
            platform = 'shopify';
        } else if (currentUrl.includes('medium.com') || document.querySelector('.medium')) {
            platform = 'medium';
        } else if (htmlContent.includes('blogger') || currentUrl.includes('blogspot.com')) {
            platform = 'blogger';
        } else if (htmlContent.includes('ghost') || document.querySelector('.ghost')) {
            platform = 'ghost';
        }
        
        console.log('检测到平台:', platform);
        
        // 查找主要内容区域
        let mainContentElement = null;
        
        // 按平台和通用选择器查找
        const selectorsByPlatform = {
            wordpress: [
                '.entry-content', '.post-content', '.article-content', 
                '.content-area', '.site-content', 'article', 'main'
            ],
            shopify: [
                '.article__content', '.rte', '.product-description',
                '.product-single__description', 'article', 'main'
            ],
            medium: [
                '.postArticle-content', '.section-content', 'article', 
                '.postArticle', 'main'
            ],
            generic: [
                'article', 'main', '[role="main"]', '.content', 
                '.main-content', '#content', '.post', '.blog-post',
                '.article', '.story', '.story-content'
            ]
        };
        
        const selectors = selectorsByPlatform[platform] || selectorsByPlatform.generic;
        
        for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
                if (element.textContent && element.textContent.trim().length > 300) {
                    mainContentElement = element;
                    break;
                }
            }
            if (mainContentElement) break;
        }
        
        // 备用：使用body
        if (!mainContentElement) {
            mainContentElement = document.body;
        }
        
        // 克隆并清理内容
        const clone = mainContentElement.cloneNode(true);
        
        // 移除不需要的元素
        const unwantedSelectors = [
            'script', 'style', 'link', 'meta', 'noscript',
            'nav', 'footer', 'aside', 'header',
            '.comments', '.comment', '.ad', '.advertisement', '.ads',
            'iframe', 'form', '.sidebar', '.widget', '.navigation',
            '.share', '.social-share', '.related-posts', '.related-articles',
            '.newsletter', '.subscribe', '.author-box', '.author-bio',
            '.tags', '.category', '.breadcrumb', '.pagination',
            '.recommendations', '.recommended', '.popular-posts'
        ];
        
        unwantedSelectors.forEach(selector => {
            clone.querySelectorAll(selector).forEach(el => el.remove());
        });
        
        // 获取HTML和文本内容
        const html = clone.innerHTML;
        
        // 创建文本版本
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        
        // 移除不必要的元素
        tempDiv.querySelectorAll('script, style, link, meta, noscript').forEach(el => el.remove());
        
        // 获取文本并清理
        let text = tempDiv.textContent
            .replace(/\s+/g, ' ')
            .replace(/[\r\n\t]+/g, ' ')
            .trim();
        
        // 进一步清理
        text = text
            .replace(/[ \t]+/g, ' ')
            .replace(/\n\s*\n/g, '\n')
            .trim();
        
        // 计算统计信息
        const words = text.split(/\s+/).filter(word => word.length > 0);
        const wordCount = words.length;
        const charCount = text.length;
        
        // 提取段落
        const paragraphs = [];
        clone.querySelectorAll('p').forEach(p => {
            const pText = p.textContent.trim();
            if (pText.length > 20) {
                paragraphs.push(pText);
            }
        });
        
        // 提取图片
        const images = [];
        document.querySelectorAll('img').forEach(img => {
            if (img.src && img.alt) {
                images.push({
                    src: img.src,
                    alt: img.alt,
                    width: img.width,
                    height: img.height
                });
            }
        });
        
        console.log('内容提取完成:', {
            platform: platform,
            wordCount: wordCount,
            charCount: charCount,
            paragraphs: paragraphs.length,
            url: url
        });
        
        return {
            html: html,
            text: text,
            title: title,
            h1: h1,
            metaDescription: metaDescription,
            url: url,
            platform: platform,
            wordCount: wordCount,
            charCount: charCount,
            paragraphs: paragraphs,
            images: images.slice(0, 10),
            timestamp: new Date().toISOString(),
            isFullArticle: wordCount > 500
        };
        
    } catch (error) {
        console.error('内容提取错误:', error);
        
        // 返回基本信息
        return {
            html: '',
            text: document.body?.textContent?.replace(/\s+/g, ' ').trim() || '',
            title: document.title || '',
            h1: document.querySelector('h1')?.textContent?.trim() || '',
            metaDescription: document.querySelector('meta[name="description"]')?.content || '',
            url: window.location.href,
            platform: 'generic',
            wordCount: 0,
            charCount: 0,
            paragraphs: [],
            images: [],
            error: error.message,
            timestamp: new Date().toISOString(),
            isFullArticle: false
        };
    }
}

// ==================== 关键词分析算法 ====================

function performKeywordAnalysis(text) {
    try {
        // 清理文本
        const cleanText = text.toLowerCase()
            .replace(/[^\w\s\u4e00-\u9fa5]/g, ' ')  // 支持中英文
            .replace(/\s+/g, ' ')
            .trim();
        
        if (!cleanText) {
            return {
                keywords: [],
                totalWords: 0,
                suggestedFocus: [],
                language: 'unknown',
                qualityScore: 0
            };
        }
        
        // 检测语言
        const hasChinese = /[\u4e00-\u9fa5]/.test(text);
        const language = hasChinese ? 'chinese' : 'english';
        
        // 分割单词
        let words = [];
        if (hasChinese) {
            // 中文：按字符分割，过滤单个字符
            words = cleanText.split('').filter(char => char.trim() && char !== ' ');
        } else {
            // 英文：按空格分割
            words = cleanText.split(/\s+/).filter(word => word.length > 0);
        }
        
        const totalWords = words.length;
        
        if (totalWords === 0) {
            return {
                keywords: [],
                totalWords: 0,
                suggestedFocus: [],
                language: language,
                qualityScore: 0
            };
        }
        
        // 停用词列表
        const stopWords = new Set([
            // 英文停用词
            'the', 'a', 'an', 'and', 'or', 'but', 'if', 'because', 'as', 'what',
            'which', 'this', 'that', 'these', 'those', 'then', 'just', 'so', 'than',
            'such', 'both', 'through', 'about', 'for', 'is', 'of', 'while', 'during',
            'to', 'from', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further',
            'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any',
            'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor',
            'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can',
            'will', 'just', 'don', 'should', 'now',
            
            // 中文停用词
            '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都',
            '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会',
            '着', '没有', '看', '好', '自己', '这', '那', '但', '谁', '怎么',
            '我们', '你们', '他们', '她们', '它们', '这个', '那个', '这些', '那些',
            '为什么', '怎么样', '什么', '哪里', '什么时候'
        ]);
        
        // 计算词频
        const wordFrequency = {};
        const twoWordPhrases = {};
        const threeWordPhrases = {};
        
        // 统计单词频率
        words.forEach(word => {
            if (!stopWords.has(word) && word.length > 1) {
                wordFrequency[word] = (wordFrequency[word] || 0) + 1;
            }
        });
        
        // 统计短语（仅英文）
        if (!hasChinese && words.length > 3) {
            for (let i = 0; i < words.length - 1; i++) {
                const word1 = words[i];
                const word2 = words[i + 1];
                
                if (!stopWords.has(word1) && !stopWords.has(word2) && word1.length > 2 && word2.length > 2) {
                    const phrase = `${word1} ${word2}`;
                    twoWordPhrases[phrase] = (twoWordPhrases[phrase] || 0) + 1;
                }
            }
            
            for (let i = 0; i < words.length - 2; i++) {
                const word1 = words[i];
                const word2 = words[i + 1];
                const word3 = words[i + 2];
                
                if (!stopWords.has(word1) && !stopWords.has(word2) && !stopWords.has(word3) &&
                    word1.length > 2 && word2.length > 2 && word3.length > 2) {
                    const phrase = `${word1} ${word2} ${word3}`;
                    threeWordPhrases[phrase] = (threeWordPhrases[phrase] || 0) + 1;
                }
            }
        }
        
        // 合并所有关键词
        const allKeywords = [];
        
        // 添加单词
        Object.entries(wordFrequency).forEach(([keyword, frequency]) => {
            if (frequency > 1) {
                const difficulty = Math.min(Math.round((frequency / totalWords) * 1000), 100);
                allKeywords.push({
                    keyword: keyword,
                    frequency: frequency,
                    difficulty: difficulty,
                    opportunity: 100 - difficulty,
                    type: 'single',
                    score: frequency * 10 - difficulty
                });
            }
        });
        
        // 添加短语
        Object.entries(twoWordPhrases).forEach(([phrase, frequency]) => {
            if (frequency > 1) {
                const difficulty = Math.min(Math.round((frequency / totalWords) * 1000), 100);
                allKeywords.push({
                    keyword: phrase,
                    frequency: frequency,
                    difficulty: difficulty,
                    opportunity: 100 - difficulty,
                    type: 'phrase',
                    score: frequency * 15 - difficulty
                });
            }
        });
        
        Object.entries(threeWordPhrases).forEach(([phrase, frequency]) => {
            if (frequency > 1) {
                const difficulty = Math.min(Math.round((frequency / totalWords) * 1000), 100);
                allKeywords.push({
                    keyword: phrase,
                    frequency: frequency,
                    difficulty: difficulty,
                    opportunity: 100 - difficulty,
                    type: 'phrase',
                    score: frequency * 20 - difficulty
                });
            }
        });
        
        // 按分数排序
        allKeywords.sort((a, b) => b.score - a.score);
        
        // 取前20个
        const topKeywords = allKeywords.slice(0, 20);
        
        // 建议关注的关键词（前5个）
        const suggestedFocus = topKeywords.slice(0, 5);
        
        // 计算内容质量分数
        const uniqueKeywords = new Set(Object.keys(wordFrequency)).size;
        const keywordDensity = (uniqueKeywords / totalWords) * 100;
        
        let qualityScore = 50; // 基础分
        
        if (keywordDensity > 2 && keywordDensity < 5) {
            qualityScore += 20; // 良好的关键词密度
        }
        
        if (topKeywords.length >= 10) {
            qualityScore += 15; // 足够的关键词
        }
        
        if (suggestedFocus.length >= 3) {
            qualityScore += 15; // 有明确的重点关键词
        }
        
        qualityScore = Math.min(qualityScore, 100);
        
        console.log('关键词分析完成:', {
            totalWords: totalWords,
            uniqueKeywords: uniqueKeywords,
            topKeywordsCount: topKeywords.length,
            language: language,
            qualityScore: qualityScore
        });
        
        return {
            keywords: topKeywords,
            totalWords: totalWords,
            suggestedFocus: suggestedFocus,
            language: language,
            qualityScore: qualityScore,
            keywordDensity: keywordDensity.toFixed(2),
            analysisTime: new Date().toISOString()
        };
        
    } catch (error) {
        console.error('关键词分析错误:', error);
        return {
            keywords: [],
            totalWords: 0,
            suggestedFocus: [],
            language: 'unknown',
            qualityScore: 0,
            error: error.message,
            analysisTime: new Date().toISOString()
        };
    }
}

// ==================== AI API调用函数 ====================

async function callAIAPI(apiKey, model, original, targetKeywords, platform = 'wordpress', tone = 'professional', options = {}) {
    try {
        console.log('调用AI API，内容长度:', original.length, '关键词:', targetKeywords, '模型:', model);
        
        // 构建提示词
        const prompt = buildAIPrompt(original, targetKeywords, platform, tone, options);
        
        // 准备API请求
        const requestBody = {
            model: model,
            input: {
                messages: [
                    {
                        role: 'system',
                        content: '你是一名专业的SEO内容写手，专门创建人性化、搜索优化的内容，能够绕过AI检测。'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ]
            },
            parameters: {
                result_format: 'message',
                max_tokens: CONFIG.maxTokens,
                temperature: 0.7,
                top_p: 0.9,
                frequency_penalty: 0.3,
                presence_penalty: 0.1
            }
        };
        
        console.log('发送AI请求，数据大小:', JSON.stringify(requestBody).length);
        
        // 发送请求
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), CONFIG.timeout);
        
        const response = await fetch(CONFIG.apiEndpoint, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(requestBody),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        console.log('AI API响应状态:', response.status);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('AI API错误响应:', errorText);
            
            let errorMessage = `API请求失败 (${response.status})`;
            try {
                const errorData = JSON.parse(errorText);
                errorMessage = errorData.message || errorMessage;
                
                // 特定错误处理
                if (errorData.code === 'InvalidApiKey') {
                    errorMessage = 'API密钥无效，请检查并重新输入';
                } else if (errorData.code === 'InsufficientBalance') {
                    errorMessage = 'API余额不足，请充值';
                } else if (response.status === 429) {
                    errorMessage = '请求过于频繁，请稍后再试';
                }
            } catch (e) {
                // 忽略解析错误
            }
            
            throw new Error(errorMessage);
        }
        
        const responseData = await response.json();
        console.log('AI API响应数据接收成功');
        
        // 检查响应结构
        if (!responseData.output?.choices?.[0]?.message?.content) {
            console.error('AI响应结构无效:', responseData);
            throw new Error('AI returned invalid response structure');
        }
        
        const aiContent = responseData.output.choices[0].message.content.trim();
        console.log('AI生成内容长度:', aiContent.length);
        
        // 解析响应
        const result = parseAIResponse(aiContent);
        
        console.log('AI内容处理完成:', {
            seoTitleLength: result.seoTitle.length,
            metaDescLength: result.metaDescription.length,
            contentLength: result.content.length,
            model: model
        });
        
        return {
            seoTitle: result.seoTitle,
            metaDescription: result.metaDescription,
            content: result.content,
            rawResponse: aiContent,
            model: model,
            timestamp: new Date().toISOString()
        };
        
    } catch (error) {
        console.error('AI API调用错误:', error);
        
        // 特定错误处理
        if (error.name === 'AbortError') {
            throw new Error('API请求超时，请稍后重试');
        } else if (error.message.includes('NetworkError')) {
            throw new Error('网络连接失败，请检查网络设置');
        }
        
        throw error;
    }
}

// 构建AI提示词
function buildAIPrompt(original, targetKeywords, platform, tone, options) {
    const { antiDetection = true, strictStructure = true, includeMeta = true } = options;
    
    let prompt = `你是一名专业的SEO内容写手。请根据以下要求重写内容：

# 目标关键词: ${targetKeywords}

# 原始内容:
${original.substring(0, 3500)}

# 要求:
1. **内容质量**: 重写内容，确保100%原创、有价值、信息丰富
2. **关键词优化**: 自然地包含目标关键词，不要关键词堆砌
3. **人性化写作**: 使用自然语言，避免AI痕迹`;

    if (antiDetection) {
        prompt += `
4. **防检测技术**:
   - 混合句子长度（短句、中句、长句）
   - 使用过渡词和连接词
   - 添加个人观点和主观表达
   - 偶尔使用口语化表达
   - 避免过于完美的语法`;
    }

    if (strictStructure) {
        prompt += `
5. **HTML结构要求**:
   - 主标题使用<h1>标签
   - 主要部分使用<h2>标签
   - 子部分使用<h3>标签
   - 段落使用<p>标签
   - 列表使用<ul><li>或<ol><li>
   - 不要使用H4、H5、H6标签`;
    }

    prompt += `
6. **写作风格**: ${getToneDescription(tone)}
7. **平台优化**: 针对${platform}平台优化格式

# 输出格式:`;

    if (includeMeta) {
        prompt += `
===SEO_TITLE===
[50-60个字符的SEO标题]

===META_DESCRIPTION===
[150-160个字符的Meta描述，包含关键词]

===CONTENT===
[完整的HTML内容]`;
    } else {
        prompt += `
[完整的HTML内容]`;
    }

    prompt += `

# 重要提示:
- 不要使用Markdown格式（## 或 ###）
- 只使用HTML标签
- 确保内容自然流畅
- 优化阅读体验和SEO`;

    return prompt;
}

// 获取语气描述
function getToneDescription(tone) {
    const tones = {
        professional: '专业、正式、权威',
        conversational: '对话式、友好、亲切',
        persuasive: '说服性、有影响力、引人注目',
        authoritative: '权威性、专家级、可信赖',
        friendly: '友好、热情、易于接近'
    };
    
    return tones[tone] || tones.professional;
}

// 解析AI响应
function parseAIResponse(aiContent) {
    let seoTitle = '';
    let metaDescription = '';
    let content = '';
    
    // 尝试解析标准格式
    const seoTitleMatch = aiContent.match(/===SEO_TITLE===\s*(.+?)(?=\s*===META_DESCRIPTION===|\s*===CONTENT===|$)/s);
    const metaDescMatch = aiContent.match(/===META_DESCRIPTION===\s*(.+?)(?=\s*===CONTENT===|$)/s);
    const contentMatch = aiContent.match(/===CONTENT===\s*(.+?)(?=\s*===|$)/s);
    
    if (seoTitleMatch) {
        seoTitle = seoTitleMatch[1].trim();
    }
    
    if (metaDescMatch) {
        metaDescription = metaDescMatch[1].trim();
    }
    
    if (contentMatch) {
        content = contentMatch[1].trim();
    } else if (aiContent.includes('<h1>')) {
        // 如果没有明确的CONTENT标记，但包含HTML，使用整个内容
        content = aiContent;
    }
    
    // 如果解析失败，尝试其他格式
    if (!content && aiContent.includes('<h1>')) {
        content = aiContent;
    }
    
    // 清理内容
    if (content) {
        // 移除可能的代码块标记
        content = content.replace(/```html?\s*/gi, '').replace(/```\s*/g, '');
        
        // 强制H4/H5/H6转换为H3
        content = content.replace(/<h[4-6]>/gi, '<h3>').replace(/<\/h[4-6]>/gi, '</h3>');
        
        // 移除多余的换行和空格
        content = content.replace(/\n\s*\n\s*\n/g, '\n\n').trim();
        
        // 确保HTML结构正确
        content = ensureHTMLStructure(content);
    }
    
    // 生成默认值如果AI没提供
    if (!seoTitle) {
        const keywords = targetKeywords.split(',')[0] || '主题';
        seoTitle = `${keywords} - 完整指南与最佳实践`;
    }
    
    if (!metaDescription) {
        metaDescription = `了解关于${targetKeywords}的专家见解。发现最佳实践、技巧和策略的全面指南。`;
    }
    
    return {
        seoTitle,
        metaDescription,
        content
    };
}

// 确保HTML结构正确
function ensureHTMLStructure(content) {
    // 检查是否包含必要的HTML标签
    if (!content.includes('<h1>')) {
        // 添加H1标题
        const firstP = content.indexOf('<p>');
        if (firstP !== -1) {
            const before = content.substring(0, firstP);
            const after = content.substring(firstP);
            content = before + '<h1>优化内容</h1>' + after;
        } else {
            content = '<h1>优化内容</h1>' + content;
        }
    }
    
    return content;
}

// ==================== 工具函数 ====================

// 生成请求ID
function generateRequestId() {
    return 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// 更新使用统计
async function updateUsageStats() {
    try {
        const data = await chrome.storage.local.get(['totalUses', 'lastUsed']);
        const totalUses = (data.totalUses || 0) + 1;
        
        await chrome.storage.local.set({
            totalUses: totalUses,
            lastUsed: new Date().toISOString()
        });
        
        console.log('Usage stats updated:', { totalUses });
    } catch (error) {
        console.error('Failed to update usage stats:', error);
    }
}

// ==================== 监听标签页和窗口事件 ====================

// 监听标签页更新
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.active) {
        console.log('Tab updated:', tabId, tab.url);
        
        // 可以在这里添加自动捕获逻辑
        // 根据用户设置决定是否自动捕获
    }
});

// 监听窗口聚焦
chrome.windows.onFocusChanged.addListener((windowId) => {
    if (windowId !== chrome.windows.WINDOW_ID_NONE) {
        console.log('Window focused:', windowId);
    }
});

// 监听扩展卸载
chrome.runtime.onSuspend.addListener(() => {
    console.log('Extension is being suspended, cleaning up...');
    
    // 清理所有活跃请求
    activeRequests.forEach((req, id) => {
        req.sendResponse({ 
            success: false, 
            error: 'Extension is being suspended' 
        });
    });
    activeRequests.clear();
});

// ==================== 健康检查和维护 ====================

// 定期清理过期的请求
setInterval(() => {
    const now = Date.now();
    const expiredRequests = [];
    
    activeRequests.forEach((req, id) => {
        if (id.startsWith('req_')) {
            const timestamp = parseInt(id.split('_')[1]);
            if (now - timestamp > CONFIG.timeout + 5000) { // 超时后额外5秒
                expiredRequests.push(id);
            }
        }
    });
    
    expiredRequests.forEach(id => {
        const req = activeRequests.get(id);
        if (req) {
            req.sendResponse({ 
                success: false, 
                error: 'Request expired during cleanup' 
            });
            activeRequests.delete(id);
        }
    });
    
    if (expiredRequests.length > 0) {
        console.log(`Cleaned up ${expiredRequests.length} expired requests`);
    }
}, 30000); // 每30秒清理一次

// 启动健康检查
console.log('SEO Content Rewriter background script initialization complete');

// 发送启动通知
try {
    chrome.runtime.sendMessage({
        action: 'backgroundReady',
        timestamp: new Date().toISOString()
    });
} catch (e) {
    // 忽略错误
}

// ==================== 导出函数（用于测试） ====================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        performKeywordAnalysis,
        extractPageContent,
        buildAIPrompt,
        parseAIResponse
    };
}