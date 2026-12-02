window.staticAlbum = (() => {
  const decode = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  const encode = str => new TextEncoder().encode(str);
  const importKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  let catalog, previewKey, originalKey, expires;
  async function decrypt(key, bytes, label) {
    return crypto.subtle.decrypt({
      name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: encode(label)
    }, key, bytes.subarray(12));
  }
  return {
    async init(data) {
      catalog = data;
      previewKey = await importKey(decode(data.previewKey));
    },
    async unlock(password) {
      const base = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveKey']);
      const wrapper = await crypto.subtle.deriveKey({
        name: 'PBKDF2', salt: decode(catalog.salt), iterations: catalog.iterations, hash: 'SHA-256'
      }, base, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
      try {
        originalKey = await importKey(await decrypt(wrapper, decode(catalog.wrappedKey), 'album-key'));
        expires = Date.now() + 3600000;
        return true;
      } catch { return false; }
    },
    lock() { originalKey = null; },
    async media(item, full, signal) {
      if (full && (!originalKey || Date.now() >= expires)) throw Error('locked');
      const variant = full ? 'original' : 'preview';
      const label = item.id + '.' + variant;
      const response = await fetch('media/' + label + '.bin', {signal});
      if (!response.ok) throw Error('media');
      const data = await decrypt(full ? originalKey : previewKey, new Uint8Array(await response.arrayBuffer()), label);
      return new Blob([data], {type: full ? item.mime : (item.kind === 'video' ? 'video/mp4' : 'image/jpeg')});
    }
  };
})();
