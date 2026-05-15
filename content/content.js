/**
 * Content Script - 小红书商品提取器
 * 负责：展示浮动按钮 + 结果面板 + 监听数据
 * 实际提取由 popup/background 通过 executeScript 注入 MAIN world 完成
 */

const PAGE_BTN_ID = 'xhs-extract-btn';
const CART_BTN_ID = 'xhs-cart-btn';
const PANEL_ID = 'xhs-extract-panel';
const CART_PANEL_ID = 'xhs-cart-panel';

let cachedData = null;   // __INITIAL_STATE__ 数据
let cachedProducts = []; // 提取结果
let cachedDebug = {};
let cachedKeywords = [];
let noteTitle = '';      // 帖子标题（用于购物车）
let noteUrl = '';         // 帖子URL（用于购物车）

// ========== 初始化 ==========

function init() {
  if (document.getElementById(PAGE_BTN_ID)) return;
  if (document.getElementById(CART_BTN_ID)) return;

  // 监听来自 MAIN world 的 __INITIAL_STATE__ 数据
  window.addEventListener('message', onPageMessage);

  // 尝试通过 script.src 注入桥接脚本（让页面按钮不依赖 popup/background）
  tryInjectBridgeViaSrc();

  injectFloatingButton();
  injectPanel();
  injectCartButton();
  injectCartPanel();
}

// ========== 消息处理 ==========

function onPageMessage(event) {
  const d = event.data;
  if (!d || d.source !== 'xhs-product-extractor') return;

  if (d.type === 'INITIAL_STATE') {
    cachedData = d.payload;
    // 立即提取，清除旧数据
    if (cachedData) {
      // 保存帖子信息
      const nd = Extractor.getNoteData(cachedData);
      noteTitle = nd?.note?.title || '';
      noteUrl = location.href;

      const { keywords } = Extractor.scanKeywords(cachedData);
      cachedKeywords = keywords;
      cachedProducts = Extractor.extract(cachedData, keywords);
      cachedDebug = {};
      console.log('[商品提取器] 数据到达，提取完成:', cachedProducts.length, '个商品,', keywords.length, '个关键词');
    }
  }

  if (d.type === 'EXTRACT_RESULT') {
    cachedProducts = d.payload.products || [];
    cachedDebug = d.payload.debug || {};
    cachedKeywords = d.payload.keywords || [];
  }
}

// ========== 尝试通过 script.src 注入桥接脚本 ==========

function tryInjectBridgeViaSrc() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('inject/bridge.js');
  script.onload = () => console.log('[商品提取器] bridge.js 通过 src 加载成功');
  script.onerror = () => console.warn('[商品提取器] bridge.js 通过 src 加载失败，将通过 popup/background 注入');
  (document.head || document.documentElement).appendChild(script);
}

// ========== 浮动按钮 ==========

function injectFloatingButton() {
  const btn = document.createElement('div');
  btn.id = PAGE_BTN_ID;
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg><span>提取商品</span>';
  btn.title = '提取当前帖子商品信息';

  const style = document.createElement('style');
  style.textContent = [
    '#' + PAGE_BTN_ID + '{position:fixed;bottom:120px;right:24px;z-index:99999;display:flex;align-items:center;gap:6px;padding:10px 16px;background:linear-gradient(135deg,#ff2442,#ff6b6b);color:#fff;font-size:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;border-radius:24px;box-shadow:0 4px 16px rgba(255,36,66,0.4);cursor:pointer;user-select:none;transition:transform 0.2s,box-shadow 0.2s}',
    '#' + PAGE_BTN_ID + ':hover{transform:scale(1.05);box-shadow:0 6px 20px rgba(255,36,66,0.5)}',
    '#' + PAGE_BTN_ID + ':active{transform:scale(0.96)}',
    '#' + PANEL_ID + '{position:fixed;top:0;right:0;z-index:99998;width:380px;height:100vh;background:#fff;box-shadow:-4px 0 24px rgba(0,0,0,0.12);display:flex;flex-direction:column;transform:translateX(100%);transition:transform 0.3s;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}',
    '#' + CART_PANEL_ID + '{position:fixed;top:0;right:0;z-index:99998;width:380px;height:100vh;background:#fff;box-shadow:-4px 0 24px rgba(0,0,0,0.12);display:flex;flex-direction:column;transform:translateX(100%);transition:transform 0.3s;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}',
    '#' + CART_PANEL_ID + '.open{transform:translateX(0)}',
    '#' + CART_PANEL_ID + ' .panel-overlay{position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.3);opacity:0;pointer-events:none;transition:opacity 0.3s}',
    '#' + CART_PANEL_ID + '.open .panel-overlay{opacity:1;pointer-events:auto}',
    '#' + CART_PANEL_ID + ' .panel-inner{position:relative;display:flex;flex-direction:column;height:100%;background:#fff;z-index:1}',
    '#' + CART_PANEL_ID + ' .panel-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #f0f0f0;background:linear-gradient(135deg,#fff0f2,#fff)}',
    '#' + CART_PANEL_ID + ' .panel-header h3{margin:0;font-size:16px;font-weight:600;color:#1a1a1a}',
    '#' + CART_PANEL_ID + ' .panel-close{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border:none;border-radius:6px;background:transparent;color:#8b8b8b;cursor:pointer;font-size:18px}',
    '#' + CART_PANEL_ID + ' .panel-close:hover{background:#fff0f2;color:#ff2442}',
    '#' + CART_PANEL_ID + ' .panel-body{flex:1;overflow-y:auto;padding:16px 20px}',
    '#' + CART_PANEL_ID + ' .panel-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:#8b8b8b;text-align:center}',
    '#' + CART_PANEL_ID + ' .panel-empty svg{margin-bottom:12px;color:#ddd}',
    '#' + CART_PANEL_ID + ' .panel-item{display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:8px;background:#fafafa;margin-bottom:8px}',
    '#' + CART_PANEL_ID + ' .item-icon{flex-shrink:0;display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;background:linear-gradient(135deg,#ff6b6b,#ff2442);color:#fff;font-size:14px;font-weight:600}',
    '#' + CART_PANEL_ID + ' .item-info{flex:1;min-width:0}',
    '#' + CART_PANEL_ID + ' .item-name{font-size:14px;font-weight:500;color:#1a1a1a;word-break:break-all;line-height:1.4}',
    '#' + CART_PANEL_ID + ' .item-store{margin-top:4px;font-size:12px;color:#8b8b8b}',
    '.cart-btn-count{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;background:#ff2442;color:#fff;font-size:11px;font-weight:600;border-radius:9px;margin-left:2px}',
    '#' + PANEL_ID + '.open{transform:translateX(0)}',
    '#' + PANEL_ID + ' .panel-overlay{position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.3);opacity:0;pointer-events:none;transition:opacity 0.3s}',
    '#' + PANEL_ID + '.open .panel-overlay{opacity:1;pointer-events:auto}',
    '#' + PANEL_ID + ' .panel-inner{position:relative;display:flex;flex-direction:column;height:100%;background:#fff;z-index:1}',
    '#' + PANEL_ID + ' .panel-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #f0f0f0;background:linear-gradient(135deg,#fff0f2,#fff)}',
    '#' + PANEL_ID + ' .panel-header h3{margin:0;font-size:16px;font-weight:600;color:#1a1a1a}',
    '#' + PANEL_ID + ' .panel-close{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border:none;border-radius:6px;background:transparent;color:#8b8b8b;cursor:pointer;font-size:18px}',
    '#' + PANEL_ID + ' .panel-close:hover{background:#fff0f2;color:#ff2442}',
    '#' + PANEL_ID + ' .panel-keywords{padding:10px 20px;font-size:12px;color:#8b8b8b;background:#fafafa;border-bottom:1px solid #f0f0f0}',
    '#' + PANEL_ID + ' .kw-tag{display:inline-block;padding:2px 8px;margin:2px 4px 2px 0;border-radius:10px;background:#fff0f2;color:#ff2442;font-size:11px}',
    '#' + PANEL_ID + ' .panel-body{flex:1;overflow-y:auto;padding:16px 20px}',
    '#' + PANEL_ID + ' .panel-item{display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:8px;background:#fafafa;margin-bottom:8px}',
    '#' + PANEL_ID + ' .panel-item:hover{background:#fff0f2}',
    '#' + PANEL_ID + ' .item-icon{flex-shrink:0;display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;background:linear-gradient(135deg,#ff6b6b,#ff2442);color:#fff;font-size:14px;font-weight:600}',
    '#' + PANEL_ID + ' .item-info{flex:1;min-width:0}',
    '#' + PANEL_ID + ' .item-name{font-size:14px;font-weight:500;color:#1a1a1a;word-break:break-all;line-height:1.4}',
    '#' + PANEL_ID + ' .item-store{margin-top:4px;font-size:12px;color:#8b8b8b}',
    '#' + PANEL_ID + ' .panel-empty,.panel-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:#8b8b8b;text-align:center}',
    '#' + PANEL_ID + ' .panel-empty svg{margin-bottom:12px;color:#ddd}',
    '#' + PANEL_ID + ' .panel-loading{gap:12px}',
    '#' + PANEL_ID + ' .panel-spinner{width:28px;height:28px;border:3px solid #f0f0f0;border-top-color:#ff2442;border-radius:50%;animation:xhs-spin 0.8s linear infinite}',
    '#' + PANEL_ID + ' .debug-section{margin-top:12px;padding:10px 12px;background:#f8f8f8;border-radius:6px;font-size:11px;color:#666;max-height:200px;overflow-y:auto;white-space:pre-wrap;word-break:break-all;line-height:1.6;text-align:left}',
    '#' + PANEL_ID + ' .item-group{margin-bottom:16px}',
    '#' + PANEL_ID + ' .item-group-header{font-size:13px;font-weight:600;color:#ff2442;padding:6px 0 8px 0;border-bottom:2px solid #fff0f2;margin-bottom:4px;display:flex;align-items:center;gap:6px}',
    '#' + PANEL_ID + ' .item-group-count{font-size:11px;font-weight:400;color:#999;background:#f0f0f0;padding:2px 6px;border-radius:8px}',
    '#' + PANEL_ID + ' .item-check,#' + PANEL_ID + ' .group-check{-webkit-appearance:checkbox!important;appearance:checkbox!important;margin:0 8px 0 0;accent-color:#ff2442;cursor:pointer;width:16px;height:16px;flex-shrink:0;position:static;opacity:1!important;visibility:visible!important}',
    '#' + PANEL_ID + ' .panel-item{display:flex;align-items:center}',
    '#' + PANEL_ID + ' .cart-btn-bar{display:flex;align-items:center;justify-content:center;gap:10px;padding:12px 0 4px 0;position:sticky;bottom:0;background:#fff;border-top:1px solid #f0f0f0}',
    '#' + PANEL_ID + ' .btn-add-cart{padding:10px 24px;border:none;border-radius:20px;background:linear-gradient(135deg,#ff2442,#ff6b6b);color:#fff;font-size:14px;font-weight:600;cursor:pointer;box-shadow:0 2px 8px rgba(255,36,66,0.3);transition:transform 0.15s,box-shadow 0.15s}',
    '#' + PANEL_ID + ' .btn-add-cart:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(255,36,66,0.4)}',
    '#' + PANEL_ID + ' .cart-toast{font-size:12px;color:#666;opacity:0;transition:opacity 0.3s}',
    '#' + PANEL_ID + ' .cart-toast.show{opacity:1}',
    '#' + PANEL_ID + ' .panel-taobao-btn{flex-shrink:0;align-self:center;padding:4px 10px;border:1px solid #ff6b2b;border-radius:12px;background:#fff5f0;color:#ff6b2b;font-size:11px;font-weight:500;cursor:pointer;transition:all 0.15s;white-space:nowrap}',
    '#' + PANEL_ID + ' .panel-taobao-btn:hover{background:#ff6b2b;color:#fff}',
    '@keyframes xhs-spin{to{transform:rotate(360deg)}}'
  ].join('\n');
  document.head.appendChild(style);

  btn.addEventListener('click', onPageBtnClick);
  document.body.appendChild(btn);
}

// ========== 面板 ==========

function injectPanel() {
  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  panel.innerHTML = [
    '<div class="panel-overlay"></div>',
    '<div class="panel-inner">',
    '<div class="panel-header"><h3>商品提取结果</h3><button class="panel-close">&times;</button></div>',
    '<div class="panel-keywords" style="display:none"></div>',
    '<div class="panel-body"><div class="panel-loading"><div class="panel-spinner"></div><span>等待提取…</span></div></div>',
    '</div>'
  ].join('');
  panel.querySelector('.panel-close').addEventListener('click', closePanel);
  panel.querySelector('.panel-overlay').addEventListener('click', closePanel);
  document.body.appendChild(panel);
}

function openPanel() { var p = document.getElementById(PANEL_ID); if (p) p.classList.add('open'); }
function closePanel() { var p = document.getElementById(PANEL_ID); if (p) p.classList.remove('open'); }

// ========== 购物车浮动按钮 ==========

function injectCartButton() {
  const btn = document.createElement('div');
  btn.id = CART_BTN_ID;
  btn.innerHTML = '🛒<span>购物车</span><span id="cartBtnCount" class="cart-btn-count"></span>';
  btn.title = '查看购物车';
  btn.style.cssText = [
    'position:fixed;bottom:60px;right:24px;z-index:99999',
    'display:flex;align-items:center;gap:6px',
    'padding:10px 16px;background:#fff;color:#ff2442',
    'font-size:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
    'border-radius:24px;box-shadow:0 4px 16px rgba(0,0,0,0.12)',
    'cursor:pointer;user-select:none;border:2px solid #fff0f2',
    'transition:transform 0.2s,box-shadow 0.2s'
  ].join(';');
  btn.addEventListener('mouseenter', () => { btn.style.transform = 'scale(1.05)'; });
  btn.addEventListener('mouseleave', () => { btn.style.transform = 'scale(1)'; });
  btn.addEventListener('click', () => { openCartPanel(); loadCartIntoPanel(); });
  document.body.appendChild(btn);

  // 定时更新数量
  setInterval(async () => {
    const count = await Cart.getCount();
    const badge = document.getElementById('cartBtnCount');
    if (badge) {
      badge.textContent = count > 0 ? count : '';
      badge.style.display = count > 0 ? 'inline' : 'none';
    }
  }, 2000);
}

// ========== 购物车面板 ==========

function injectCartPanel() {
  const panel = document.createElement('div');
  panel.id = CART_PANEL_ID;
  panel.innerHTML = [
    '<div class="panel-overlay"></div>',
    '<div class="panel-inner">',
    '<div class="panel-header"><h3>🛒 购物车</h3><button class="panel-close">&times;</button></div>',
    '<div class="panel-body"></div>',
    '</div>'
  ].join('');
  panel.querySelector('.panel-close').addEventListener('click', closeCartPanel);
  panel.querySelector('.panel-overlay').addEventListener('click', closeCartPanel);
  document.body.appendChild(panel);
}

function openCartPanel() { var p = document.getElementById(CART_PANEL_ID); if (p) p.classList.add('open'); }
function closeCartPanel() { var p = document.getElementById(CART_PANEL_ID); if (p) p.classList.remove('open'); }

async function loadCartIntoPanel() {
  const panel = document.getElementById(CART_PANEL_ID);
  if (!panel) return;
  const body = panel.querySelector('.panel-body');
  const items = await Cart.getAll();

  if (items.length === 0) {
    body.innerHTML = '<div class="panel-empty"><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg><p>购物车是空的</p><p style="font-size:12px;color:#bbb;margin-top:4px">提取商品后勾选并加入购物车</p></div>';
    return;
  }

  let html = '';
  items.forEach(item => {
    html += '<div class="panel-item">' +
      '<div class="item-icon">' + esc(item.store.slice(0,2)) + '</div>' +
      '<div class="item-info">' +
      '<div class="item-name">' + esc(item.name) + '</div>' +
      '<div class="item-store"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:4px"><path d="M3 9l1.5-6h15L21 9v12a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path d="M9 9a3 3 0 016 0"/></svg>' + esc(item.store) + '</div>' +
      '<div class="cart-item-source" style="cursor:pointer;font-size:11px;color:#999;margin-top:3px">' + esc(item.noteTitle || '未知帖子') + '</div>' +
      '</div>' +
      '<button class="cart-taobao-btn" data-name="' + esc(item.name) + '" data-store="' + esc(item.store) + '" style="flex-shrink:0;padding:3px 8px;border:1px solid #ff6b2b;border-radius:10px;background:#fff5f0;color:#ff6b2b;font-size:10px;font-weight:500;cursor:pointer;white-space:nowrap;transition:all 0.15s">搜淘宝</button>' +
      '<button class="cart-del-btn" data-id="' + item.id + '" style="flex-shrink:0;width:28px;height:28px;border:none;border-radius:50%;background:#f0f0f0;color:#999;font-size:18px;line-height:1;cursor:pointer">×</button>' +
      '</div>';
  });

  // 清空按钮
  html += '<div style="text-align:center;margin-top:12px"><button id="clearCartBtn" style="padding:8px 24px;border:1px solid #ddd;border-radius:16px;background:#fff;color:#999;font-size:12px;cursor:pointer">清空购物车</button></div>';

  body.innerHTML = html;

  // 事件绑定
  body.querySelectorAll('.cart-del-btn').forEach(btn => {
    btn.addEventListener('click', async function() {
      await Cart.remove(this.dataset.id);
      loadCartIntoPanel();
    });
  });

  body.querySelectorAll('.cart-taobao-btn').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      searchTaobao(this.dataset.name, this.dataset.store);
    });
    btn.addEventListener('mouseenter', function() { this.style.background = '#ff6b2b'; this.style.color = '#fff'; });
    btn.addEventListener('mouseleave', function() { this.style.background = '#fff5f0'; this.style.color = '#ff6b2b'; });
  });

  body.querySelectorAll('.cart-item-source').forEach(el => {
    el.addEventListener('click', () => {
      const url = items.find(i => i.noteTitle === el.textContent)?.noteUrl;
      if (url) window.open(url, '_blank');
    });
  });

  const clearBtn = document.getElementById('clearCartBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', async () => {
      await Cart.clear();
      loadCartIntoPanel();
    });
  }
}

// ========== 页面按钮 ==========

function onPageBtnClick() {
  openPanel();

  // 已有提取结果 → 直接展示
  if (cachedProducts.length > 0 || cachedKeywords.length > 0) {
    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      render(panel.querySelector('.panel-body'), panel.querySelector('.panel-keywords'));
    }
    // 后台请求刷新数据
    requestBridge();
    return;
  }

  // 有缓存数据但没结果 → 重试提取
  if (cachedData) {
    const { keywords } = Extractor.scanKeywords(cachedData);
    cachedKeywords = keywords;
    cachedProducts = Extractor.extract(cachedData, keywords);
    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      render(panel.querySelector('.panel-body'), panel.querySelector('.panel-keywords'));
    }
    requestBridge();
    return;
  }

  // 没有数据 → 请求注入并等待
  showLoading();
  requestBridge();
  waitForDataAndRender();
}

function requestBridge() {
  chrome.runtime.sendMessage({ action: 'inject_bridge' }, () => {
    if (chrome.runtime.lastError) {
      console.warn('[商品提取器] bridge 请求失败:', chrome.runtime.lastError.message);
    }
  });
}

// ========== Popup 通信 ==========

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'extract_products') {
    // 如果有缓存数据，直接用 Extractor 提取
    if (cachedData) {
      const { keywords } = Extractor.scanKeywords(cachedData);
      const products = Extractor.extract(cachedData, keywords);
      sendResponse({ success: true, data: products, keywords });
    } else {
      // 没有数据 → 请求 background 注入 bridge → 等待
      chrome.runtime.sendMessage({ action: 'inject_bridge' });
      waitForDataThenExtract(sendResponse);
    }
    return true;
  }
});

function waitForDataThenExtract(sendResponse) {
  let waited = 0;
  const wait = setInterval(() => {
    waited += 200;
    if (cachedData || waited >= 3000) {
      clearInterval(wait);
      if (cachedData) {
        const { keywords } = Extractor.scanKeywords(cachedData);
        const products = Extractor.extract(cachedData, keywords);
        sendResponse({ success: true, data: products, keywords });
      } else {
        sendResponse({ success: true, data: [], keywords: [], debug: { steps: ['数据获取超时'] } });
      }
    }
  }, 200);
}

// ========== 渲染 ==========

function showLoading() {
  const panel = document.getElementById(PANEL_ID);
  if (!panel) return;
  panel.querySelector('.panel-body').innerHTML = '<div class="panel-loading"><div class="panel-spinner"></div><span>正在提取…</span></div>';
}

function waitForDataAndRender() {
  let waited = 0;
  const wait = setInterval(() => {
    waited += 200;
    if (cachedProducts.length > 0 || cachedDebug?.steps?.length > 0 || waited >= 3000) {
      clearInterval(wait);
      const panel = document.getElementById(PANEL_ID);
      if (!panel) return;
      render(panel.querySelector('.panel-body'), panel.querySelector('.panel-keywords'));
    }
  }, 200);
}

function render(body, kwBar) {
  const products = cachedProducts;
  const keywords = cachedKeywords;
  const debug = cachedDebug;

  if (keywords && keywords.length > 0) {
    kwBar.style.display = 'block';
    kwBar.innerHTML = keywords.map(k => '<span class="kw-tag">' + esc(k) + '</span>').join('');
  }

  if (products && products.length > 0) {
    const groups = groupByImageRef(products);
    let html = '';
    let itemIdx = 0;

    for (const [imgRef, items] of Object.entries(groups)) {
      const label = imgRef === '其他' ? '其他商品' : imgRef;
      html += '<div class="item-group">';
      html += '<div class="item-group-header"><input type="checkbox" class="group-check" data-group="' + esc(imgRef) + '"> ' + esc(label) + ' <span class="item-group-count">' + items.length + '件</span></div>';
      html += items.map(p => {
        const idx = itemIdx++;
        return '<div class="panel-item"><input type="checkbox" class="item-check" data-idx="' + idx + '" data-name="' + esc(p.name) + '" data-store="' + esc(p.store) + '"><div class="item-icon">' + esc(p.store.slice(0, 2)) + '</div>' +
          '<div class="item-info"><div class="item-name">' + esc(p.name) + '</div>' +
          '<div class="item-store"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:4px"><path d="M3 9l1.5-6h15L21 9v12a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path d="M9 9a3 3 0 016 0"/></svg>' + esc(p.store) + '</div></div>' +
          '<button class="panel-taobao-btn" data-name="' + esc(p.name) + '" data-store="' + esc(p.store) + '" title="在淘宝搜索">搜淘宝</button></div>';
      }).join('');
      html += '</div>';
    }

    // "加入购物车" 按钮
    html += '<div class="cart-btn-bar"><button id="addToCartBtn" class="btn-add-cart">加入购物车</button><span id="cartToast" class="cart-toast"></span></div>';

    body.innerHTML = html;

    // 事件绑定（不能用内联 onclick，CSP 阻止）
    const addBtn = document.getElementById('addToCartBtn');
    if (addBtn) addBtn.addEventListener('click', addSelectedToCart);

    body.querySelectorAll('.group-check').forEach(cb => {
      cb.addEventListener('change', function() { toggleGroup(this); });
    });
    body.querySelectorAll('.item-check').forEach(cb => {
      cb.addEventListener('change', updateCartBtn);
    });

    // 淘宝搜索按钮
    body.querySelectorAll('.panel-taobao-btn').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        searchTaobao(this.dataset.name, this.dataset.store);
      });
    });

    return;
  }

  let debugHtml = '';
  if (debug?.steps?.length > 0) {
    debugHtml = '<div class="debug-section">' + debug.steps.map(esc).join('<br>') + '</div>';
  }

  body.innerHTML = [
    '<div class="panel-empty">',
    '<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
    '<p>当前页面未检测到商品信息</p>',
    debugHtml,
    '</div>'
  ].join('');
}

// ========== 购物车操作 ==========

function toggleGroup(checkbox) {
  const group = checkbox.dataset.group;
  const items = document.querySelectorAll('.item-check');
  items.forEach(cb => {
    const name = cb.dataset.name || '';
    const pattern = new RegExp('^' + group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (pattern.test(name) || (group === '其他' && !name.match(/^(图|第)/))) {
      cb.checked = checkbox.checked;
    }
  });
  updateCartBtn();
};

function updateCartBtn() {
  const checked = document.querySelectorAll('.item-check:checked').length;
  const btn = document.getElementById('addToCartBtn');
  if (btn) btn.textContent = checked > 0 ? '加入购物车 (' + checked + ')' : '加入购物车';
};

async function addSelectedToCart() {
  const checks = document.querySelectorAll('.item-check:checked');
  if (checks.length === 0) return;

  const items = [];
  checks.forEach(cb => {
    items.push({
      name: cb.dataset.name,
      store: cb.dataset.store,
      noteTitle: noteTitle,
      noteUrl: noteUrl,
    });
  });

  try {
    const added = await Cart.add(items);
    // 显示提示
    const toast = document.getElementById('cartToast');
    if (toast) {
      toast.textContent = '✓ 已加入 ' + added + ' 件到购物车';
      toast.className = 'cart-toast show';
      setTimeout(() => { toast.className = 'cart-toast'; }, 2000);
    }
    // 取消所有选中
    document.querySelectorAll('.item-check:checked').forEach(cb => cb.checked = false);
    document.querySelectorAll('.group-check:checked').forEach(cb => cb.checked = false);
    updateCartBtn();
  } catch(e) {
    const toast = document.getElementById('cartToast');
    if (toast) {
      toast.textContent = '添加失败，请重试';
      toast.className = 'cart-toast show';
      setTimeout(() => { toast.className = 'cart-toast'; }, 2000);
    }
  }
};

/**
 * 从产品名中提取图片引用，按图分组
 * "图一的衬衫" → "图一", "裤子" → "其他"
 */
function groupByImageRef(products) {
  const groups = {};
  const imgRefPattern = /^(图[一二三四五六七八九十\d]+|第[一二三四五六七八九十\d]+套|[Pp]\d+|pic\s*\d+)/i;

  for (const p of products) {
    let m = p.name.match(imgRefPattern);
    let key = m ? m[1] : '其他';
    key = key.replace(/^[Pp](\d+)$/, '图$1').replace(/^pic\s*(\d+)$/i, '图$1');
    if (!groups[key]) groups[key] = [];
    groups[key].push(p);
  }

  // 按图编号从小到大排序
  const cnNums = { '一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,
    '十一':11,'十二':12,'十三':13,'十四':14,'十五':15,'十六':16,'十七':17,'十八':18 };
  function getNum(key) {
    if (key === '其他') return Infinity;
    let m = key.match(/图([一二三四五六七八九十\d]+)/);
    if (m) return cnNums[m[1]] ?? parseInt(m[1]) ?? Infinity;
    m = key.match(/第([一二三四五六七八九十\d]+)套/);
    if (m) return cnNums[m[1]] ?? parseInt(m[1]) ?? Infinity;
    return Infinity;
  }

  const sorted = {};
  Object.keys(groups).sort((a, b) => getNum(a) - getNum(b)).forEach(k => { sorted[k] = groups[k]; });
  return sorted;
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s || '';
  return d.innerHTML;
}

function searchTaobao(name, store) {
  const stripEmoji = s => s.replace(/\[[^\]]*R\]/g, '').trim();
  const clean = s => stripEmoji(s).replace(/的+$/, '').trim();
  let cleanName = name.replace(/^(图\s*[一二三四五六七八九十\d]+的?\s*|第\s*[一二三四五六七八九十\d]+\s*[套张个]的?\s*|[Pp]\d+\s*|pic\s*\d+\s*)+/, '').trim();
  cleanName = clean(cleanName || name);
  const cleanStore = clean(store);
  const keyword = encodeURIComponent(cleanName + ' ' + cleanStore);
  window.open('https://s.taobao.com/search?q=' + keyword, '_blank');
}

// ========== 启动 ==========
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
