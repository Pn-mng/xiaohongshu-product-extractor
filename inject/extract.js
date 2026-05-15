/**
 * 注入到小红书页面原生环境的提取脚本
 * 通过 <script src> 注入，运行在页面 JS 世界，可访问 __INITIAL_STATE__
 */
(function() {
  'use strict';

  var KEYWORD_CATEGORIES = {
    '上衣': '上衣,衬衫,T恤,t恤,卫衣,毛衣,针织,外套,夹克,西装,马甲,背心,打底衫,雪纺衫,棉服,羽绒服,棒球服,风衣,羊绒,开衫,POLO,polo,吊带,坎肩,皮衣,牛仔衣',
    '裤子': '裤子,牛仔裤,休闲裤,运动裤,阔腿裤,直筒裤,短裤,西裤,工装裤,哈伦裤,打底裤,连体裤,喇叭裤,烟管裤,骑行裤,瑜伽裤,束脚裤,微喇裤',
    '裙装': '裙子,连衣裙,半身裙,短裙,长裙,百褶裙,A字裙,包臀裙,旗袍,吊带裙,纱裙,碎花裙,铅笔裙,鱼尾裙,蓬蓬裙,一步裙,伞裙',
    '鞋子': '鞋子,运动鞋,高跟鞋,平底鞋,靴子,凉鞋,拖鞋,帆布鞋,皮鞋,单鞋,乐福鞋,马丁靴,雪地靴,老爹鞋,玛丽珍,穆勒鞋,切尔西,德训鞋,勃肯鞋',
    '包包': '包包,背包,手提包,斜挎包,单肩包,双肩包,钱包,手拿包,托特包,水桶包,链条包,腋下包,马鞍包,邮差包,饺子包,云朵包,法棍包',
    '配饰': '配饰,首饰,项链,耳环,手链,戒指,手表,眼镜,墨镜,帽子,围巾,丝巾,腰带,发饰,头饰,胸针,手镯,脚链,发夹,发箍',
    '美妆': '美妆,口红,唇膏,唇釉,粉底,眼影,腮红,眉笔,睫毛,卸妆,洁面,精华,面霜,乳液,防晒,隔离,气垫,散粉,高光,遮瑕,眼线,妆前乳,定妆',
    '护肤': '护肤,水乳,精华液,眼霜,面膜,爽肤水,化妆水,洗面奶,洁面乳,卸妆油,精油,安瓶,冻干粉',
    '穿搭风格': '穿搭,搭配,ootd,OOTD,look,造型,日常穿,通勤穿,约会穿,出游穿,显瘦,显高,梨形,微胖,小个子,高个子,法式,韩系,日系,欧美,复古,学院,甜美,酷帅,极简,新中式,老钱风',
    '家居': '家居,家具,沙发,床,灯,收纳,窗帘,地毯,装饰,摆件,香薰,四件套,抱枕,杯子,餐具',
    '数码': '数码,手机,电脑,耳机,音箱,平板,相机,充电,数据线,手机壳,支架,键盘,鼠标',
    '食品': '食品,零食,饮品,咖啡,茶,巧克力,蛋糕,面包,水果,坚果,冲饮,代餐'
  };

  function getNoteData() {
    try {
      var s = window.__INITIAL_STATE__;
      if (!s || !s.note) return null;
      var map = s.note.noteDetailMap || {};
      var id = s.note.currentNoteId;
      var data = id ? map[id] : null;
      if (!data || !data.note) {
        var m = location.pathname.match(/\/explore\/([a-f0-9]+)/);
        if (m) data = map[m[1]];
      }
      if (!data || !data.note) {
        for (var k in map) {
          if (map[k] && map[k].note && map[k].note.noteId) { data = map[k]; break; }
        }
      }
      return data && data.note ? data : null;
    } catch(e) { return null; }
  }

  function findStore(text) {
    if (!text) return '';
    var m = text.match(/([^\s，。,.]{1,20})(?:店铺|旗舰店|专卖店|官店|衣橱|女装|服装|Studio|studio|买手店|集合店)/);
    if (m) return m[1] + (m[0].match(/店铺|旗舰店|专卖店|官店|衣橱|女装|服装|Studio|studio|买手店|集合店/)[0]);
    m = text.match(/[搜搜索]\s*[：:]\s*([^\s，。,.]{2,25})/);
    if (m) return '搜：' + m[1];
    m = text.match(/在\s*([^\s，。,.]{2,20})\s*[买入有卖]/);
    if (m) return m[1];
    m = text.match(/([^\s，。,.]{2,15})(?:家|那里|那儿)(?:的|买|有)/);
    if (m) return m[1];
    m = text.match(/@([^\s，。,.]{2,25})/);
    if (m) return m[1];
    return '';
  }

  function getProductHint(text) {
    if (!text) return '';
    var m = text.match(/图([一二三四五六七八九十\d]+)/);
    if (m) return '图' + m[1] + '的商品';
    m = text.match(/第([一二三四五六七八九十\d]+)\s*[套张]/);
    if (m) return '第' + m[1] + '套';
    m = text.match(/求([^\s，。,.]{2,15})/);
    if (m) return m[1];
    m = text.match(/([^\s，。,.]{2,15})(?:的|之)?(?:链接|哪家|什么牌|怎么买|在哪|店铺|什么码|什么样|是啥|求链接)/);
    if (m) return m[1];
    return text.replace(/求|请问|有没有|谁知道|哪位|有没有人|有人知道吗|蹲|蹲一个/gi, '').trim().substring(0, 25) || '相关商品';
  }

  function isStoreAccount(name) {
    return /店|衣橱|shop|store|studio|买手|穿搭|服饰|服装|女装|男装|工厂|源头|自制|定制|handmade|饰|鞋|包|美妆|护肤/i.test(name);
  }

  var ASK_PATTERN = /求链接|求店铺|求分享|求推荐|求店|求牌子|求图\d|求图\d链接|求图\d的|图\d链接|图\d求|图\d什么|图\d是哪|求上衣|求裤子|求裙子|求鞋子|求包包|求外套|求衬衫|求毛衣|求卫衣|求穿搭|求同款|求这一套|求这件|求这条|求这双|求这个|求品牌|哪家|什么牌|哪里买|怎么买|有链接吗|什么码|有店铺吗|多少钱|怎么下单|在哪买|啥牌子|店铺名|店名|哪里入|怎么入|链接有吗|有无链接|是哪家|是谁家|谁家|谁家的|图一|图二|图三|图四|图五|图1|图2|图3|图4|图5|第一套|第二套|第一张|第二张|什么牌子|哪个牌子|这叫啥|这什么|这啥|同款|好好看|好喜欢|想要|想买|蹲|蹲一个|蹲链接|求求|想要链接/;

  function isAsk(text) { return ASK_PATTERN.test(text); }

  function extractAll() {
    var results = [];
    var debug = { steps: [], totalComments: 0, totalFound: 0, keywords: [] };

    try {
      var noteData = getNoteData();
      if (!noteData) {
        debug.steps.push('X 未获取到 __INITIAL_STATE__.note 数据');
        debug.steps.push('  当前 URL: ' + location.href);
        debug.steps.push('  __INITIAL_STATE__ 存在: ' + (typeof window.__INITIAL_STATE__ !== 'undefined'));
        if (window.__INITIAL_STATE__) {
          debug.steps.push('  __INITIAL_STATE__.note 存在: ' + (typeof window.__INITIAL_STATE__.note !== 'undefined'));
          if (window.__INITIAL_STATE__.note) {
            debug.steps.push('  noteDetailMap keys: ' + Object.keys(window.__INITIAL_STATE__.note.noteDetailMap || {}).join(', '));
            debug.steps.push('  currentNoteId: ' + window.__INITIAL_STATE__.note.currentNoteId);
          }
        }
        return { products: [], debug: debug, keywords: [] };
      }

      var note = noteData.note;
      debug.steps.push('V 笔记: ' + (note.title || '无标题'));
      debug.steps.push('  正文长度: ' + (note.desc || '').length + ' 字符');
      debug.steps.push('  话题: ' + (note.tagList || []).map(function(t){return t.name;}).join(', '));
      debug.steps.push('  widgets: ' + (noteData.widgets || []).length + ' 个');

      // ---- 正文提取 ----
      var desc = note.desc || '';
      if (desc) {
        var lines = desc.split(/[\n#]/);
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (line.length < 4) continue;

          var store = findStore(line);
          if (store) {
            var nameMatch = line.match(/^([^\s：:，。,.]{2,15})/);
            results.push({ name: nameMatch ? nameMatch[1] : '相关商品', store: store });
            continue;
          }

          var brief = line.match(/^([^\s：:，。,.#]{2,15})\s*[：:]\s*([^\s，。,.#]{2,25})$/);
          if (brief && !/http|¥|话题|OOTD|ootd|日常|每日|穿搭合集/i.test(line)) {
            results.push({ name: brief[1], store: brief[2] });
          }
        }
        debug.steps.push('  正文提取: ' + results.length + ' 个商品');
      }

      // ---- Widgets ----
      var widgets = noteData.widgets || [];
      widgets.forEach(function(w) {
        var name = w.name || w.title || w.productName || w.goodsName || '';
        var store = w.store || w.shop || w.brand || w.seller || w.merchant || '';
        if (name) results.push({ name: name, store: store || '未知店铺' });
        (w.goodsList || w.items || w.products || []).forEach(function(s) {
          if (s.name || s.title) results.push({ name: s.name || s.title, store: s.store || s.shop || '未知店铺' });
        });
      });
      if (widgets.length > 0) debug.steps.push('  widgets: ' + results.length + ' 个商品');

      // ---- 评论扫描 ----
      var comments = noteData.comments && noteData.comments.list;
      var commentResults = 0;
      if (comments && comments.length > 0) {
        debug.totalComments = comments.length;
        debug.steps.push('  评论数: ' + comments.length);

        comments.forEach(function(comment) {
          var content = (comment.content || '').trim();
          if (content.length < 2) return;

          var ask = isAsk(content);
          var subs = comment.subComments || [];

          // 直接含店铺
          var directStore = findStore(content);
          if (directStore) {
            results.push({ name: '评论中提及的商品', store: directStore });
            commentResults++;
            return;
          }

          // @店铺账号
          var ats = content.match(/@(\S{2,30})/g);
          if (ats) {
            ats.forEach(function(at) {
              var name = at.replace('@', '');
              if (isStoreAccount(name)) {
                results.push({ name: content.replace(at, '').trim().substring(0, 25) || '相关商品', store: name });
                commentResults++;
              }
            });
          }

          // 子回复
          subs.forEach(function(reply) {
            var rContent = (reply.content || '').trim();
            var isAuthor = reply.showTags && reply.showTags.indexOf('is_author') >= 0;
            var rUser = reply.userInfo ? reply.userInfo.nickname : '';
            var hasPic = reply.pictures && reply.pictures.length > 0;

            var rStore = findStore(rContent);
            if (rStore) {
              var hint = ask ? getProductHint(content) : '';
              results.push({ name: hint || '相关商品', store: rStore });
              commentResults++;
              return;
            }

            if (isAuthor && rContent.length > 0 && rContent.length < 80) {
              if (!/^(是|对|嗯|好|可以|不错|哈哈|谢谢|嘻嘻|没有|不是)/.test(rContent)) {
                var hint = ask ? getProductHint(content) : content.substring(0, 20);
                results.push({ name: hint || '相关商品', store: rContent });
                commentResults++;
              }
            }

            if (hasPic && isStoreAccount(rUser)) {
              var hint = ask ? getProductHint(content) : content.substring(0, 25);
              results.push({ name: hint || '相关商品', store: rUser });
              commentResults++;
            }
          });
        });
        debug.steps.push('  评论提取: ' + commentResults + ' 个商品');
      } else {
        debug.steps.push('  评论: 0 条');
      }

      // ---- 去重 ----
      var seen = {};
      var deduped = [];
      results.forEach(function(r) {
        var key = r.name.trim();
        if (!seen[key]) { seen[key] = true; deduped.push(r); }
      });

      // ---- 关键词 ----
      var allText = [note.title || '', note.desc || ''];
      if (comments) {
        comments.forEach(function(c) {
          if (c.content) allText.push(c.content);
          (c.subComments || []).forEach(function(s) {
            if (s.content) allText.push(s.content);
          });
        });
      }
      var fullText = allText.join(' ');
      var matchedKeywords = [];
      for (var cat in KEYWORD_CATEGORIES) {
        KEYWORD_CATEGORIES[cat].split(',').forEach(function(kw) {
          if (fullText.indexOf(kw) >= 0 && matchedKeywords.indexOf(kw) < 0) {
            matchedKeywords.push(kw);
          }
        });
      }

      debug.totalFound = deduped.length;
      debug.keywords = matchedKeywords;
      debug.steps.push('=> 总计: ' + deduped.length + ' 商品, ' + matchedKeywords.length + ' 关键词');

    } catch(e) {
      debug.steps.push('!!! 提取异常: ' + e.message);
    }

    return { products: deduped, debug: debug, keywords: matchedKeywords };
  }

  // 响应提取请求
  function doExtract() {
    var result = extractAll();
    window.postMessage({
      source: 'xhs-product-extractor',
      type: 'EXTRACT_RESULT',
      payload: result
    }, '*');
  }

  window.addEventListener('message', function(e) {
    if (e.data && e.data.source === 'xhs-extract-request') {
      doExtract();
    }
  });

  // 首次自动提取
  setTimeout(doExtract, 800);

  // SPA 路由监听
  var lastUrl = location.href;
  new MutationObserver(function() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(doExtract, 1200);
    }
  }).observe(document, { subtree: true, childList: true });

})();
