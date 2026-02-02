// SEO Content Rewriter Content Script - 增强版
// Version: 2.0.2

console.log('SEO Content Rewriter content script loaded');

// 全局状态
let contentExtractor = null;

// 监听消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Content script received message:', request.action);
    
    switch (request.action) {
        case 'getPageContent':
            handleGetPageContent(sendResponse);
            return true;
            
        case 'getFullArticle':
            handleGetFullArticle(sendResponse);
            return true;
            
        case 'ping':
            sendResponse({ success: true, message: 'Content script is alive' });
            return true;
            
        case 'showNotification':
            showNotification(request.message);
            sendResponse({ success: true });
            return true;
            
        default:
            sendResponse({ success: false, error: 'Unknown action' });
            return false;
    }
});

// 处理获取页面内容请求
async function handleGetPageContent(sendResponse) {
    try {
        console.log('开始提取页面内容');
        
        // 使用增强的内容提取器
        if (!contentExtractor) {
            contentExtractor = new ContentExtractor();
        }
        
        const content = await contentExtractor.extractContent();
        
        console.log('页面内容提取完成:', {
            url: content.url,
            wordCount: content.wordCount,
            platform: content.platform
        });
        
        sendResponse({
            success: true,
            content: content
        });
        
    } catch (error) {
        console.error('提取页面内容错误:', error);
        sendResponse({
            success: false,
            error: error.message,
            stack: error.stack
        });
    }
}

// 处理获取完整文章请求
async function handleGetFullArticle(sendResponse) {
    try {
        console.log('开始获取完整文章');
        
        if (!contentExtractor) {
            contentExtractor = new ContentExtractor();
        }
        
        const content = await contentExtractor.extractFullArticle();
        
        console.log('完整文章提取完成:', {
            url: content.url,
            wordCount: content.wordCount,
            hasFullContent: content.isFullArticle
        });
        
        sendResponse({
            success: true,
            content: content
        });
        
    } catch (error) {
        console.error('获取完整文章错误:', error);
        sendResponse({
            success: false,
            error: error.message
        });
    }
}

// ==================== 增强的内容提取器类 ====================

class ContentExtractor {
    constructor() {
        this.maxScrollAttempts = 10;
        this.scrollDelay = 1000;
        this.currentPage = 1;
        this.totalPages = 1;
        this.platform = 'generic';
        this.isExtracting = false;
    }
    
    // 主提取方法
    async extractContent() {
        if (this.isExtracting) {
            throw new Error('正在提取内容，请稍候');
        }
        
        this.isExtracting = true;
        
        try {
            // 检测平台
            this.platform = this.detectPlatform();
            console.log('检测到平台:', this.platform);
            
            // 获取基本页面信息
            const basicInfo = this.getBasicInfo();
            
            // 尝试获取完整内容
            let content = await this.tryExtractFullContent();
            
            // 如果内容太少，尝试滚动加载
            if (content.text.length < 1000) {
                console.log('内容较少，尝试滚动加载...');
                content = await this.extractWithScroll();
            }
            
            // 合并结果
            const result = {
                ...basicInfo,
                ...content,
                platform: this.platform,
                extractionMethod: content.extractionMethod,
                isFullArticle: content.isFullArticle || false
            };
            
            return result;
            
        } finally {
            this.isExtracting = false;
        }
    }
    
    // 获取完整文章（包含滚动和分页）
    async extractFullArticle() {
        console.log('开始提取完整文章...');
        
        // 获取初始内容
        let fullContent = await this.extractContent();
        
        // 检查是否需要滚动加载更多
        if (this.shouldScrollForMore()) {
            console.log('检测到需要滚动加载更多内容');
            const scrolledContent = await this.scrollAndExtract();
            
            // 合并内容
            if (scrolledContent.text.length > fullContent.text.length) {
                fullContent = {
                    ...fullContent,
                    html: fullContent.html + scrolledContent.html,
                    text: fullContent.text + '\n\n' + scrolledContent.text,
                    wordCount: this.countWords(fullContent.text + scrolledContent.text),
                    isFullArticle: true
                };
            }
        }
        
        // 检查分页
        if (this.hasPagination()) {
            console.log('检测到分页内容');
            const paginatedContent = await this.extractPaginatedContent();
            
            if (paginatedContent.text.length > fullContent.text.length) {
                fullContent = {
                    ...fullContent,
                    html: fullContent.html + paginatedContent.html,
                    text: fullContent.text + '\n\n' + paginatedContent.text,
                    wordCount: this.countWords(fullContent.text + paginatedContent.text),
                    isFullArticle: true
                };
            }
        }
        
        // 最终清理
        fullContent.text = this.cleanText(fullContent.text);
        fullContent.wordCount = this.countWords(fullContent.text);
        
        console.log('完整文章提取完成，总字数:', fullContent.wordCount);
        
        return fullContent;
    }
    
    // 检测平台
    detectPlatform() {
        const url = window.location.href.toLowerCase();
        const html = document.documentElement.innerHTML.toLowerCase();
        
        // WordPress
        if (html.includes('wordpress') || 
            html.includes('wp-content') || 
            html.includes('wp-includes') ||
            document.querySelector('.wp-block') ||
            document.querySelector('.entry-content') ||
            document.querySelector('.post-content') ||
            document.querySelector('.article-content')) {
            return 'wordpress';
        }
        
        // Shopify
        if (html.includes('shopify') || 
            document.querySelector('.shopify-section') ||
            document.querySelector('[data-shopify]') ||
            document.querySelector('.product-single') ||
            url.includes('.myshopify.com')) {
            return 'shopify';
        }
        
        // Medium
        if (url.includes('medium.com') || 
            document.querySelector('.medium') ||
            document.querySelector('.postArticle') ||
            document.querySelector('.section-content') ||
            document.querySelector('.meteredContent')) {
            return 'medium';
        }
        
        // 头条/公众号
        if (url.includes('mp.weixin.qq.com') || 
            document.querySelector('.rich_media_content') ||
            document.querySelector('.article-content')) {
            return 'wechat';
        }
        
        // 知乎
        if (url.includes('zhihu.com') || 
            document.querySelector('.QuestionPage') ||
            document.querySelector('.Post-RichTextContainer')) {
            return 'zhihu';
        }
        
        // CSDN
        if (url.includes('csdn.net') || 
            document.querySelector('.blog-content-box') ||
            document.querySelector('#content_views')) {
            return 'csdn';
        }
        
        // 简书
        if (url.includes('jianshu.com') || 
            document.querySelector('.post') ||
            document.querySelector('.article')) {
            return 'jianshu';
        }
        
        return 'generic';
    }
    
    // 获取基本信息
    getBasicInfo() {
        return {
            title: document.title || '',
            url: window.location.href,
            h1: document.querySelector('h1')?.textContent?.trim() || '',
            metaDescription: document.querySelector('meta[name="description"]')?.content || '',
            timestamp: new Date().toISOString()
        };
    }
    
    // 尝试提取完整内容
    async tryExtractFullContent() {
        console.log('尝试提取完整内容...');
        
        // 平台特定的提取方法
        let content = null;
        
        switch (this.platform) {
            case 'wordpress':
                content = this.extractWordPressContent();
                break;
            case 'shopify':
                content = this.extractShopifyContent();
                break;
            case 'medium':
                content = await this.extractMediumContent();
                break;
            case 'wechat':
                content = this.extractWeChatContent();
                break;
            case 'zhihu':
                content = this.extractZhihuContent();
                break;
            case 'csdn':
                content = this.extractCSDNContent();
                break;
            case 'jianshu':
                content = this.extractJianshuContent();
                break;
            default:
                content = this.extractGenericContent();
        }
        
        // 检查内容是否完整
        const isFull = this.isContentComplete(content.text);
        content.isFullArticle = isFull;
        content.extractionMethod = this.platform;
        
        return content;
    }
    
    // WordPress内容提取
    extractWordPressContent() {
        console.log('提取WordPress内容');
        
        // WordPress内容选择器（按优先级）
        const selectors = [
            '.entry-content',
            '.post-content',
            '.article-content',
            '.content-area',
            '.site-content',
            '.post-inner',
            '.single-content',
            '.main-content',
            'article',
            'main'
        ];
        
        let contentElement = null;
        
        for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
                if (element.textContent && element.textContent.trim().length > 300) {
                    contentElement = element;
                    break;
                }
            }
            if (contentElement) break;
        }
        
        if (!contentElement) {
            return this.extractGenericContent();
        }
        
        return this.cleanAndExtract(contentElement);
    }
    
    // Shopify内容提取
    extractShopifyContent() {
        console.log('提取Shopify内容');
        
        const selectors = [
            '.article__content',
            '.rte',
            '.product-description',
            '.product-single__description',
            '.page-content',
            'article',
            'main'
        ];
        
        let contentElement = null;
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent && element.textContent.trim().length > 300) {
                contentElement = element;
                break;
            }
        }
        
        if (!contentElement) {
            return this.extractGenericContent();
        }
        
        return this.cleanAndExtract(contentElement);
    }
    
    // Medium内容提取（需要处理付费墙和滚动加载）
    async extractMediumContent() {
        console.log('提取Medium内容');
        
        // Medium的内容可能在多个元素中
        const contentParts = [];
        const contentElements = document.querySelectorAll('.section-content, .postArticle-content, .paragraph');
        
        for (const element of contentElements) {
            const text = element.textContent.trim();
            if (text.length > 100) {
                const cleaned = this.cleanElement(element);
                contentParts.push(cleaned);
            }
        }
        
        if (contentParts.length === 0) {
            return this.extractGenericContent();
        }
        
        // 合并所有内容
        const html = contentParts.map(c => c.html).join('\n');
        const text = contentParts.map(c => c.text).join('\n\n');
        
        return {
            html: html,
            text: text,
            wordCount: this.countWords(text),
            extractionMethod: 'medium'
        };
    }
    
    // 微信内容提取
    extractWeChatContent() {
        console.log('提取微信内容');
        
        const selectors = [
            '.rich_media_content',
            '.article-content',
            '#js_content',
            '.content'
        ];
        
        let contentElement = null;
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent && element.textContent.trim().length > 300) {
                contentElement = element;
                break;
            }
        }
        
        if (!contentElement) {
            return this.extractGenericContent();
        }
        
        return this.cleanAndExtract(contentElement);
    }
    
    // 知乎内容提取
    extractZhihuContent() {
        console.log('提取知乎内容');
        
        const selectors = [
            '.Post-RichTextContainer',
            '.QuestionAnswer-content',
            '.ContentItem-answer',
            '.RichContent-inner'
        ];
        
        let contentElement = null;
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent && element.textContent.trim().length > 300) {
                contentElement = element;
                break;
            }
        }
        
        if (!contentElement) {
            return this.extractGenericContent();
        }
        
        return this.cleanAndExtract(contentElement);
    }
    
    // CSDN内容提取
    extractCSDNContent() {
        console.log('提取CSDN内容');
        
        const selectors = [
            '#content_views',
            '.blog-content-box',
            '.article_content',
            '.htmledit_views'
        ];
        
        let contentElement = null;
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent && element.textContent.trim().length > 300) {
                contentElement = element;
                break;
            }
        }
        
        if (!contentElement) {
            return this.extractGenericContent();
        }
        
        return this.cleanAndExtract(contentElement);
    }
    
    // 简书内容提取
    extractJianshuContent() {
        console.log('提取简书内容');
        
        const selectors = [
            '.post',
            '.article',
            '.show-content',
            '.note-content'
        ];
        
        let contentElement = null;
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent && element.textContent.trim().length > 300) {
                contentElement = element;
                break;
            }
        }
        
        if (!contentElement) {
            return this.extractGenericContent();
        }
        
        return this.cleanAndExtract(contentElement);
    }
    
    // 通用内容提取
    extractGenericContent() {
        console.log('提取通用内容');
        
        // 尝试多种策略
        let content = this.extractByCommonSelectors();
        
        if (content.text.length < 500) {
            console.log('通用选择器内容较少，尝试备用方法');
            content = this.extractByReadability();
        }
        
        if (content.text.length < 300) {
            console.log('备用方法内容仍然较少，使用body内容');
            content = this.extractBodyContent();
        }
        
        return content;
    }
    
    // 通用选择器提取
    extractByCommonSelectors() {
        const selectors = [
            'article',
            'main',
            '[role="main"]',
            '.content',
            '.main-content',
            '.post-content',
            '.article-content',
            '.story-content',
            '.entry-content',
            '#content',
            '.post',
            '.blog-post',
            '.article'
        ];
        
        let bestElement = null;
        let maxTextLength = 0;
        
        for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
                const textLength = element.textContent.trim().length;
                if (textLength > maxTextLength) {
                    maxTextLength = textLength;
                    bestElement = element;
                }
            }
        }
        
        if (bestElement) {
            return this.cleanAndExtract(bestElement);
        }
        
        return { html: '', text: '', wordCount: 0 };
    }
    
    // 可读性算法提取
    extractByReadability() {
        // 简化版可读性算法
        const body = document.body.cloneNode(true);
        
        // 移除不需要的元素
        const unwantedSelectors = [
            'script', 'style', 'nav', 'footer', 'aside', 'header',
            '.comments', '.comment-section', '.ad', '.advertisement',
            'iframe', 'form', '.sidebar', '.widget', '.navigation',
            '.share-buttons', '.social-share', '.related-posts'
        ];
        
        unwantedSelectors.forEach(selector => {
            body.querySelectorAll(selector).forEach(el => el.remove());
        });
        
        // 计算每个元素的得分
        const elements = body.querySelectorAll('p, div, section, article');
        let bestElement = null;
        let bestScore = 0;
        
        elements.forEach(element => {
            const text = element.textContent.trim();
            if (text.length < 100) return;
            
            // 计算得分：文本长度 + 链接密度惩罚
            const linkCount = element.querySelectorAll('a').length;
            const textLength = text.length;
            const linkDensity = linkCount / (textLength / 100);
            
            let score = textLength;
            if (linkDensity > 10) {
                score *= 0.5; // 高链接密度惩罚
            }
            
            if (score > bestScore) {
                bestScore = score;
                bestElement = element;
            }
        });
        
        if (bestElement) {
            return this.cleanAndExtract(bestElement);
        }
        
        return { html: '', text: '', wordCount: 0 };
    }
    
    // 提取body内容
    extractBodyContent() {
        const body = document.body.cloneNode(true);
        return this.cleanAndExtract(body);
    }
    
    // 清理和提取元素内容
    cleanAndExtract(element) {
        if (!element) {
            return { html: '', text: '', wordCount: 0 };
        }
        
        const clone = element.cloneNode(true);
        
        // 移除不需要的元素
        this.removeUnwantedElements(clone);
        
        // 获取HTML和文本
        const html = clone.innerHTML;
        const text = this.elementToText(clone);
        
        return {
            html: html,
            text: text,
            wordCount: this.countWords(text)
        };
    }
    
    // 清理单个元素
    cleanElement(element) {
        const clone = element.cloneNode(true);
        this.removeUnwantedElements(clone);
        
        return {
            html: clone.innerHTML,
            text: this.elementToText(clone)
        };
    }
    
    // 移除不需要的元素
    removeUnwantedElements(element) {
        const selectors = [
            // 脚本和样式
            'script', 'style', 'link', 'meta', 'noscript',
            
            // 导航和页脚
            'nav', 'footer', 'header', 'aside',
            
            // 广告
            '.ad', '.advertisement', '.ads', '.ad-container',
            '.sponsored', '.promo', '.affiliate',
            
            // 社交分享
            '.share', '.social-share', '.share-buttons',
            
            // 评论
            '.comments', '.comment-section', '.disqus',
            
            // 相关推荐
            '.related', '.related-posts', '.recommended',
            
            // 订阅
            '.newsletter', '.subscribe', '.signup-form',
            
            // 作者信息
            '.author-box', '.author-bio',
            
            // 分类标签
            '.tags', '.categories',
            
            // 导航元素
            '.breadcrumb', '.pagination',
            
            // 小部件
            '.widget', '.sidebar',
            
            // 隐藏元素
            '.hidden', '[style*="display:none"]', '[style*="display: none"]'
        ];
        
        selectors.forEach(selector => {
            element.querySelectorAll(selector).forEach(el => {
                if (el.parentNode) {
                    el.parentNode.removeChild(el);
                }
            });
        });
        
        // 移除空元素
        element.querySelectorAll('*').forEach(el => {
            if (!el.textContent.trim() && el.children.length === 0) {
                if (el.parentNode) {
                    el.parentNode.removeChild(el);
                }
            }
        });
    }
    
    // 元素转文本
    elementToText(element) {
        // 创建临时div来获取文本
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = element.innerHTML;
        
        // 进一步清理
        tempDiv.querySelectorAll('script, style, link, meta').forEach(el => el.remove());
        
        // 获取文本并清理
        let text = tempDiv.textContent
            .replace(/\s+/g, ' ')
            .replace(/[\r\n\t]+/g, ' ')
            .replace(/[ \t]{2,}/g, ' ')
            .trim();
        
        // 分割段落
        text = text
            .replace(/([.!?])\s+/g, '$1\n')
            .replace(/\n\s*\n/g, '\n')
            .trim();
        
        return text;
    }
    
    // 滚动提取内容
    async extractWithScroll() {
        console.log('开始滚动提取内容...');
        
        const initialContent = this.extractGenericContent();
        let bestContent = initialContent;
        
        // 滚动几次以加载动态内容
        for (let i = 0; i < this.maxScrollAttempts; i++) {
            // 滚动到底部
            window.scrollTo(0, document.body.scrollHeight);
            
            // 等待内容加载
            await this.sleep(this.scrollDelay);
            
            // 提取当前内容
            const currentContent = this.extractGenericContent();
            
            // 如果内容增加了，更新最佳内容
            if (currentContent.text.length > bestContent.text.length + 100) {
                bestContent = currentContent;
                console.log(`滚动 ${i + 1}: 发现新内容，字数: ${currentContent.wordCount}`);
            } else {
                console.log(`滚动 ${i + 1}: 没有发现新内容`);
                break;
            }
            
            // 检查是否到达底部
            const isAtBottom = this.isAtBottom();
            if (isAtBottom) {
                console.log('已滚动到底部');
                break;
            }
        }
        
        // 滚动回顶部
        window.scrollTo(0, 0);
        
        return bestContent;
    }
    
    // 检查是否需要滚动
    shouldScrollForMore() {
        // 检查是否有"加载更多"、"查看更多"等按钮
        const loadMoreSelectors = [
            'button:contains("加载更多")',
            'button:contains("查看更多")',
            'button:contains("Load More")',
            'button:contains("Show More")',
            '.load-more',
            '.see-more',
            '.more-button'
        ];
        
        for (const selector of loadMoreSelectors) {
            try {
                const elements = document.querySelectorAll(selector);
                if (elements.length > 0) {
                    return true;
                }
            } catch (e) {
                // 忽略选择器错误
            }
        }
        
        // 检查是否有分页
        if (this.hasPagination()) {
            return true;
        }
        
        return false;
    }
    
    // 滚动并提取
    async scrollAndExtract() {
        let allContent = { html: '', text: '', wordCount: 0 };
        
        for (let i = 0; i < this.maxScrollAttempts; i++) {
            // 滚动
            window.scrollTo(0, document.body.scrollHeight);
            await this.sleep(this.scrollDelay);
            
            // 提取当前可见内容
            const currentContent = this.extractGenericContent();
            
            // 检查是否有新内容
            if (currentContent.text.length > allContent.text.length + 50) {
                allContent.html += '\n' + currentContent.html;
                allContent.text += '\n\n' + currentContent.text;
                allContent.wordCount = this.countWords(allContent.text);
                
                console.log(`滚动加载 ${i + 1}: 发现新内容，总字数: ${allContent.wordCount}`);
            } else {
                console.log(`滚动加载 ${i + 1}: 没有新内容`);
                break;
            }
            
            // 检查是否到达底部
            if (this.isAtBottom()) {
                console.log('已到达页面底部');
                break;
            }
        }
        
        return allContent;
    }
    
    // 检查是否有分页
    hasPagination() {
        const paginationSelectors = [
            '.pagination',
            '.page-numbers',
            '.pager',
            '.pages',
            'a[href*="page="]',
            'a[href*="p="]'
        ];
        
        for (const selector of paginationSelectors) {
            if (document.querySelector(selector)) {
                return true;
            }
        }
        
        return false;
    }
    
    // 提取分页内容
    async extractPaginatedContent() {
        console.log('开始提取分页内容...');
        
        let allContent = { html: '', text: '', wordCount: 0 };
        let currentPage = 1;
        const maxPages = 10; // 最大提取页数
        
        // 提取第一页内容
        const firstPageContent = this.extractGenericContent();
        allContent.html = firstPageContent.html;
        allContent.text = firstPageContent.text;
        allContent.wordCount = firstPageContent.wordCount;
        
        console.log(`第1页: ${firstPageContent.wordCount} 字`);
        
        // 尝试提取后续页面
        for (let page = 2; page <= maxPages; page++) {
            // 这里需要根据实际网站的分页结构来定位下一页链接
            // 这是一个简化的示例
            const nextPageUrl = this.getNextPageUrl(page);
            if (!nextPageUrl) break;
            
            console.log(`尝试提取第${page}页: ${nextPageUrl}`);
            
            // 注意：在实际实现中，这里需要导航到下一页并提取内容
            // 但由于内容脚本的限制，这里只做演示
            break;
        }
        
        return allContent;
    }
    
    // 获取下一页URL（示例）
    getNextPageUrl(page) {
        // 这里需要根据实际网站的分页结构来编写
        // 例如：
        // - WordPress: /page/2/
        // - 其他网站: ?page=2
        
        const currentUrl = window.location.href;
        
        // 简单示例：检测URL模式并生成下一页URL
        if (currentUrl.match(/\/page\/(\d+)\//)) {
            return currentUrl.replace(/\/page\/(\d+)\//, `/page/${page}/`);
        } else if (currentUrl.includes('?')) {
            return currentUrl.replace(/([?&])page=\d+/, `$1page=${page}`);
        } else {
            return currentUrl + (currentUrl.includes('?') ? '&' : '?') + `page=${page}`;
        }
    }
    
    // 检查内容是否完整
    isContentComplete(text) {
        const wordCount = this.countWords(text);
        
        // 如果内容超过500字，认为是完整的
        if (wordCount > 500) {
            return true;
        }
        
        // 检查是否有明显的截断
        const truncationIndicators = [
            '...',
            '查看更多',
            '阅读全文',
            'Read More',
            'Continue reading'
        ];
        
        for (const indicator of truncationIndicators) {
            if (text.includes(indicator)) {
                return false;
            }
        }
        
        return wordCount > 100;
    }
    
    // 检查是否到达底部
    isAtBottom() {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight;
        const clientHeight = document.documentElement.clientHeight;
        
        return (scrollTop + clientHeight) >= scrollHeight - 100;
    }
    
    // 清理文本
    cleanText(text) {
        return text
            .replace(/\s+/g, ' ')
            .replace(/[\r\n\t]+/g, ' ')
            .replace(/[ \t]{2,}/g, ' ')
            .trim();
    }
    
    // 统计字数
    countWords(text) {
        if (!text) return 0;
        
        // 支持中英文混合
        const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
        const englishText = text.replace(/[\u4e00-\u9fa5]/g, ' ');
        const englishWords = englishText.trim().split(/\s+/).filter(word => word.length > 0).length;
        
        return chineseChars + englishWords;
    }
    
    // 睡眠函数
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 显示通知
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #4F46E5, #7C3AED);
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        font-weight: 500;
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease;
        max-width: 300px;
    `;
    
    notification.textContent = message;
    
    // 添加动画
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);
    
    // 3秒后移除
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
            if (style.parentNode) {
                style.parentNode.removeChild(style);
            }
        }, 300);
    }, 3000);
}

// 初始化
console.log('SEO Content Rewriter content script initialization complete');

// 发送就绪信号
setTimeout(() => {
    chrome.runtime.sendMessage({ 
        action: 'contentScriptReady',
        url: window.location.href 
    }).catch(error => {
        console.log('无法发送就绪信号:', error.message);
    });
}, 1000);