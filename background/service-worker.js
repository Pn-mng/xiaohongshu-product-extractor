/**
 * Service Worker - 小红书商品提取器
 * 响应 content script 请求，向页面 MAIN world 注入桥接脚本
 */

// 处理来自 content script 的注入请求
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'inject_bridge' && sender.tab) {
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id },
      world: 'MAIN',
      files: ['inject/bridge.js']
    }).then(() => {
      console.log('[ServiceWorker] bridge.js 已注入到 MAIN world');
      sendResponse({ success: true });
    }).catch(err => {
      console.error('[ServiceWorker] 注入失败:', err);
      sendResponse({ success: false, error: err.message });
    });
    return true; // 保持消息通道开放
  }
});

// 扩展安装
chrome.runtime.onInstalled.addListener(() => {
  console.log('[小红书商品提取器] Service Worker 已启动');
});
