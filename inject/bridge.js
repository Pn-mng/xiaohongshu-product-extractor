/**
 * 桥接脚本 - 注入到小红书页面 MAIN world
 * 唯一职责：读取 __INITIAL_STATE__ 并通过 postMessage 传回 content script
 */
(function(){
  try {
    var s = window.__INITIAL_STATE__;
    if (!s || !s.note) return;

    // 处理 Vue 响应式对象：提取原始值
    var currentId = s.note.currentNoteId;
    if (currentId && typeof currentId === 'object' && currentId._value) {
      currentId = currentId._value;
    }

    window.postMessage({
      source: 'xhs-product-extractor',
      type: 'INITIAL_STATE',
      payload: {
        note: {
          noteDetailMap: s.note.noteDetailMap,
          currentNoteId: currentId
        }
      }
    }, '*');
  } catch(e) {}
})();
