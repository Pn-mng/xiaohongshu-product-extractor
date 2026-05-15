/**
 * Popup Script - 双视图：提取商品 + 购物车
 */

document.addEventListener('DOMContentLoaded', () => {
  // ====== DOM 引用 ======
  const tabExtract = document.getElementById('tabExtract');
  const tabCart = document.getElementById('tabCart');
  const cartBadge = document.getElementById('cartBadge');
  const extractView = document.getElementById('extractView');
  const cartView = document.getElementById('cartView');
  const readyView = document.getElementById('readyView');
  const loadingView = document.getElementById('loadingView');
  const emptyView = document.getElementById('emptyView');
  const errorView = document.getElementById('errorView');
  const productList = document.getElementById('productList');
  const keywordBar = document.getElementById('keywordBar');
  const statusText = document.getElementById('statusText');
  const extractBtn = document.getElementById('extractBtn');
  const footerText = document.getElementById('footerText');
  const cartEmpty = document.getElementById('cartEmpty');
  const cartListEl = document.getElementById('cartList');

  let currentTab = 'extract';

  // ====== Tab 切换 ======

  tabExtract.addEventListener('click', () => switchTab('extract'));
  tabCart.addEventListener('click', () => switchTab('cart'));

  function switchTab(tab) {
    currentTab = tab;
    tabExtract.classList.toggle('active', tab === 'extract');
    tabCart.classList.toggle('active', tab === 'cart');
    extractView.classList.toggle('hidden', tab !== 'extract');
    cartView.classList.toggle('hidden', tab !== 'cart');

    if (tab === 'extract') {
      statusText.textContent = '准备就绪，点击下方按钮开始提取';
      footerText.textContent = '小红书商品提取器 v1.0';
    } else {
      statusText.textContent = '购物车';
      loadCart();
    }
  }

  // ====== 购物车加载 ======

  async function loadCart() {
    const items = await Cart.getAll();
    updateBadge(items.length);

    if (items.length === 0) {
      cartEmpty.classList.remove('hidden');
      cartListEl.classList.add('hidden');
      footerText.textContent = '购物车为空';
      return;
    }

    cartEmpty.classList.add('hidden');
    cartListEl.classList.remove('hidden');
    cartListEl.innerHTML = '';

    items.forEach(item => {
      const li = document.createElement('li');
      li.className = 'cart-item';
      li.innerHTML = `
        <div class="cart-item-info">
          <div class="cart-item-name">${esc(item.name)}</div>
          <div class="cart-item-store">🏪 ${esc(item.store)}</div>
          <div class="cart-item-source" title="${esc(item.noteUrl)}">📌 ${esc(item.noteTitle || '未知帖子')}</div>
        </div>
        <button class="btn-taobao btn-taobao-sm" data-name="${esc(item.name)}" data-store="${esc(item.store)}" title="在淘宝搜索">搜淘宝</button>
        <button class="btn-delete" data-id="${item.id}" title="删除">×</button>
      `;

      // 淘宝搜索
      li.querySelector('.btn-taobao').addEventListener('click', (e) => {
        e.stopPropagation();
        searchTaobao(item.name, item.store);
      });

      // 点击来源跳转帖子
      li.querySelector('.cart-item-source').addEventListener('click', () => {
        if (item.noteUrl) chrome.tabs.create({ url: item.noteUrl });
      });

      // 删除按钮
      li.querySelector('.btn-delete').addEventListener('click', async (e) => {
        e.stopPropagation();
        await Cart.remove(item.id);
        loadCart();
      });

      cartListEl.appendChild(li);
    });

    // 清空按钮
    const clearLi = document.createElement('li');
    clearLi.className = 'cart-clear';
    clearLi.innerHTML = '<button id="btnClearCart">清空购物车</button>';
    clearLi.querySelector('#btnClearCart').addEventListener('click', async () => {
      await Cart.clear();
      loadCart();
      updateBadge(0);
    });
    cartListEl.appendChild(clearLi);

    footerText.textContent = `购物车 · ${items.length} 件商品`;
  }

  async function updateBadge(count) {
    if (count > 0) {
      cartBadge.textContent = count;
      cartBadge.classList.remove('hidden');
    } else {
      cartBadge.classList.add('hidden');
    }
  }

  // 初始加载购物车数量
  Cart.getCount().then(updateBadge);

  // ====== 提取流程 ======

  extractBtn.addEventListener('click', startExtraction);

  function startExtraction() {
    showLoading();

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab?.url?.includes('xiaohongshu.com')) {
        showError('请在小红书页面使用此扩展');
        return;
      }

      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',
        files: ['inject/bridge.js']
      }, () => {
        if (chrome.runtime.lastError) {
          showError('注入失败: ' + chrome.runtime.lastError.message);
          return;
        }
        setTimeout(() => {
          chrome.tabs.sendMessage(tab.id, { action: 'extract_products' }, (resp) => {
            if (chrome.runtime.lastError) {
              injectContentAndRetry(tab.id);
              return;
            }
            handleResponse(resp);
          });
        }, 500);
      });
    });
  }

  function injectContentAndRetry(tabId) {
    chrome.scripting.executeScript({
      target: { tabId },
      files: ['utils/extractor.js', 'utils/cart.js', 'content/content.js']
    }, () => {
      if (chrome.runtime.lastError) { showError('加载失败'); return; }
      setTimeout(() => {
        chrome.tabs.sendMessage(tabId, { action: 'extract_products' }, handleResponse);
      }, 800);
    });
  }

  function handleResponse(response) {
    if (!response?.success) { showError('提取失败', response?.debug); return; }

    const products = response.data || [];
    const keywords = response.keywords || [];

    if (products.length === 0) { showEmpty(response.debug); return; }

    // 切换到提取视图
    if (currentTab !== 'extract') switchTab('extract');

    readyView.classList.add('hidden');
    loadingView.classList.add('hidden');
    emptyView.classList.add('hidden');
    errorView.classList.add('hidden');
    productList.classList.remove('hidden');
    productList.innerHTML = '';

    if (keywords.length > 0) {
      keywordBar.classList.remove('hidden');
      keywordBar.innerHTML = keywords.map(k => `<span class="kw-tag">${esc(k)}</span>`).join('');
    }

    // 按图分组 + 排序
    const cnNums = { '一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,
      '十一':11,'十二':12,'十三':13,'十四':14,'十五':15,'十六':16,'十七':17,'十八':18 };
    const imgRefPat = /^(图[一二三四五六七八九十\d]+|第[一二三四五六七八九十\d]+套|[Pp]\d+|pic\s*\d+)/i;
    const groups = {};
    products.forEach(p => {
      let m = p.name.match(imgRefPat);
      let key = m ? m[1] : '其他';
      key = key.replace(/^[Pp](\d+)$/, '图$1').replace(/^pic\s*(\d+)$/i, '图$1');
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });
    const sortedKeys = Object.keys(groups).sort((a, b) => {
      const getNum = k => { const m = k.match(/[一二三四五六七八九十\d]+/); return m ? (cnNums[m[0]] ?? parseInt(m[0]) ?? 99) : 99; };
      return getNum(a) - getNum(b);
    });

    for (const imgRef of sortedKeys) {
      const items = groups[imgRef];
      const header = document.createElement('div');
      header.className = 'product-group-header';
      header.innerHTML = `<span>${esc(imgRef === '其他' ? '其他商品' : imgRef)}</span><span class="group-count">${items.length}件</span>`;
      productList.appendChild(header);

      items.forEach(p => {
        const li = document.createElement('li');
        li.className = 'product-item';
        li.innerHTML = `
          <div class="product-icon">${esc(p.store.slice(0,2))}</div>
          <div class="product-info">
            <div class="product-name">${esc(p.name)}</div>
            <div class="product-store">
              <svg class="store-icon" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 9l1.5-6h15L21 9v12a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path d="M9 9a3 3 0 016 0"/>
              </svg><span>${esc(p.store)}</span>
            </div>
          </div>
          <button class="btn-taobao" data-name="${esc(p.name)}" data-store="${esc(p.store)}" title="在淘宝搜索">搜淘宝</button>`;
        productList.appendChild(li);
      });

      // 绑定淘宝搜索事件
      productList.querySelectorAll('.btn-taobao').forEach(btn => {
        btn.addEventListener('click', function(e) {
          e.stopPropagation();
          searchTaobao(this.dataset.name, this.dataset.store);
        });
      });
    }

    statusText.textContent = `共找到 ${products.length} 个商品`;
    footerText.textContent = `小红书商品提取器 v1.0 · ${products.length} 个结果`;
  }

  // ====== 视图辅助 ======

  function showLoading() {
    readyView.classList.add('hidden'); loadingView.classList.remove('hidden');
    emptyView.classList.add('hidden'); errorView.classList.add('hidden');
    productList.classList.add('hidden'); productList.innerHTML = '';
    keywordBar.classList.add('hidden');
    statusText.textContent = '提取中…';
  }

  function showEmpty(debug) {
    readyView.classList.add('hidden'); loadingView.classList.add('hidden');
    errorView.classList.add('hidden');
    emptyView.classList.remove('hidden');
    productList.classList.add('hidden');
    statusText.textContent = '未找到商品';
    showDebug(debug, emptyView);
    footerText.textContent = '小红书商品提取器 v1.0';
  }

  function showError(msg, debug) {
    readyView.classList.add('hidden'); loadingView.classList.add('hidden');
    emptyView.classList.add('hidden');
    errorView.classList.remove('hidden');
    productList.classList.add('hidden');
    document.getElementById('errorText').textContent = msg;
    showDebug(debug, errorView);
    statusText.textContent = '提取失败';
    footerText.textContent = '小红书商品提取器 v1.0';
  }

  function showDebug(debug, parent) {
    let el = document.getElementById('debugInfo');
    if (!el) {
      el = document.createElement('div');
      el.id = 'debugInfo';
      el.style.cssText = 'margin-top:12px;padding:8px;background:#f8f8f8;border-radius:4px;font-size:11px;color:#666;text-align:left;max-height:120px;overflow-y:auto;white-space:pre-wrap;word-break:break-all';
      parent.appendChild(el);
    }
    el.textContent = (debug?.steps?.length > 0) ? debug.steps.join('\n') : '';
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
    chrome.tabs.create({ url: 'https://s.taobao.com/search?q=' + keyword });
  }
});
