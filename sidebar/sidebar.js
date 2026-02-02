// SEO内容重写专家侧边栏JavaScript
// 版本: 2.0.2

document.addEventListener('DOMContentLoaded', function() {
    console.log('SEO内容重写专家侧边栏加载完成');
    
    // ==================== 状态管理 ====================
    let currentState = {
        capturedContent: null,
        analysisResult: null,
        rewriteResult: null,
        currentTab: 'content',
        isLoading: false,
        isExtractingFullArticle: false,
        extractionProgress: 0,
        settings: null,
        apiKeyConfigured: false
    };
    
    // ==================== DOM元素引用 ====================
    const elements = {
        // 状态栏
        currentPage: document.getElementById('currentPage'),
        statusIndicator: document.getElementById('statusIndicator'),
        
        // 快速操作按钮
        quickCaptureBtn: document.getElementById('quickCaptureBtn'),
        getFullArticleBtn: document.getElementById('getFullArticleBtn'),
        
        // 标签页
        tabs: document.querySelectorAll('.tab'),
        tabContents: document.querySelectorAll('.tab-content'),
        
        // 内容标签页
        captureContentBtn: document.getElementById('captureContentBtn'),
        clearContentBtn: document.getElementById('clearContentBtn'),
        copyContentBtn: document.getElementById('copyContentBtn'),
        getFullArticleBtn2: document.getElementById('getFullArticleBtn2'),
        contentUrl: document.getElementById('contentUrl'),
        contentPlatform: document.getElementById('contentPlatform'),
        contentWordCount: document.getElementById('contentWordCount'),
        contentChars: document.getElementById('contentChars'),
        contentStatus: document.getElementById('contentStatus'),
        contentPreview: document.getElementById('contentPreview'),
        progressIndicator: document.getElementById('progressIndicator'),
        progressBar: document.getElementById('progressBar'),
        
        // 分析标签页
        runAnalysisBtn: document.getElementById('runAnalysisBtn'),
        totalWords: document.getElementById('totalWords'),
        keywordCount: document.getElementById('keywordCount'),
        seoScore: document.getElementById('seoScore'),
        keywordsGrid: document.getElementById('keywordsGrid'),
        suggestionsList: document.getElementById('suggestionsList'),
        
        // 重写标签页
        targetKeywords: document.getElementById('targetKeywords'),
        writingTone: document.getElementById('writingTone'),
        targetPlatform: document.getElementById('targetPlatform'),
        antiDetection: document.getElementById('antiDetection'),
        strictStructure: document.getElementById('strictStructure'),
        includeMeta: document.getElementById('includeMeta'),
        startRewriteBtn: document.getElementById('startRewriteBtn'),
        
        // 输出标签页
        copyAllBtn: document.getElementById('copyAllBtn'),
        exportHtmlBtn: document.getElementById('exportHtmlBtn'),
        seoTitle: document.getElementById('seoTitle'),
        metaDescription: document.getElementById('metaDescription'),
        outputWords: document.getElementById('outputWords'),
        outputChars: document.getElementById('outputChars'),
        contentOutput: document.getElementById('contentOutput'),
        copyContentOutputBtn: document.getElementById('copyContentOutputBtn'),
        
        // 页脚
        apiStatus: document.getElementById('apiStatus'),
        
        // 模态框
        settingsModal: document.getElementById('settingsModal'),
        helpModal: document.getElementById('helpModal'),
        
        // 设置相关
        apiKeyInput: document.getElementById('apiKeyInput'),
        toggleApiKeyBtn: document.getElementById('toggleApiKeyBtn'),
        apiModel: document.getElementById('apiModel'),
        autoCapturePref: document.getElementById('autoCapturePref'),
        autoAnalyzePref: document.getElementById('autoAnalyzePref'),
        showNotificationsPref: document.getElementById('showNotificationsPref'),
        strictModePref: document.getElementById('strictModePref'),
        defaultTonePref: document.getElementById('defaultTonePref'),
        defaultPlatformPref: document.getElementById('defaultPlatformPref'),
        testApiBtn: document.getElementById('testApiBtn'),
        saveSettingsBtn: document.getElementById('saveSettingsBtn'),
        
        // 加载层
        loadingOverlay: document.getElementById('loadingOverlay'),
        loadingText: document.getElementById('loadingText'),
        loadingDetails: document.getElementById('loadingDetails'),
        progressWrapper: document.getElementById('progressWrapper'),
        progressBarFull: document.getElementById('progressBarFull'),
        progressFill: document.getElementById('progressFill'),
        progressText: document.getElementById('progressText'),
        
        // 其他按钮
        refreshBtn: document.getElementById('refreshBtn'),
        settingsBtn: document.getElementById('settingsBtn'),
        helpBtn: document.getElementById('helpBtn'),
        feedbackBtn: document.getElementById('feedbackBtn'),
        closeSettingsBtn: document.getElementById('closeSettingsBtn'),
        closeHelpBtn: document.getElementById('closeHelpBtn')
    };
    
    // ==================== 初始化 ====================
    async function init() {
        console.log('初始化侧边栏...');
        
        try {
            // 加载设置
            await loadSettings();
            
            // 测试后台连接
            await testBackgroundConnection();
            
            // 获取当前标签页信息
            await updateCurrentTabInfo();
            
            // 设置事件监听器
            setupEventListeners();
            
            // 更新UI状态
            updateUI();
            
            console.log('侧边栏初始化完成');
            
        } catch (error) {
            console.error('初始化失败:', error);
            showNotification('初始化失败: ' + error.message, 'error');
        }
    }
    
    // ==================== 设置管理 ====================
    async function loadSettings() {
        try {
            const response = await sendMessage('getSettings');
            if (response.success) {
                currentState.settings = response.data;
                applySettingsToUI();
                console.log('设置加载成功');
            }
        } catch (error) {
            console.error('加载设置失败:', error);
            showNotification('无法加载设置', 'error');
        }
    }
    
    function applySettingsToUI() {
        const settings = currentState.settings;
        if (!settings) return;
        
        // 填充设置表单
        if (elements.apiKeyInput && settings.apiKey) {
            elements.apiKeyInput.value = settings.apiKey;
            currentState.apiKeyConfigured = true;
        }
        
        if (elements.autoCapturePref) {
            elements.autoCapturePref.checked = settings.autoCapture !== false;
        }
        
        if (elements.defaultTonePref && settings.defaultTone) {
            elements.defaultTonePref.value = settings.defaultTone;
            elements.writingTone.value = settings.defaultTone;
        }
        
        if (elements.defaultPlatformPref && settings.targetPlatform) {
            elements.defaultPlatformPref.value = settings.targetPlatform;
            elements.targetPlatform.value = settings.targetPlatform;
        }
        
        // 更新API状态显示
        updateApiStatus(currentState.apiKeyConfigured);
    }
    
    async function saveSettings() {
        try {
            const settings = {
                apiKey: elements.apiKeyInput.value.trim(),
                autoCapture: elements.autoCapturePref.checked,
                defaultTone: elements.defaultTonePref.value,
                targetPlatform: elements.defaultPlatformPref.value
            };
            
            const response = await sendMessage('saveSettings', { settings });
            if (response.success) {
                currentState.settings = settings;
                currentState.apiKeyConfigured = !!settings.apiKey;
                showNotification('设置保存成功', 'success');
                updateApiStatus(currentState.apiKeyConfigured);
                closeModal(elements.settingsModal);
            }
        } catch (error) {
            console.error('保存设置失败:', error);
            showNotification('保存设置失败', 'error');
        }
    }
    
    // ==================== 后台通信 ====================
    async function sendMessage(action, data = {}) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({ action, ...data }, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                } else if (response && response.success) {
                    resolve(response);
                } else {
                    reject(new Error(response?.error || '未知错误'));
                }
            });
        });
    }
    
    async function testBackgroundConnection() {
        try {
            const response = await sendMessage('ping');
            console.log('后台连接测试:', response);
            updateStatus('online', '已连接');
            return true;
        } catch (error) {
            console.error('后台连接失败:', error);
            updateStatus('offline', '未连接');
            showNotification('无法连接到扩展服务', 'error');
            return false;
        }
    }
    
    // ==================== 核心功能 ====================
    async function capturePageContent() {
        if (currentState.isLoading) return;
        
        try {
            showLoading('正在捕获页面内容...', '从当前页面提取内容...');
            
            const response = await sendMessage('captureContent');
            
            if (response.success && response.content) {
                currentState.capturedContent = response.content;
                
                // 更新UI
                updateContentPreview();
                updateCurrentTabInfo();
                
                // 如果设置了自动分析，则运行分析
                if (elements.autoAnalyzePref && elements.autoAnalyzePref.checked) {
                    setTimeout(() => analyzeContent(), 500);
                }
                
                showNotification('内容捕获成功', 'success');
                console.log('内容捕获成功:', response.content);
                
            } else {
                throw new Error('捕获内容失败');
            }
        } catch (error) {
            console.error('捕获内容失败:', error);
            showNotification(`捕获失败: ${error.message}`, 'error');
        } finally {
            hideLoading();
        }
    }
    
    async function getFullArticle() {
        if (currentState.isLoading) return;
        
        try {
            // 检查API密钥
            if (!currentState.apiKeyConfigured) {
                showNotification('请先配置API密钥', 'warning');
                showModal(elements.settingsModal);
                return;
            }
            
            currentState.isExtractingFullArticle = true;
            currentState.extractionProgress = 0;
            
            // 显示带有进度条的加载界面
            showFullArticleLoading();
            
            // 开始进度更新
            startProgressUpdate();
            
            const response = await sendMessage('getFullArticle');
            
            if (response.success && response.content) {
                currentState.capturedContent = response.content;
                
                // 更新UI
                updateContentPreview();
                updateCurrentTabInfo();
                
                // 显示完整文章状态
                if (currentState.capturedContent.isFullArticle) {
                    showNotification('完整文章获取成功！', 'success');
                } else {
                    showNotification('文章已获取，但可能不完整', 'warning');
                }
                
                console.log('完整文章获取成功:', response.content);
                
            } else {
                throw new Error('获取完整文章失败');
            }
        } catch (error) {
            console.error('获取完整文章失败:', error);
            showNotification(`获取失败: ${error.message}`, 'error');
        } finally {
            currentState.isExtractingFullArticle = false;
            currentState.extractionProgress = 100;
            hideLoading();
        }
    }
    
    // 开始进度更新
    function startProgressUpdate() {
        let progress = 0;
        const interval = setInterval(() => {
            if (!currentState.isExtractingFullArticle) {
                clearInterval(interval);
                return;
            }
            
            progress += 2;
            if (progress > 90) progress = 90; // 最后10%留给实际完成
            
            currentState.extractionProgress = progress;
            updateProgress(progress);
            
            if (progress >= 100) {
                clearInterval(interval);
            }
        }, 500);
    }
    
    // 显示完整文章加载界面
    function showFullArticleLoading() {
        elements.loadingText.textContent = '正在获取完整文章...';
        elements.loadingDetails.textContent = '正在滚动页面并收集所有内容，请稍候...';
        elements.progressWrapper.style.display = 'block';
        updateProgress(0);
        elements.loadingOverlay.style.display = 'flex';
        
        updateStatus('loading', '获取完整文章中...');
    }
    
    // 更新进度
    function updateProgress(percentage) {
        currentState.extractionProgress = percentage;
        
        // 更新进度条
        if (elements.progressFill) {
            elements.progressFill.style.width = percentage + '%';
        }
        
        if (elements.progressText) {
            elements.progressText.textContent = percentage + '%';
        }
        
        // 更新状态栏进度
        if (elements.progressBar) {
            elements.progressBar.style.width = percentage + '%';
        }
    }
    
    async function analyzeContent() {
        if (!currentState.capturedContent || currentState.isLoading) return;
        
        try {
            showLoading('正在分析关键词...', '分析SEO机会和关键词密度...');
            
            const response = await sendMessage('analyzeKeywords', {
                content: currentState.capturedContent.text
            });
            
            if (response.success && response.data) {
                currentState.analysisResult = response.data;
                updateAnalysisUI();
                showNotification('关键词分析完成', 'success');
                console.log('关键词分析完成:', response.data);
            } else {
                throw new Error('分析失败');
            }
        } catch (error) {
            console.error('关键词分析失败:', error);
            showNotification(`分析失败: ${error.message}`, 'error');
        } finally {
            hideLoading();
        }
    }
    
    async function rewriteContent() {
        if (!currentState.capturedContent || currentState.isLoading) return;
        
        // 检查API密钥
        if (!currentState.apiKeyConfigured) {
            showNotification('请先配置API密钥', 'warning');
            showModal(elements.settingsModal);
            return;
        }
        
        const targetKeywords = elements.targetKeywords.value.trim();
        if (!targetKeywords) {
            showNotification('请输入目标关键词', 'warning');
            elements.targetKeywords.focus();
            return;
        }
        
        try {
            showLoading('正在使用AI重写内容...', '这可能需要几秒钟时间...');
            
            const requestData = {
                original: currentState.capturedContent.text,
                targetKeywords: targetKeywords,
                platform: elements.targetPlatform.value,
                tone: elements.writingTone.value,
                antiDetection: elements.antiDetection.checked,
                strictStructure: elements.strictStructure.checked,
                includeMeta: elements.includeMeta.checked
            };
            
            const response = await sendMessage('rewriteContent', requestData);
            
            if (response.success && response.data) {
                currentState.rewriteResult = response.data;
                updateOutputUI();
                showNotification('内容重写完成', 'success');
                console.log('内容重写完成:', response.data);
                
                // 切换到输出标签页
                switchTab('output');
            } else {
                throw new Error('重写失败');
            }
        } catch (error) {
            console.error('内容重写失败:', error);
            showNotification(`重写失败: ${error.message}`, 'error');
        } finally {
            hideLoading();
        }
    }
    
    // ==================== UI更新函数 ====================
    function updateUI() {
        updateStatusBar();
        updateContentTab();
        updateAnalysisTab();
        updateRewriteTab();
        updateOutputTab();
    }
    
    function updateStatus(status, message) {
        const indicator = elements.statusIndicator;
        const statusDot = indicator.querySelector('.fa-circle');
        
        // 移除所有状态类
        indicator.classList.remove('status-online', 'status-offline', 'status-idle', 'status-loading');
        statusDot.classList.remove('status-online', 'status-offline', 'status-idle', 'status-loading');
        
        // 添加新状态类
        if (status === 'online') {
            indicator.classList.add('status-online');
            statusDot.classList.add('status-online');
        } else if (status === 'offline') {
            indicator.classList.add('status-offline');
            statusDot.classList.add('status-offline');
        } else if (status === 'loading') {
            indicator.classList.add('status-loading');
            statusDot.classList.add('status-loading');
        } else {
            indicator.classList.add('status-idle');
            statusDot.classList.add('status-idle');
        }
        
        // 更新文本
        indicator.innerHTML = `<i class="fas fa-circle status-${status}"></i> ${message}`;
    }
    
    function updateStatusBar() {
        // 更新当前页面显示
        if (currentState.capturedContent) {
            try {
                const url = new URL(currentState.capturedContent.url);
                elements.currentPage.textContent = url.hostname;
            } catch (e) {
                elements.currentPage.textContent = currentState.capturedContent.url;
            }
        }
    }
    
    async function updateCurrentTabInfo() {
        try {
            const response = await sendMessage('getCurrentTab');
            if (response.success) {
                const tab = response.data;
                if (tab.url && tab.url.startsWith('http')) {
                    try {
                        const url = new URL(tab.url);
                        elements.currentPage.textContent = url.hostname;
                    } catch (e) {
                        elements.currentPage.textContent = '当前页面';
                    }
                }
            }
        } catch (error) {
            console.error('获取标签页信息失败:', error);
        }
    }
    
    function updateContentPreview() {
        if (!currentState.capturedContent) {
            elements.contentPreview.innerHTML = `
                <div class="preview-placeholder">
                    <i class="fas fa-file-alt"></i>
                    <p>尚未捕获内容</p>
                    <p class="placeholder-hint">点击"捕获内容"加载当前页面内容</p>
                </div>
            `;
            return;
        }
        
        const content = currentState.capturedContent;
        
        // 更新元数据
        try {
            const url = new URL(content.url);
            elements.contentUrl.textContent = url.hostname;
        } catch (e) {
            elements.contentUrl.textContent = content.url;
        }
        
        elements.contentPlatform.textContent = content.platform ? 
            content.platform.charAt(0).toUpperCase() + content.platform.slice(1) : '未知';
        
        elements.contentWordCount.textContent = content.wordCount ? content.wordCount.toLocaleString() : '0';
        elements.contentChars.textContent = `字符: ${content.charCount ? content.charCount.toLocaleString() : '0'}`;
        
        // 显示完整文章状态
        if (content.isFullArticle) {
            elements.contentStatus.innerHTML = `<span class="content-status-indicator full">完整文章</span>`;
        } else if (content.extractionMethod === 'full_article') {
            elements.contentStatus.innerHTML = `<span class="content-status-indicator partial">可能不完整</span>`;
        } else {
            elements.contentStatus.textContent = '状态: 已捕获';
        }
        
        // 更新预览内容
        const previewText = content.text.length > 500 
            ? content.text.substring(0, 500) + '...'
            : content.text;
        
        elements.contentPreview.innerHTML = `
            <div style="white-space: pre-wrap; word-break: break-word; font-size: 13px; line-height: 1.5; color: #475569;">
                ${escapeHtml(previewText)}
            </div>
        `;
        
        // 显示进度条（如果正在获取完整文章）
        if (currentState.isExtractingFullArticle) {
            elements.progressIndicator.style.display = 'block';
            elements.progressBar.style.width = currentState.extractionProgress + '%';
        } else {
            elements.progressIndicator.style.display = 'none';
        }
        
        // 如果目标关键词为空，使用标题中的关键词
        if (!elements.targetKeywords.value && content.title) {
            const keywords = extractKeywordsFromTitle(content.title);
            if (keywords) {
                elements.targetKeywords.value = keywords;
            }
        }
    }
    
    function updateAnalysisUI() {
        if (!currentState.analysisResult) return;
        
        const analysis = currentState.analysisResult;
        
        // 更新统计信息
        elements.totalWords.textContent = analysis.totalWords ? analysis.totalWords.toLocaleString() : '0';
        elements.keywordCount.textContent = analysis.keywords ? analysis.keywords.length : '0';
        elements.seoScore.textContent = analysis.qualityScore ? `${analysis.qualityScore}%` : '0%';
        
        // 更新关键词网格
        if (analysis.keywords && analysis.keywords.length > 0) {
            elements.keywordsGrid.innerHTML = analysis.keywords.slice(0, 12).map(keyword => `
                <div class="keyword-tag">
                    <div class="keyword-name">${escapeHtml(keyword.keyword)}</div>
                    <div class="keyword-stats">
                        <span>频率: ${keyword.frequency || 0}</span>
                        <span>${keyword.difficulty || 0}%</span>
                    </div>
                </div>
            `).join('');
        } else {
            elements.keywordsGrid.innerHTML = '<div class="no-data">未找到关键词</div>';
        }
        
        // 更新建议列表
        if (analysis.suggestedFocus && analysis.suggestedFocus.length > 0) {
            elements.suggestionsList.innerHTML = analysis.suggestedFocus.map(keyword => `
                <div class="suggestion-item">
                    <span class="suggestion-text">${escapeHtml(keyword.keyword)}</span>
                    <span class="suggestion-score">${keyword.opportunity || 0}</span>
                </div>
            `).join('');
        } else {
            elements.suggestionsList.innerHTML = '<div class="no-data">暂无建议</div>';
        }
    }
    
    function updateOutputUI() {
        if (!currentState.rewriteResult) return;
        
        const result = currentState.rewriteResult;
        
        // 更新SEO元数据
        elements.seoTitle.textContent = result.seoTitle || '未生成';
        elements.metaDescription.textContent = result.metaDescription || '未生成';
        
        // 更新内容
        if (result.content) {
            const contentText = stripHtmlTags(result.content);
            const wordCount = contentText.split(/\s+/).length;
            const charCount = contentText.length;
            
            elements.outputWords.textContent = `${wordCount} 字`;
            elements.outputChars.textContent = `${charCount} 字符`;
            
            elements.contentOutput.innerHTML = `
                <div style="font-size: 13px; line-height: 1.6;">
                    ${result.content}
                </div>
            `;
        }
    }
    
    function updateContentTab() {
        // 根据是否有内容更新UI状态
        const hasContent = !!currentState.capturedContent;
        elements.clearContentBtn.disabled = !hasContent;
        elements.copyContentBtn.disabled = !hasContent;
        elements.getFullArticleBtn2.disabled = !hasContent || currentState.isLoading;
        
        if (hasContent) {
            updateContentPreview();
        }
    }
    
    function updateAnalysisTab() {
        const hasAnalysis = !!currentState.analysisResult;
        elements.runAnalysisBtn.disabled = !currentState.capturedContent || currentState.isLoading;
    }
    
    function updateRewriteTab() {
        const hasContent = !!currentState.capturedContent;
        elements.startRewriteBtn.disabled = !hasContent || currentState.isLoading || !currentState.apiKeyConfigured;
        
        if (hasContent && !elements.targetKeywords.value) {
            // 尝试从标题提取关键词
            const title = currentState.capturedContent.title;
            if (title) {
                const keywords = extractKeywordsFromTitle(title);
                if (keywords) {
                    elements.targetKeywords.value = keywords;
                }
            }
        }
    }
    
    function updateOutputTab() {
        const hasOutput = !!currentState.rewriteResult;
        elements.copyAllBtn.disabled = !hasOutput;
        elements.exportHtmlBtn.disabled = !hasOutput;
        elements.copyContentOutputBtn.disabled = !hasOutput;
    }
    
    function updateApiStatus(isConfigured) {
        const apiStatus = elements.apiStatus;
        const statusIcon = apiStatus.querySelector('.fa-circle');
        
        if (isConfigured) {
            apiStatus.innerHTML = '<i class="fas fa-circle status-online"></i> API: 已配置';
            statusIcon.classList.add('status-online');
            statusIcon.classList.remove('status-offline');
        } else {
            apiStatus.innerHTML = '<i class="fas fa-circle status-offline"></i> API: 未配置';
            statusIcon.classList.add('status-offline');
            statusIcon.classList.remove('status-online');
        }
    }
    
    // ==================== 工具函数 ====================
    function showLoading(text = '处理中...', details = '') {
        currentState.isLoading = true;
        elements.loadingText.textContent = text;
        elements.loadingDetails.textContent = details;
        elements.progressWrapper.style.display = 'none';
        elements.loadingOverlay.style.display = 'flex';
        updateStatus('loading', text);
    }
    
    function hideLoading() {
        currentState.isLoading = false;
        elements.loadingOverlay.style.display = 'none';
        updateStatus('online', '已连接');
    }
    
    function showNotification(message, type = 'info') {
        const notificationsContainer = document.getElementById('notificationsContainer');
        if (!notificationsContainer) return;
        
        // 类型图标映射
        const iconMap = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };
        
        // 类型颜色映射
        const colorMap = {
            success: '#10b981',
            error: '#ef4444',
            warning: '#f59e0b',
            info: '#3b82f6'
        };
        
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-icon">
                <i class="fas fa-${iconMap[type] || 'info-circle'}"></i>
            </div>
            <div class="notification-content">${escapeHtml(message)}</div>
            <button class="notification-close">&times;</button>
        `;
        
        // 添加样式
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${colorMap[type] || '#3b82f6'};
            color: white;
            padding: 12px 16px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 500;
            display: flex;
            align-items: center;
            gap: 10px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 3000;
            animation: slideIn 0.3s ease;
            max-width: 300px;
        `;
        
        // 添加图标样式
        notification.querySelector('.notification-icon').style.cssText = `
            font-size: 16px;
        `;
        
        notification.querySelector('.notification-content').style.cssText = `
            flex: 1;
        `;
        
        notification.querySelector('.notification-close').style.cssText = `
            background: none;
            border: none;
            color: white;
            font-size: 18px;
            cursor: pointer;
            opacity: 0.8;
            padding: 0;
            width: 24px;
            height: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 4px;
        `;
        
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        });
        
        notificationsContainer.appendChild(notification);
        
        // 自动移除
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.parentNode.removeChild(notification);
                    }
                }, 300);
            }
        }, 5000);
    }
    
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    function stripHtmlTags(html) {
        const div = document.createElement('div');
        div.innerHTML = html;
        return div.textContent || div.innerText || '';
    }
    
    function extractKeywordsFromTitle(title) {
        if (!title) return '';
        
        // 移除常见停用词
        const stopWords = ['的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都',
                          'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by'];
        
        const words = title.toLowerCase()
            .replace(/[^\w\s\u4e00-\u9fa5]/g, ' ')
            .split(/\s+/)
            .filter(word => word.length > 2 && !stopWords.includes(word));
        
        return words.slice(0, 3).join(', ');
    }
    
    function switchTab(tabName) {
        // 更新标签按钮
        elements.tabs.forEach(tab => {
            if (tab.getAttribute('data-tab') === tabName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });
        
        // 更新标签内容
        elements.tabContents.forEach(content => {
            if (content.id === `${tabName}Tab`) {
                content.classList.add('active');
            } else {
                content.classList.remove('active');
            }
        });
        
        currentState.currentTab = tabName;
    }
    
    function showModal(modal) {
        modal.style.display = 'flex';
    }
    
    function closeModal(modal) {
        modal.style.display = 'none';
    }
    
    async function copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (error) {
            console.error('复制失败:', error);
            
            // 备用方法
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            
            try {
                document.execCommand('copy');
                document.body.removeChild(textarea);
                return true;
            } catch (err) {
                document.body.removeChild(textarea);
                return false;
            }
        }
    }
    
    // ==================== 事件监听器 ====================
    function setupEventListeners() {
        // 标签页切换
        elements.tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const tabName = tab.getAttribute('data-tab');
                switchTab(tabName);
            });
        });
        
        // 快速操作按钮
        elements.quickCaptureBtn.addEventListener('click', capturePageContent);
        elements.getFullArticleBtn.addEventListener('click', getFullArticle);
        
        // 内容标签页
        elements.captureContentBtn.addEventListener('click', capturePageContent);
        elements.getFullArticleBtn2.addEventListener('click', getFullArticle);
        elements.clearContentBtn.addEventListener('click', () => {
            currentState.capturedContent = null;
            currentState.analysisResult = null;
            currentState.rewriteResult = null;
            updateUI();
            showNotification('内容已清除', 'info');
        });
        elements.copyContentBtn.addEventListener('click', async () => {
            if (currentState.capturedContent) {
                const success = await copyToClipboard(currentState.capturedContent.text);
                if (success) {
                    showNotification('文本已复制到剪贴板', 'success');
                } else {
                    showNotification('复制失败', 'error');
                }
            }
        });
        
        // 分析标签页
        elements.runAnalysisBtn.addEventListener('click', analyzeContent);
        
        // 重写标签页
        elements.startRewriteBtn.addEventListener('click', rewriteContent);
        
        // 输出标签页
        elements.copyAllBtn.addEventListener('click', async () => {
            if (currentState.rewriteResult) {
                const content = `
SEO标题: ${currentState.rewriteResult.seoTitle}

Meta描述: ${currentState.rewriteResult.metaDescription}

内容:
${stripHtmlTags(currentState.rewriteResult.content)}
                `.trim();
                
                const success = await copyToClipboard(content);
                if (success) {
                    showNotification('所有内容已复制', 'success');
                }
            }
        });
        
        elements.exportHtmlBtn.addEventListener('click', () => {
            if (currentState.rewriteResult) {
                const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${currentState.rewriteResult.seoTitle || 'SEO优化内容'}</title>
    <meta name="description" content="${currentState.rewriteResult.metaDescription || ''}">
</head>
<body>
    ${currentState.rewriteResult.content || ''}
</body>
</html>
                `.trim();
                
                const blob = new Blob([html], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'seo-optimized-content.html';
                a.click();
                URL.revokeObjectURL(url);
                
                showNotification('HTML文件已导出', 'success');
            }
        });
        
        elements.copyContentOutputBtn.addEventListener('click', async () => {
            if (currentState.rewriteResult && currentState.rewriteResult.content) {
                const success = await copyToClipboard(currentState.rewriteResult.content);
                if (success) {
                    showNotification('HTML内容已复制', 'success');
                }
            }
        });
        
        // 页眉按钮
        elements.refreshBtn.addEventListener('click', () => {
            updateCurrentTabInfo();
            showNotification('页面信息已刷新', 'info');
        });
        
        elements.settingsBtn.addEventListener('click', () => {
            showModal(elements.settingsModal);
        });
        
        // 页脚按钮
        elements.helpBtn.addEventListener('click', () => {
            showModal(elements.helpModal);
        });
        
        elements.feedbackBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: 'https://github.com/your-repo/issues' });
        });
        
        // 设置模态框
        elements.closeSettingsBtn.addEventListener('click', () => {
            closeModal(elements.settingsModal);
        });
        
        elements.toggleApiKeyBtn.addEventListener('click', () => {
            const input = elements.apiKeyInput;
            const icon = elements.toggleApiKeyBtn.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.className = 'fas fa-eye-slash';
            } else {
                input.type = 'password';
                icon.className = 'fas fa-eye';
            }
        });
        
        elements.testApiBtn.addEventListener('click', async () => {
            const apiKey = elements.apiKeyInput.value.trim();
            if (!apiKey) {
                showNotification('请输入API密钥', 'warning');
                return;
            }
            
            showLoading('测试API连接...');
            
            try {
                // 简单测试：尝试调用API
                const testResponse = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${apiKey}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        model: 'qwen-turbo',
                        input: {
                            messages: [
                                { role: 'user', content: 'Hello' }
                            ]
                        },
                        parameters: {
                            result_format: 'message',
                            max_tokens: 10
                        }
                    })
                });
                
                if (testResponse.ok) {
                    showNotification('API连接测试成功', 'success');
                    updateApiStatus(true);
                } else {
                    throw new Error(`API返回状态: ${testResponse.status}`);
                }
            } catch (error) {
                showNotification(`API连接测试失败: ${error.message}`, 'error');
            } finally {
                hideLoading();
            }
        });
        
        elements.saveSettingsBtn.addEventListener('click', saveSettings);
        
        // 帮助模态框
        elements.closeHelpBtn.addEventListener('click', () => {
            closeModal(elements.helpModal);
        });
        
        // 点击模态框外部关闭
        [elements.settingsModal, elements.helpModal].forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closeModal(modal);
                }
            });
        });
        
        // 复制按钮（动态生成的）
        document.addEventListener('click', async (e) => {
            if (e.target.closest('.copy-btn')) {
                const button = e.target.closest('.copy-btn');
                const target = button.getAttribute('data-target');
                const contentElement = document.getElementById(target);
                
                if (contentElement) {
                    const text = contentElement.textContent.trim();
                    if (text && text !== 'Not generated yet' && text !== '尚未生成') {
                        const success = await copyToClipboard(text);
                        if (success) {
                            // 添加复制成功效果
                            const originalHTML = button.innerHTML;
                            button.innerHTML = '<i class="fas fa-check"></i>';
                            button.classList.add('copy-success');
                            
                            setTimeout(() => {
                                button.innerHTML = originalHTML;
                                button.classList.remove('copy-success');
                            }, 2000);
                            
                            showNotification('已复制到剪贴板', 'success');
                        }
                    }
                }
            }
        });
        
        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            // Ctrl+Enter 开始重写
            if (e.ctrlKey && e.key === 'Enter') {
                if (currentState.currentTab === 'rewrite') {
                    e.preventDefault();
                    elements.startRewriteBtn.click();
                }
            }
            
            // Esc 关闭模态框
            if (e.key === 'Escape') {
                if (elements.settingsModal.style.display === 'flex') {
                    closeModal(elements.settingsModal);
                }
                if (elements.helpModal.style.display === 'flex') {
                    closeModal(elements.helpModal);
                }
            }
        });
        
        // 窗口卸载时清理
        window.addEventListener('beforeunload', () => {
            // 清理状态
            currentState.isLoading = false;
            currentState.isExtractingFullArticle = false;
        });
    }
    
    // ==================== 启动初始化 ====================
    init();
});