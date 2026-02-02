// extractFullArticle.js
// 完整文章提取器 - 将被注入到页面中

function extractFullArticle() {
    console.log('开始提取完整文章...');
    
    class FullArticleExtractor {
        constructor() {
            this.maxScrollAttempts = 20; // 增加滚动次数
            this.scrollDelay = 2000; // 增加延迟时间
            this.contentBuffer = [];
            this.lastContentLength = 0;
            this.stableCount = 0;
            this.maxStableCount = 3;
            this.totalScrolls = 0;
            this.collectedContent = new Set(); // 用于去重
        }
        
        async extract() {
            try {
                console.log('🚀 开始提取完整文章流程');
                
                // 第一步：提取初始内容
                console.log('📄 步骤1: 提取初始内容');
                const initialContent = this.extractCurrentContent();
                this.contentBuffer.push(initialContent);
                this.collectedContent.add(initialContent);
                console.log(`初始内容长度: ${initialContent.length} 字符`);
                
                // 第二步：深度滚动加载
                console.log('📜 步骤2: 深度滚动加载');
                await this.deepScrollAndCollect();
                
                // 第三步：智能点击所有可能的内容加载按钮
                console.log('🔘 步骤3: 智能点击加载按钮');
                await this.smartClickLoadButtons();
                
                // 第四步：再次滚动以确保收集所有内容
                console.log('🔄 步骤4: 最终滚动确认');
                await this.finalScrollCheck();
                
                // 第五步：合并和优化内容
                console.log('🧩 步骤5: 合并和优化内容');
                const finalContent = this.mergeAndOptimizeContent();
                
                console.log('✅ 完整文章提取完成');
                console.log(`最终内容长度: ${finalContent.length} 字符`);
                console.log(`总滚动次数: ${this.totalScrolls}`);
                
                return finalContent;
                
            } catch (error) {
                console.error('❌ 提取完整文章时出错:', error);
                throw error;
            }
        }
        
        // 提取当前可见内容
        extractCurrentContent() {
            console.log('正在提取当前可见内容...');
            
            let bestContent = '';
            let maxLength = 0;
            
            // 策略1: 查找主要内容容器
            const mainContainers = [
                // 通用容器
                'article', 'main', '[role="main"]',
                
                // WordPress
                '.entry-content', '.post-content', '.article-content',
                '.content-area', '.single-content',
                
                // Shopify/电商
                '.product-description', '.rte', '.page-content',
                
                // 新闻/博客
                '.story-content', '.post-body', '.article-body',
                '.content-body', '.post-content',
                
                // 中文网站
                '.article-content', '.content-main', '.main-content',
                '.article-detail', '.detail-content',
                
                // 特定平台
                '#content', '.content', '.main', '.body'
            ];
            
            for (const selector of mainContainers) {
                try {
                    const elements = document.querySelectorAll(selector);
                    elements.forEach(element => {
                        const content = this.extractContentFromElement(element);
                        if (content.length > maxLength && content.length > 500) {
                            maxLength = content.length;
                            bestContent = content;
                            console.log(`找到更好内容容器: ${selector}, 长度: ${content.length}`);
                        }
                    });
                } catch (e) {
                    // 忽略选择器错误
                }
            }
            
            // 策略2: 如果没找到，使用智能内容发现
            if (bestContent.length < 1000) {
                console.log('主要容器内容不足，使用智能发现...');
                bestContent = this.intelligentContentDiscovery();
            }
            
            // 策略3: 提取所有文本段落
            if (bestContent.length < 500) {
                console.log('智能发现内容不足，提取所有段落...');
                bestContent = this.extractAllMeaningfulParagraphs();
            }
            
            return bestContent || document.body.textContent;
        }
        
        // 从元素提取内容
        extractContentFromElement(element) {
            const clone = element.cloneNode(true);
            
            // 移除不需要的元素
            this.removeUnwantedElements(clone);
            
            // 获取文本内容
            let text = clone.textContent
                .replace(/\s+/g, ' ')
                .replace(/[\r\n\t]+/g, ' ')
                .trim();
            
            // 清理文本
            text = this.cleanText(text);
            
            return text;
        }
        
        // 智能内容发现
        intelligentContentDiscovery() {
            console.log('执行智能内容发现...');
            
            // 查找所有可能的文本容器
            const allElements = document.querySelectorAll('div, section, article, main, p');
            let bestContent = '';
            let bestScore = 0;
            
            allElements.forEach(element => {
                // 跳过小元素
                if (element.textContent.length < 300) return;
                
                // 计算得分
                let score = this.calculateContentScore(element);
                
                // 如果得分更高，更新最佳内容
                if (score > bestScore) {
                    bestScore = score;
                    bestContent = this.extractContentFromElement(element);
                    console.log(`发现高分内容: 得分=${score}, 长度=${bestContent.length}`);
                }
            });
            
            return bestContent;
        }
        
        // 计算内容得分
        calculateContentScore(element) {
            let score = 0;
            const text = element.textContent;
            
            // 基础得分：文本长度
            score += Math.min(text.length, 5000) / 100;
            
            // 段落密度奖励（更多段落通常意味着更好内容）
            const paragraphCount = element.querySelectorAll('p').length;
            score += paragraphCount * 5;
            
            // 链接密度惩罚（太多链接可能是导航或广告）
            const linkCount = element.querySelectorAll('a').length;
            const linkDensity = linkCount / (text.length / 1000);
            if (linkDensity > 10) score -= 50;
            
            // 图片数量奖励（文章通常有图片）
            const imageCount = element.querySelectorAll('img').length;
            score += imageCount * 3;
            
            // 标题数量奖励（结构化内容）
            const headingCount = element.querySelectorAll('h1, h2, h3, h4, h5, h6').length;
            score += headingCount * 4;
            
            // 排除广告和导航类
            const className = element.className.toLowerCase();
            const id = element.id.toLowerCase();
            
            if (className.includes('ad') || id.includes('ad') ||
                className.includes('nav') || id.includes('nav') ||
                className.includes('footer') || id.includes('footer') ||
                className.includes('sidebar') || id.includes('sidebar') ||
                className.includes('banner') || id.includes('banner')) {
                score -= 100;
            }
            
            return Math.max(score, 0);
        }
        
        // 提取所有有意义的段落
        extractAllMeaningfulParagraphs() {
            console.log('提取所有有意义段落...');
            
            const paragraphs = document.querySelectorAll('p');
            let content = '';
            let collected = 0;
            
            paragraphs.forEach(p => {
                const text = p.textContent.trim();
                
                // 过滤条件
                if (text.length > 50 && // 足够长
                    !this.isAdvertisement(text) && // 不是广告
                    !this.isNavigation(text) && // 不是导航
                    !this.isCopyright(text)) { // 不是版权信息
                    
                    content += text + '\n\n';
                    collected++;
                }
            });
            
            console.log(`收集了 ${collected} 个段落`);
            return content;
        }
        
        // 深度滚动收集
        async deepScrollAndCollect() {
            console.log('开始深度滚动收集...');
            
            let previousHeight = document.documentElement.scrollHeight;
            let consecutiveNoChange = 0;
            const maxNoChange = 3;
            
            for (let i = 0; i < this.maxScrollAttempts; i++) {
                this.totalScrolls++;
                console.log(`滚动尝试 ${i + 1}/${this.maxScrollAttempts}`);
                
                // 记录滚动前的内容
                const contentBefore = this.extractCurrentContent();
                const beforeLength = contentBefore.length;
                
                // 滚动到不同位置（避免固定位置滚动）
                const scrollPercentage = 0.7 + (Math.random() * 0.2); // 70%-90%
                const scrollPosition = window.pageYOffset + (window.innerHeight * scrollPercentage);
                
                console.log(`滚动到位置: ${Math.round(scrollPosition)}px`);
                window.scrollTo(0, scrollPosition);
                
                // 随机延迟，模拟人类行为
                const delay = this.scrollDelay + (Math.random() * 1000);
                await this.sleep(delay);
                
                // 检查页面高度是否变化
                const currentHeight = document.documentElement.scrollHeight;
                if (currentHeight === previousHeight) {
                    consecutiveNoChange++;
                    console.log(`页面高度未变化 (${consecutiveNoChange}/${maxNoChange})`);
                } else {
                    consecutiveNoChange = 0;
                    previousHeight = currentHeight;
                    console.log(`页面高度变化: ${currentHeight}px`);
                }
                
                // 提取新内容
                const contentAfter = this.extractCurrentContent();
                const afterLength = contentAfter.length;
                
                // 计算内容增加量
                const contentAdded = afterLength - beforeLength;
                
                if (contentAdded > 100) {
                    console.log(`✅ 发现新内容: +${contentAdded} 字符`);
                    
                    // 只添加新内容部分
                    const newContent = contentAfter.substring(beforeLength);
                    if (newContent.length > 50) {
                        this.contentBuffer.push(newContent);
                        this.collectedContent.add(newContent);
                    }
                    
                    this.stableCount = 0;
                } else {
                    this.stableCount++;
                    console.log(`➖ 没有新内容 (稳定次数: ${this.stableCount}/${this.maxStableCount})`);
                }
                
                // 检查停止条件
                if (this.shouldStopScrolling(i, consecutiveNoChange)) {
                    console.log('满足停止条件，结束滚动');
                    break;
                }
                
                // 偶尔尝试点击加载按钮
                if (i % 3 === 0) {
                    await this.tryClickLoadButtons();
                }
            }
            
            console.log(`滚动完成，总收集内容片段: ${this.contentBuffer.length}`);
        }
        
        // 智能点击加载按钮
        async smartClickLoadButtons() {
            console.log('智能点击加载按钮...');
            
            const buttonSelectors = [
                // 中文按钮
                'button:contains("加载更多")',
                'button:contains("查看更多")',
                'button:contains("阅读更多")',
                'button:contains("显示更多")',
                'button:contains("展开全文")',
                'a:contains("加载更多")',
                'a:contains("查看更多")',
                'a:contains("阅读更多")',
                'a:contains("显示更多")',
                'a:contains("展开全文")',
                
                // 英文按钮
                'button:contains("Load More")',
                'button:contains("Show More")',
                'button:contains("Read More")',
                'button:contains("See More")',
                'button:contains("Continue")',
                'a:contains("Load More")',
                'a:contains("Show More")',
                'a:contains("Read More")',
                'a:contains("See More")',
                'a:contains("Continue")',
                
                // 类选择器
                '.load-more',
                '.show-more',
                '.read-more',
                '.see-more',
                '.more-button',
                '.expand-button',
                '.continue-button',
                '.loadmore',
                '.showmore',
                '.readmore'
            ];
            
            let clicked = false;
            
            for (const selector of buttonSelectors) {
                try {
                    // 尝试模糊匹配
                    const elements = document.querySelectorAll('button, a, div[role="button"], span[role="button"]');
                    
                    for (const element of elements) {
                        const text = element.textContent?.toLowerCase() || '';
                        const className = element.className?.toLowerCase() || '';
                        const ariaLabel = element.getAttribute('aria-label')?.toLowerCase() || '';
                        
                        // 检查是否匹配加载按钮特征
                        const isLoadButton = 
                            text.includes('load') || text.includes('more') || 
                            text.includes('加载') || text.includes('更多') ||
                            text.includes('read') || text.includes('阅读') ||
                            text.includes('show') || text.includes('显示') ||
                            text.includes('see') || text.includes('查看') ||
                            text.includes('continue') || text.includes('继续') ||
                            text.includes('expand') || text.includes('展开') ||
                            className.includes('load') || className.includes('more') ||
                            className.includes('expand') || className.includes('continue') ||
                            ariaLabel.includes('load') || ariaLabel.includes('more');
                        
                        if (isLoadButton && this.isElementVisible(element)) {
                            console.log(`找到加载按钮: "${element.textContent?.substring(0, 30)}..."`);
                            
                            // 点击按钮
                            element.click();
                            clicked = true;
                            
                            // 等待加载
                            await this.sleep(3000);
                            
                            // 提取新内容
                            const newContent = this.extractCurrentContent();
                            if (newContent.length > 100) {
                                this.contentBuffer.push(newContent);
                                this.collectedContent.add(newContent);
                                console.log(`按钮点击后获取新内容: ${newContent.length} 字符`);
                            }
                            
                            // 短暂暂停
                            await this.sleep(1000);
                        }
                    }
                } catch (error) {
                    console.log(`点击按钮时出错 (${selector}):`, error);
                }
            }
            
            if (!clicked) {
                console.log('未找到明显的加载按钮');
            }
            
            return clicked;
        }
        
        // 尝试点击加载按钮
        async tryClickLoadButtons() {
            const elements = document.querySelectorAll('button, a');
            
            for (const element of elements) {
                const text = element.textContent?.toLowerCase() || '';
                
                // 检查是否是加载按钮
                if ((text.includes('load') && text.includes('more')) ||
                    (text.includes('加载') && text.includes('更多')) ||
                    text.includes('read more') ||
                    text.includes('阅读更多') ||
                    text.includes('show more') ||
                    text.includes('查看更多')) {
                    
                    if (this.isElementVisible(element)) {
                        console.log(`尝试点击按钮: "${text.substring(0, 20)}..."`);
                        
                        try {
                            element.click();
                            await this.sleep(2000);
                            return true;
                        } catch (error) {
                            console.log('点击失败:', error);
                        }
                    }
                }
            }
            
            return false;
        }
        
        // 最终滚动检查
        async finalScrollCheck() {
            console.log('执行最终滚动检查...');
            
            // 滚动到几个关键位置确保没有遗漏
            const checkPositions = [0.3, 0.6, 0.9];
            
            for (const position of checkPositions) {
                const scrollTo = document.documentElement.scrollHeight * position;
                window.scrollTo(0, scrollTo);
                await this.sleep(1500);
                
                // 检查新内容
                const newContent = this.extractCurrentContent();
                const previousContent = Array.from(this.collectedContent).join('');
                
                if (newContent.length > previousContent.length + 100) {
                    const addedContent = newContent.substring(previousContent.length);
                    if (addedContent.length > 50) {
                        this.contentBuffer.push(addedContent);
                        this.collectedContent.add(addedContent);
                        console.log(`最终检查发现新内容: +${addedContent.length} 字符`);
                    }
                }
            }
            
            // 返回顶部
            window.scrollTo(0, 0);
        }
        
        // 合并和优化内容
        mergeAndOptimizeContent() {
            console.log('合并和优化内容...');
            
            if (this.contentBuffer.length === 0) {
                return '';
            }
            
            // 合并所有内容
            let mergedContent = this.contentBuffer.join('\n\n');
            
            // 去重
            mergedContent = this.removeDuplicates(mergedContent);
            
            // 清理
            mergedContent = this.deepCleanContent(mergedContent);
            
            // 结构化
            mergedContent = this.structureContent(mergedContent);
            
            // 最终清理
            mergedContent = this.finalCleanup(mergedContent);
            
            return mergedContent;
        }
        
        // 移除重复内容
        removeDuplicates(content) {
            console.log('移除重复内容...');
            
            const paragraphs = content.split(/\n\s*\n/);
            const uniqueParagraphs = [];
            const seen = new Set();
            
            for (const paragraph of paragraphs) {
                // 创建指纹（前100字符 + 长度）
                const fingerprint = paragraph.substring(0, 100).toLowerCase().replace(/\s/g, '') + paragraph.length;
                
                if (!seen.has(fingerprint) && paragraph.trim().length > 30) {
                    seen.add(fingerprint);
                    uniqueParagraphs.push(paragraph.trim());
                }
            }
            
            console.log(`去重后段落数: ${uniqueParagraphs.length} (之前: ${paragraphs.length})`);
            return uniqueParagraphs.join('\n\n');
        }
        
        // 深度清理内容
        deepCleanContent(content) {
            console.log('深度清理内容...');
            
            let cleaned = content;
            
            // 移除广告文本
            cleaned = cleaned.replace(/广告.*?\n/g, '\n');
            cleaned = cleaned.replace(/赞助.*?\n/g, '\n');
            cleaned = cleaned.replace(/推广.*?\n/g, '\n');
            
            // 移除版权信息
            cleaned = cleaned.replace(/版权.*?所有[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/©.*?\n/g, '\n');
            cleaned = cleaned.replace(/Copyright.*?\n/g, '\n');
            
            // 移除联系信息
            cleaned = cleaned.replace(/联系我们[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/关于我们[^\n]*\n/g, '\n');
            
            // 移除分享按钮文本
            cleaned = cleaned.replace(/分享到[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/扫一扫[^\n]*\n/g, '\n');
            
            // 移除相关文章推荐
            cleaned = cleaned.replace(/相关文章[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/你可能也喜欢[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/推荐阅读[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/热门文章[^\n]*\n/g, '\n');
            
            // 移除导航文本
            cleaned = cleaned.replace(/首页[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/返回[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/上一页[^\n]*\n/g, '\n');
            cleaned = cleaned.replace(/下一页[^\n]*\n/g, '\n');
            
            // 移除短行（可能是导航或按钮）
            const lines = cleaned.split('\n');
            const filteredLines = lines.filter(line => {
                const trimmed = line.trim();
                return trimmed.length > 30 || 
                       (trimmed.length > 10 && !this.isShortNoise(trimmed));
            });
            
            cleaned = filteredLines.join('\n');
            
            return cleaned;
        }
        
        // 结构化内容
        structureContent(content) {
            console.log('结构化内容...');
            
            const paragraphs = content.split(/\n\s*\n/);
            
            // 移除空段落
            const nonEmptyParagraphs = paragraphs.filter(p => p.trim().length > 0);
            
            // 按长度排序（长段落通常在前面）
            nonEmptyParagraphs.sort((a, b) => b.length - a.length);
            
            // 取最长的20个段落（避免重复和垃圾内容）
            const topParagraphs = nonEmptyParagraphs.slice(0, Math.min(20, nonEmptyParagraphs.length));
            
            // 重新按原始顺序排序（如果可能的话）
            const result = topParagraphs.join('\n\n');
            
            return result;
        }
        
        // 最终清理
        finalCleanup(content) {
            console.log('最终清理...');
            
            let cleaned = content;
            
            // 标准化空白字符
            cleaned = cleaned.replace(/\s+/g, ' ').trim();
            
            // 确保段落之间有合适的间距
            cleaned = cleaned.replace(/\s{3,}/g, '\n\n');
            
            // 移除开头和结尾的无关文本
            const lines = cleaned.split('\n');
            if (lines.length > 3) {
                // 移除前2行和后2行（可能是噪音）
                cleaned = lines.slice(2, -2).join('\n');
            }
            
            return cleaned;
        }
        
        // 判断是否应该停止滚动
        shouldStopScrolling(attempt, noChangeCount) {
            // 条件1: 达到最大尝试次数
            if (attempt >= this.maxScrollAttempts - 1) return true;
            
            // 条件2: 连续多次没有变化
            if (noChangeCount >= this.maxStableCount) return true;
            
            // 条件3: 稳定次数达到上限
            if (this.stableCount >= this.maxStableCount) return true;
            
            // 条件4: 已经滚动了很多次并且内容足够长
            if (attempt > 10 && this.getTotalContentLength() > 5000) return true;
            
            return false;
        }
        
        // 判断元素是否可见
        isElementVisible(element) {
            if (!element) return false;
            
            const style = window.getComputedStyle(element);
            if (style.display === 'none' || style.visibility === 'hidden') {
                return false;
            }
            
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        }
        
        // 判断是否是广告
        isAdvertisement(text) {
            const adPatterns = [
                /广告/i,
                /赞助/i,
                /推广/i,
                /advertisement/i,
                /sponsored/i,
                /promotion/i
            ];
            
            return adPatterns.some(pattern => pattern.test(text));
        }
        
        // 判断是否是导航
        isNavigation(text) {
            const navPatterns = [
                /首页/i,
                /返回/i,
                /上一页/i,
                /下一页/i,
                /home/i,
                /back/i,
                /prev/i,
                /next/i
            ];
            
            return navPatterns.some(pattern => pattern.test(text));
        }
        
        // 判断是否是版权信息
        isCopyright(text) {
            const copyrightPatterns = [
                /版权/i,
                /©/i,
                /Copyright/i,
                /All rights reserved/i
            ];
            
            return copyrightPatterns.some(pattern => pattern.test(text));
        }
        
        // 判断是否是短噪音
        isShortNoise(text) {
            const noisePatterns = [
                /^[\d\s\.]+$/, // 纯数字和点
                /^[-\s]+$/, // 纯横线
                /^[\*\-]+$/, // 纯星号或横线
                /^分享$/,
                /^点赞$/,
                /^收藏$/,
                /^举报$/,
                /^评论$/
            ];
            
            return noisePatterns.some(pattern => pattern.test(text));
        }
        
        // 清理文本
        cleanText(text) {
            return text
                .replace(/\s+/g, ' ')
                .replace(/[\r\n\t]+/g, ' ')
                .replace(/[ \t]{2,}/g, ' ')
                .trim();
        }
        
        // 移除不需要的元素
        removeUnwantedElements(element) {
            const unwantedSelectors = [
                'script', 'style', 'link', 'meta', 'noscript',
                'nav', 'footer', 'header', 'aside',
                '.ad', '.advertisement', '.ads', '.sponsored',
                '.share', '.social-share', '.share-buttons',
                '.comments', '.comment-section', '.disqus',
                '.related', '.related-posts', '.recommended',
                '.newsletter', '.subscribe', '.signup-form',
                '.author-box', '.author-bio',
                '.tags', '.categories',
                '.breadcrumb', '.pagination',
                '.widget', '.sidebar',
                '.hidden', '[style*="display:none"]'
            ];
            
            unwantedSelectors.forEach(selector => {
                element.querySelectorAll(selector).forEach(el => {
                    if (el.parentNode) {
                        el.parentNode.removeChild(el);
                    }
                });
            });
        }
        
        // 获取总内容长度
        getTotalContentLength() {
            return Array.from(this.collectedContent).join('').length;
        }
        
        // 睡眠函数
        sleep(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        }
    }
    
    // 执行提取
    const extractor = new FullArticleExtractor();
    const content = await extractor.extract();
    
    // 计算统计信息
    const wordCount = content.split(/\s+/).length;
    const charCount = content.length;
    const isFullArticle = content.length > 1500; // 超过1500字符认为是完整文章
    
    console.log('📊 提取统计:');
    console.log(`   字符数: ${charCount}`);
    console.log(`   单词数: ${wordCount}`);
    console.log(`   是否完整: ${isFullArticle ? '是' : '否'}`);
    
    // 返回结果
    return {
        text: content,
        html: `<div>${content.replace(/\n/g, '<br>')}</div>`,
        wordCount: wordCount,
        charCount: charCount,
        isFullArticle: isFullArticle,
        url: window.location.href,
        title: document.title,
        h1: document.querySelector('h1')?.textContent || '',
        metaDescription: document.querySelector('meta[name="description"]')?.content || '',
        platform: detectPlatform(),
        timestamp: new Date().toISOString(),
        extractionMethod: 'full_article'
    };
    
    // 平台检测函数
    function detectPlatform() {
        const url = window.location.href.toLowerCase();
        const html = document.documentElement.innerHTML.toLowerCase();
        
        if (html.includes('wordpress') || html.includes('wp-content')) return 'wordpress';
        if (html.includes('shopify')) return 'shopify';
        if (url.includes('medium.com')) return 'medium';
        if (url.includes('mp.weixin.qq.com')) return 'wechat';
        if (url.includes('zhihu.com')) return 'zhihu';
        if (url.includes('csdn.net')) return 'csdn';
        if (url.includes('jianshu.com')) return 'jianshu';
        
        return 'generic';
    }
}

// 导出函数
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { extractFullArticle };
}

// 暴露到全局作用域以便在 content script 中使用
if (typeof window !== 'undefined') {
    window.extractFullArticle = extractFullArticle;
}