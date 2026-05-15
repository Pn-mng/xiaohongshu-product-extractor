/**
 * 小红书商品提取器
 * 基于 __INITIAL_STATE__ 数据直读 + DOM 回退
 * 所有方法支持传入 initialState 参数（由调用方从页面获取后传入）
 */
const Extractor = {

  KEYWORD_CATEGORIES: {
    '上衣': ['上衣', '衬衫', 'T恤', 't恤', '卫衣', '毛衣', '针织', '外套', '夹克', '西装', '马甲', '背心', '打底衫', '雪纺衫', '棉服', '羽绒服', '棒球服', '风衣', '羊绒', '开衫', 'POLO', 'polo'],
    '裤子': ['裤子', '牛仔裤', '休闲裤', '运动裤', '阔腿裤', '直筒裤', '短裤', '西裤', '工装裤', '哈伦裤', '打底裤', '连体裤', '喇叭裤', '烟管裤', '骑行裤', '瑜伽裤'],
    '裙装': ['裙子', '连衣裙', '半身裙', '短裙', '长裙', '百褶裙', 'A字裙', '包臀裙', '旗袍', '吊带裙', '纱裙', '碎花裙', '铅笔裙', '鱼尾裙', '蓬蓬裙'],
    '鞋子': ['鞋子', '运动鞋', '高跟鞋', '平底鞋', '靴子', '凉鞋', '拖鞋', '帆布鞋', '皮鞋', '单鞋', '乐福鞋', '马丁靴', '雪地靴', '老爹鞋', '玛丽珍', '穆勒鞋', '切尔西'],
    '包包': ['包包', '背包', '手提包', '斜挎包', '单肩包', '双肩包', '钱包', '手拿包', '托特包', '水桶包', '链条包', '腋下包', '马鞍包', '邮差包', '饺子包'],
    '配饰': ['配饰', '首饰', '项链', '耳环', '手链', '戒指', '手表', '眼镜', '墨镜', '帽子', '围巾', '丝巾', '腰带', '发饰', '头饰', '胸针', '手镯', '脚链'],
    '美妆': ['美妆', '口红', '唇膏', '唇釉', '粉底', '眼影', '腮红', '眉笔', '睫毛', '卸妆', '洁面', '精华', '面霜', '乳液', '防晒', '隔离', '气垫', '散粉', '高光', '遮瑕', '眼线', '妆前乳', '定妆'],
    '护肤': ['护肤', '水乳', '精华液', '眼霜', '面膜', '爽肤水', '化妆水', '洗面奶', '洁面乳', '卸妆油', '精油', '安瓶', '冻干粉'],
    '穿搭风格': ['穿搭', '搭配', 'ootd', 'OOTD', 'look', '造型', '日常穿', '通勤穿', '约会穿', '出游穿', '显瘦', '显高', '梨形', '微胖', '小个子', '高个子', '法式', '韩系', '日系', '欧美', '复古', '学院', '甜美', '酷帅', '极简', '新中式'],
    '男装': ['男装', '男款', '男生', '男友', '男士', '男神'],
    '女装': ['女装', '女款', '女生', '女士', '仙女', '少女', '女神', '小姐姐'],
    '家居': ['家居', '家具', '沙发', '床', '灯', '收纳', '窗帘', '地毯', '装饰', '摆件', '香薰', '四件套', '抱枕', '杯子', '餐具'],
    '数码': ['数码', '手机', '电脑', '耳机', '音箱', '平板', '相机', '充电', '数据线', '手机壳', '支架', '键盘', '鼠标'],
    '食品': ['食品', '零食', '饮品', '咖啡', '茶', '巧克力', '蛋糕', '面包', '水果', '坚果', '冲饮', '代餐'],
  },

  // === 获取当前笔记数据（需传入 initialState） ===

  getNoteData(initialState) {
    try {
      const noteStore = initialState?.note;
      if (!noteStore) return null;

      const detailMap = noteStore.noteDetailMap || {};
      const currentId = noteStore.currentNoteId;

      let noteData = currentId ? detailMap[currentId] : null;

      if (!noteData || !noteData.note) {
        const urlMatch = location.pathname.match(/\/explore\/([a-f0-9]+)/);
        if (urlMatch) noteData = detailMap[urlMatch[1]];
      }

      if (!noteData || !noteData.note) {
        for (const key of Object.keys(detailMap)) {
          if (detailMap[key]?.note?.noteId) {
            noteData = detailMap[key];
            break;
          }
        }
      }

      return noteData && noteData.note ? noteData : null;
    } catch (e) {
      return null;
    }
  },

  // === 关键词扫描 ===

  scanKeywords(initialState) {
    const noteData = this.getNoteData(initialState);
    const textSources = [];

    if (noteData) {
      const n = noteData.note;
      if (n.title) textSources.push(n.title);
      if (n.desc) textSources.push(n.desc);
      if (n.tagList) n.tagList.forEach(t => textSources.push(t.name));

      const comments = noteData.comments;
      if (comments?.list) {
        for (const c of comments.list) {
          if (c.content) textSources.push(c.content);
          if (c.subComments) {
            for (const sub of c.subComments) {
              if (sub.content) textSources.push(sub.content);
            }
          }
        }
      }
    } else {
      const titleEl = document.getElementById('detail-title');
      const descEl = document.getElementById('detail-desc');
      if (titleEl) textSources.push(titleEl.textContent || '');
      if (descEl) textSources.push(descEl.textContent || '');
    }

    const fullText = textSources.join(' ');
    const matchedCategories = new Set();
    const matchedKeywords = [];

    for (const [cat, kws] of Object.entries(this.KEYWORD_CATEGORIES)) {
      for (const kw of kws) {
        if (fullText.includes(kw)) {
          matchedCategories.add(cat);
          matchedKeywords.push(kw);
        }
      }
    }

    return {
      categories: Array.from(matchedCategories),
      keywords: Array.from(new Set(matchedKeywords)),
    };
  },

  // === 主入口 ===

  extract(initialState, keywords = []) {
    const allItems = [];

    allItems.push(...this.extractFromWidgets(initialState));
    allItems.push(...this.extractFromPostDesc(initialState));
    allItems.push(...this.extractFromComments(initialState));
    allItems.push(...this.extractFromProductCards());
    allItems.push(...this.extractFromProductLinks());
    allItems.push(...this.extractFromProductTags());

    let products = this.deduplicate(allItems);
    if (keywords.length > 0) products = this.sortByKeywordRelevance(products, keywords);
    return products;
  },

  // === 策略 1：Widgets ===

  extractFromWidgets(initialState) {
    const items = [];
    const noteData = this.getNoteData(initialState);
    const widgets = noteData?.widgets;
    if (!widgets || !Array.isArray(widgets)) return items;

    for (const w of widgets) {
      const name = w.name || w.title || w.productName || w.goodsName || '';
      const store = w.store || w.shop || w.brand || w.seller || w.merchant || '';
      if (name) items.push({ name, store: store || '未知店铺' });

      const subList = w.goodsList || w.items || w.products || [];
      for (const s of subList) {
        const sn = s.name || s.title || s.productName || '';
        const ss = s.store || s.shop || s.brand || '';
        if (sn) items.push({ name: sn, store: ss || '未知店铺' });
      }
    }
    return items;
  },

  // === 策略 2：正文中的商品/店铺直接提及 ===

  extractFromPostDesc(initialState) {
    const items = [];
    const noteData = this.getNoteData(initialState);
    const desc = noteData?.note?.desc || '';
    if (!desc) return items;

    // 模式1："xxx：xxx店" / "xxx: @xxx" / "xxx来自xxx"
    const descLines = desc.split(/[\n#]/);
    for (const line of descLines) {
      // "衬衫：xxx" / "上衣来自xxx店" / "裤子是xxx的"
      const storeMatch = line.match(/(?:来自|是|：|:)\s*(?:@)?([^\s，。,.]{2,25}(?:店|家|铺|Studio|studio|官方|品牌|Brand|brand))/);
      if (storeMatch) {
        const store = storeMatch[1];
        const nameMatch = line.match(/^([^\s：:，。,.]{2,15})/);
        const name = nameMatch ? nameMatch[1] : '相关商品';
        items.push({ name, store });
        continue;
      }

      // "xxx：@xxx" 模式
      const atMatch = line.match(/([^\s：:，。,.]{2,15})\s*[：:]\s*@(\S{2,30})/);
      if (atMatch) {
        items.push({ name: atMatch[1], store: atMatch[2] });
        continue;
      }

      // "xxx：xxx" 简短格式（商品名：店铺名/品牌名）
      const briefMatch = line.match(/^([^\s：:，。,.]{2,15})\s*[：:]\s*([^\s，。,.]{2,25})$/);
      if (briefMatch && !/http|¥|\d{4}|#|http/i.test(briefMatch[2])) {
        items.push({ name: briefMatch[1], store: briefMatch[2] });
      }
    }
    return items;
  },

  // === 策略 3：评论问答 ===

  extractFromComments(initialState) {
    const items = [];
    const noteData = this.getNoteData(initialState);
    const comments = noteData?.comments?.list;
    if (!comments || !Array.isArray(comments)) return items;

    // 提问模式 - 大幅扩充
    const askPatterns = /求链接|求店铺|求分享|求推荐|求店|求牌子|求图\d|求图\d链接|求图\d的|图\d链接|图\d求|图\d什么|图\d是哪|求上衣|求裤子|求裙子|求鞋子|求包包|求外套|求衬衫|求毛衣|求卫衣|求穿搭|求同款|求耳环|求项链|求手表|求帽子|求口红|求化妆品|求这一套|求这件|求这条|求这双|求这个|哪家|什么牌|哪里买|怎么买|有链接吗|什么码|有店铺吗|多少钱|怎么下单|在哪买|啥牌子|店铺名|店名|哪里入|怎么入|链接有吗|有无链接|是哪家|是哪家店|谁家|谁家的|图一|图二|图三|图四|图五|图1|图2|图3|图4|图5|第一套|第二套|第一张|第二张|第1张|第2张|什么牌子|哪个牌子|这什么|这啥|同款|好好看|好喜欢|想要|想买|蹲|蹲一个|蹲链接/;

    const storeIndicators = /搜|搜索|店铺|店叫|店名|在某宝|在淘宝|在拼多多|在京东|淘宝店|PDD|pdd|旗舰店|专卖店|1688|抖音店|微信|小程序|线下|专柜|实体店/;

    for (const comment of comments) {
      const content = comment.content || '';
      if (content.length < 2) continue;

      const isAsk = askPatterns.test(content);

      // === 处理该评论的子回复 ===
      if (comment.subComments && comment.subComments.length > 0) {
        for (const reply of comment.subComments) {
          const replyContent = (reply.content || '').trim();
          const isAuthor = reply.showTags?.includes('is_author');
          const replyUser = reply.userInfo?.nickname || '';
          const hasPicture = reply.pictures && reply.pictures.length > 0;

          // 情况1：无论是提问还是普通评论，只要是作者回复 + 有实质内容
          if (isAuthor && replyContent.length > 0) {
            // 排除作者反问（"哪条呀宝～"）——不是店铺名
            const isAuthorAskBack = /^(哪条|哪个|什么|第几|哪张|几|啥)/.test(replyContent);

            if (isAsk && !isAuthorAskBack) {
              // 提问 → 作者回复了，提取信息
              const productHint = this.extractProductHintFromAsk(content);

              // 支持一回复多店（⬆️店A ⬇️店B → "上衣"+"裤子"）
              const allStores = this.findAllStores(replyContent);
              if (allStores.length > 0) {
                // 如果回复用⬆️⬇️分上下半身，加前缀区分
                if (allStores.length === 2 && /[⬆⬇↑↓]/.test(replyContent)) {
                  items.push({ name: (productHint || '帖子商品') + '（⬆️上装）', store: allStores[0] });
                  items.push({ name: (productHint || '帖子商品') + '（⬇️下装）', store: allStores[1] });
                } else {
                  for (const store of allStores) {
                    items.push({ name: productHint || '相关商品', store });
                  }
                }
              } else if (replyContent.length > 1 && replyContent.length < 80 && !/^(是|对|嗯|好|可以|不错|哈哈|谢谢)/.test(replyContent)) {
                items.push({ name: productHint || '相关商品', store: replyContent });
              }
            } else if (!isAsk && !isAuthorAskBack) {
              // 非提问但作者回复了 → 可能是在主动告诉店铺
              const allStores = this.findAllStores(replyContent);
              if (allStores.length > 0) {
                const productHint = this.extractProductHintFromAsk(content) || content.substring(0, 20);
                for (const store of allStores) {
                  items.push({ name: productHint, store });
                }
              }
            }
          }

          // 情况2：非作者回复但含店铺指示词
          if (!isAuthor && storeIndicators.test(replyContent)) {
            const storeFromReply = this.findStoreInText(replyContent);
            if (storeFromReply) {
              const productHint = isAsk ? this.extractProductHintFromAsk(content) : '相关商品';
              items.push({ name: productHint, store: storeFromReply });
            }
          }

          // 情况3：带图回复（大概率是商品图、购买截图）
          if (hasPicture) {
            const storeFromReply = this.findStoreInText(replyContent);
            const isStoreAccount = /店|衣橱|shop|store|Studio|买手|穿搭|服饰|服装|女装|男装|工厂|源头/i.test(replyUser);

            if (storeFromReply || isStoreAccount) {
              const productHint = isAsk ? this.extractProductHintFromAsk(content) : content.substring(0, 25);
              items.push({
                name: productHint || '相关商品',
                store: storeFromReply || replyUser,
              });
            }
          }
        }
      }

      // === 处理评论本身（非问答模式下的直接提及） ===
      // 有人在评论里直接说"xxx店买的"或"搜xxx"
      if (!isAsk && storeIndicators.test(content)) {
        const store = this.findStoreInText(content);
        if (store && content.length > 4) {
          const name = this.extractProductHintFromAsk(content) || '相关商品';
          items.push({ name, store });
        }
      }

      // 评论直接 @了某个店铺账号
      const atMatch = content.match(/@(\S{2,30})/g);
      if (atMatch && !isAsk) {
        for (const at of atMatch) {
          const storeName = at.replace('@', '');
          const isStoreName = /店|衣橱|服饰|穿搭|买手|Studio|shop|女装|男装|鞋|包|美妆|护肤/i.test(storeName);
          if (isStoreName) {
            const name = content.replace(at, '').trim().substring(0, 25) || '相关商品';
            items.push({ name, store: storeName });
          }
        }
      }
    }

    return items;
  },

  // === 策略 3：DOM 商品卡片 ===

  extractFromProductCards() {
    const items = [];
    const buyTexts = ['购买', '立即购买', '去购买', '查看', '去看看', 'buy', 'shop'];
    document.querySelectorAll('[class*="card"], [class*="goods"], [class*="product"], [class*="item"]').forEach(card => {
      const text = card.textContent || '';
      if (/¥\d+/.test(text) && buyTexts.some(t => text.includes(t))) {
        const name = this.extractProductNameFromCard(card);
        const store = this.extractStoreFromCard(card);
        if (name) items.push({ name, store: store || '未知店铺' });
      }
    });
    return items;
  },

  // === 策略 4：DOM 商品链接 ===

  extractFromProductLinks() {
    const items = [];
    document.querySelectorAll('a[href]').forEach(link => {
      const href = link.getAttribute('href') || '';
      if (/\/goods\/|\/item\/|\/product\/|\/shop\//.test(href)) {
        const text = (link.textContent || '').trim();
        const container = link.closest('[class*="card"], [class*="goods"], [class*="product"], [class*="item"]') || link.parentElement;
        const name = text || this.extractProductNameFromContainer(container);
        const store = this.extractStoreFromCard(container);
        if (name) items.push({ name, store: store || '未知店铺' });
      }
    });
    return items;
  },

  // === 策略 5：DOM 商品标签 ===

  extractFromProductTags() {
    const items = [];
    document.querySelectorAll('*').forEach(el => {
      const style = window.getComputedStyle(el);
      if (style.position !== 'absolute') return;
      const cls = (el.className?.toString() || '').toLowerCase();
      if (/tag|product|goods|marker|poi/i.test(cls)) {
        const name = this.extractText(el);
        const store = this.findNearbyStore(el);
        if (name) items.push({ name, store: store || '未知店铺' });
      }
    });
    return items;
  },

  // === 排序 ===

  sortByKeywordRelevance(products, keywords) {
    return products.map(p => {
      const nl = p.name.toLowerCase();
      const sl = p.store.toLowerCase();
      let score = 0;
      for (const kw of keywords) {
        const kl = kw.toLowerCase();
        if (nl.includes(kl)) score += 10;
        if (sl.includes(kl)) score += 3;
      }
      return { ...p, _score: score };
    }).sort((a, b) => b._score - a._score).map(({ _score, ...p }) => p);
  },

  // === 辅助方法 ===

  /**
   * 从提问文本中提取图片引用
   * "图一衬衫什么码" → "图一"
   * "图7的军绿色阔腿裤" → "图七"
   * "p8一套有吗" → "图八"
   */
  extractImageRef(text) {
    if (!text) return '';

    // 图X / 图X️⃣
    let m = text.match(/图\s*([一二三四五六七八九十\d]+)/);
    if (m) return '图' + m[1];

    // 第X套 / 第X张
    m = text.match(/第\s*([一二三四五六七八九十\d]+)\s*[套张个]/);
    if (m) return '第' + m[1] + '套';

    // P8 / pic3
    m = text.match(/[Pp]\s*(\d+)/);
    if (m) return '图' + m[1];

    return '';
  },

  extractProductHintFromAsk(text) {
    if (!text) return '';

    // 提取图片引用：图一、图1、第一套、第二张、P1 等
    const imgRefs = [];
    let remaining = text;

    // 匹配所有图片/套装引用
    const imgPatterns = [
      /图\s*[一二三四五六七八九十\d]+/g,
      /第\s*[一二三四五六七八九十\d]+\s*[套张个]/g,
      /P\d+/gi,
      /pic\s*\d+/gi,
      /第\s*\d+\s*[套张个]/g,
    ];
    for (const pat of imgPatterns) {
      let m;
      while ((m = pat.exec(text)) !== null) {
        // 统一规范化：P8/pic3 → 图8，第1套 → 第1套
        let ref = m[0].replace(/\s/g, '');
        ref = ref.replace(/^[Pp](\d+)$/, '图$1');
        ref = ref.replace(/^pic\s*(\d+)$/i, '图$1');
        imgRefs.push(ref);
      }
    }

    // 提取品类关键词（从关键词库中查找）
    const allKeywords = [];
    for (const cat of Object.values(this.KEYWORD_CATEGORIES)) {
      for (const kw of cat) {
        if (text.includes(kw)) allKeywords.push(kw);
      }
    }

    // 去重 + 取最长的（最具体的）
    const uniqueKWs = [...new Set(allKeywords)].sort((a, b) => b.length - a.length);
    const bestKeyword = uniqueKWs[0] || '';

    // ---- 组合图片引用 + 品类 ----
    const imgRef = imgRefs[0] || '';

    // 检测 "一套" / "整套" / "这一套"
    const isSet = /[一这整那全]套/.test(text);
    const setSuffix = isSet ? '的一套' : '';

    if (imgRef && bestKeyword) {
      if (bestKeyword.length >= 2) {
        return imgRef + '的' + bestKeyword;
      }
      return imgRef + '的商品' + setSuffix;
    }

    if (imgRef) {
      return imgRef + (isSet ? '的一套' : '的商品');
    }

    if (bestKeyword) {
      return bestKeyword;
    }

    // ---- "求xxx" 模式 ----
    const askItem = text.match(/求([^\s，。,.]{2,15})(?:的|之)?(?:链接|推荐|分享|店铺|同款|在哪)?/);
    if (askItem && !/^(链接|店铺|分享)$/i.test(askItem[1])) {
      return askItem[1];
    }

    // ---- "xxx求链接" / "xxx什么码" / "xxx哪家" → xxx ----
    const itemAsk = text.match(/([^\s，。,.]{2,15})(?:的|之)?(?:链接|哪家|什么牌|怎么买|在哪|店铺|什么码|什么样|是啥|是什么|求链接|有链接|球链接)/);
    if (itemAsk && !/^(这|那|这个|那个|有|怎么|哪里)$/i.test(itemAsk[1])) {
      return itemAsk[1];
    }

    // ---- "这什么" / "那个是哪家" → "帖子中的商品" ----
    if (/^(这|那|这个|那个)/.test(text)) return '帖子中的商品';

    // ---- 回退：清理提问/噪音词后取最大片段 ----
    const cleaned = text
      .replace(/求|请问|有没有|谁知道|哪位|有没有人|有人知道吗|请问一下|宝宝|姐妹|家人们|各位|美女|帅哥/gi, '')
      .replace(/[？?！!，。,.]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 2 && cleaned.length < 30) return cleaned;
    return '相关商品';
  },

  findStoreInText(text) {
    if (!text) return '';

    // 清洗小红书表情标签：[飞吻R] [完啦R] 等
    text = text.replace(/\[[^\]]*R\]/g, '').trim();

    // 预处理：去掉 "应该是/大概是/好像是/貌似是" 前缀 + "哦/宝/哦宝/呀/啦" 后缀
    let clean = text
      .replace(/^(?:应该是|大概是|好像是|貌似是|似乎是|可能是)\s*/i, '')
      .replace(/\s*(?:哦宝|哦|宝|呀|啦|～|~)\s*$/g, '')
      .trim();

    // 也尝试：去掉末尾的 "滴xxxx" (如 "alright then滴2494m")
    clean = clean.replace(/\s*滴\s*\S+$/g, '').trim();

    if (clean && clean !== text) {
      // 用清洗后的文本递归尝试
      const cleanResult = this.findStoreInText(clean);
      if (cleanResult) return cleanResult;
    }

    // 1. 中文店铺后缀
    let m = text.match(/([^\s，。,.]{1,20})(?:店铺|旗舰店|专卖店|官店|衣橱|女装|服装|买手店|集合店|潮鞋馆|鞋馆|美妆店|杂货铺|工厂店|自制|的店|小店|Studio|studio)/);
    if (m) {
      const sfx = m[0].match(/店铺|旗舰店|专卖店|官店|衣橱|女装|服装|买手店|集合店|潮鞋馆|鞋馆|美妆店|杂货铺|工厂店|自制|的店|小店|Studio|studio/)[0];
      return m[1] + sfx;
    }

    // 2. 括号中的ID
    m = text.match(/[（(]([^)）]{2,30})[)）]/);
    if (m) {
      const inner = m[1].trim();
      if (inner.length >= 2 && !/^[，。！？、…\s]+$/.test(inner)) {
        const innerStore = this.findStoreInText(inner);
        if (innerStore) return innerStore;
        if (/[a-zA-Z\d]/.test(inner) || inner.length >= 3) return inner;
      }
    }

    // 3. 多词英文+中文混合ID（如 "salthe盐茶" "echo plan" "alright then" "Set for life" "frank&eileen"）
    m = text.match(/([a-zA-Z][a-zA-Z0-9_.&\-]*(?:\s+[a-zA-Z][a-zA-Z0-9_.&\-]*)*\s*(?:[一-鿿]+)?)/);
    if (m && m[1].length >= 2) {
      const candidate = m[1].trim();
      if (candidate.length >= 2 && !/^(the|and|for|are|was|have|from|like|this|that|with|your|what|when|make|just|about|good|some|shop|store|link|http|https|应该是|大概是|好像是|貌似是|似乎是|可能是|哦|宝)$/i.test(candidate)) {
        return candidate;
      }
    }

    // 4. 箭头符号后的ID：⬆️salthe盐茶 ⬇️unvvork
    m = text.match(/[⬆⬇↑↓👉]\s*([^\s，。,.]{1,30})/);
    if (m) return m[1].trim();

    // 5. 纯大写ID：YINGFIVENINE / N8
    m = text.match(/(?:^|[\s，。,.(（])[A-Z0-9_\-.]{2,25}(?:[\s，。,.)）]|$)/);
    if (m) return m[0].replace(/[\s，。,.(（)）]/g, '').trim();

    // 6. 小写混合ID：yoyozizhi / redolence / whimin
    m = text.match(/(?:^|[\s，。,.(（])([a-z][a-z0-9_\-.]{2,25})(?:[\s，。,.)）]|$)/);
    if (m) {
      const id = m[1].trim();
      if (!/^(the|and|for|are|was|have|from|like|this|that|with|your|what|when|make|just|about|good|some|shop|store|link|http|https|应该是|大概是|好像是|哦宝)$/i.test(id)) {
        return id;
      }
    }

    // 7. 清洗后的文本就是纯ID（如 "杨小妖" "redolence" "echo plan" "frank&eileen"）
    if (/^[a-zA-Z0-9_.&\-一-鿿\s]{2,25}$/.test(clean) && clean.length >= 2) {
      // 排除纯中文疑问/语气词
      if (!/^(哪条|哪个|什么|怎么|谁|可以|好的|谢谢|嗯嗯|对的|是的|没有|好看|喜欢|不错)$/i.test(clean) &&
          !/^[？?！!。.～~哦呀啦]$/.test(clean)) {
        return clean;
      }
    }

    // 8. "搜xxx"
    m = text.match(/[搜搜索]\s*[：:]\s*([^\s，。,.]{2,25})/);
    if (m) return '搜：' + m[1];

    // 9. "在xxx买"
    m = text.match(/在\s*([^\s，。,.]{2,20})\s*[买入有卖]/);
    if (m) return m[1];

    // 10. "@xxx"
    m = text.match(/@([^\s，。,.]{2,25})/);
    if (m) return m[1];

    // 11. "xxx家的"
    m = text.match(/([^\s，。,.]{2,15})(?:家|那里|那儿)(?:的|买|有)/);
    if (m) return m[1];

    return '';
  },

  extractText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('script, style, svg, img').forEach(n => n.remove());
    const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    return (text.length < 2 || text.length > 200 || /^[\d¥.\s]+$/.test(text)) ? '' : text;
  },

  extractProductNameFromContainer(container) {
    if (!container) return '';
    const titleEl = container.querySelector('[class*="title"], [class*="name"], h1, h2, h3, h4, strong');
    if (titleEl) {
      const text = this.extractText(titleEl);
      if (text && !/^¥\d/.test(text)) return text;
    }
    return this.findFirstTextWithoutPrice(container);
  },

  extractProductNameFromCard(card) {
    for (const sel of ['[class*="title"]', '[class*="name"]', '[class*="desc"]', 'h3', 'h4', 'span']) {
      const el = card.querySelector(sel);
      if (el) {
        const text = this.extractText(el);
        if (text && !/^¥\d/.test(text) && !/^\d+$/.test(text) && text.length >= 2) return text;
      }
    }
    return '';
  },

  extractStoreFromCard(card) {
    for (const sel of ['[class*="store"]', '[class*="shop"]', '[class*="brand"]', '[class*="seller"]', '[class*="merchant"]']) {
      const el = card.querySelector(sel);
      if (el) { const t = this.extractText(el); if (t) return t; }
    }
    return '';
  },

  /**
   * 从回复中找到所有店铺（处理一回复多店）
   */
  findAllStores(text) {
    if (!text) return [];
    const stores = [];

    // 按 ⬆️/⬇️ 分割回复，每段可能是一个独立的店铺
    const parts = text.split(/[⬆⬇↑↓]/);
    for (const part of parts) {
      const s = this.findStoreInText(part.trim());
      if (s) stores.push(s);
    }

    // 如果分割后没找到多个，返回整体查找结果
    if (stores.length === 0) {
      const s = this.findStoreInText(text);
      if (s) stores.push(s);
    }

    return [...new Set(stores)]; // 去重
  },

  findNearbyStore(el) {
    if (!el) return '';
    let cur = el;
    for (let i = 0; i < 5 && cur; i++) {
      const s = cur.querySelector('[class*="store"], [class*="shop"], [class*="brand"], [class*="seller"]');
      if (s) { const t = this.extractText(s); if (t) return t; }
      cur = cur.parentElement;
    }
    return '';
  },

  findFirstTextWithoutPrice(container) {
    if (!container) return '';
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || '').trim();
      if (text.length >= 2 && text.length < 200 && !/^¥\d/.test(text) && !/^\d+$/.test(text) && !/^(购买|立即购买|去购买|查看|去看看)$/.test(text)) return text;
    }
    return '';
  },

  deduplicate(items) {
    const seen = new Set();
    return items.filter(item => {
      const key = item.name.trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },
};
