/**
 * 购物车数据模块
 * 底层使用 chrome.storage.local 持久化
 */
const Cart = {
  _KEY: 'xhs_cart_items',

  async _read() {
    const result = await chrome.storage.local.get(this._KEY);
    return result[this._KEY] || [];
  },

  async _write(items) {
    await chrome.storage.local.set({ [this._KEY]: items });
  },

  /** 批量添加，去重（同 name + store 不重复） */
  async add(newItems) {
    const current = await this._read();
    const seen = new Set(current.map(i => i.name + '||' + i.store));
    let added = 0;

    for (const item of newItems) {
      const key = item.name + '||' + item.store;
      if (!seen.has(key)) {
        seen.add(key);
        current.push({
          id: Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
          name: item.name,
          store: item.store,
          imageRef: item.imageRef || '',
          noteTitle: item.noteTitle || '',
          noteUrl: item.noteUrl || '',
          addedAt: Date.now(),
        });
        added++;
      }
    }

    await this._write(current);
    return added;
  },

  /** 删除单项 */
  async remove(id) {
    const current = await this._read();
    await this._write(current.filter(i => i.id !== id));
  },

  /** 清空 */
  async clear() {
    await this._write([]);
  },

  /** 获取全部 */
  async getAll() {
    return this._read();
  },

  /** 获取数量 */
  async getCount() {
    const items = await this._read();
    return items.length;
  },
};
