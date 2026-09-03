/**
 * Helper xử lý Azure Blob Storage URL và tự động tạo/gắn SAS Token
 * Hỗ trợ 2 chế độ:
 * 1. Nhận chuỗi SAS Token (sp=r&...) -> Gắn thẳng vào URL.
 * 2. Nhận Account Access Key (Base64 key kết thúc bằng ==) -> Tự động ký HMAC-SHA256 tạo SAS Token hợp lệ.
 */

// Pure JS HMAC-SHA256 Implementation (Zero dependency, Synchronous)
function sha256(ascii: string): number[] {
  function rightRotate(value: number, amount: number) {
    return (value >>> amount) | (value << (32 - amount));
  }

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  const lengthProperty = 'length';
  let i: number, j: number;

  const words: number[] = [];
  const asciiBitLength = ascii[lengthProperty] * 8;

  let hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];

  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  let isCandidate: Record<number, boolean> = {};
  for (let candidate = 2; hash[lengthProperty] < 64; candidate++) {
    if (!isCandidate[candidate]) {
      for (i = 0; i < 313; i += candidate) {
        isCandidate[i] = true;
      }
      hash[hash[lengthProperty]] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[k[lengthProperty]] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += '\x80';
  while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
  for (i = 0; i < ascii[lengthProperty]; i++) {
    j = ascii.charCodeAt(i);
    if (j >> 8) return [];
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
  words[words[lengthProperty]] = asciiBitLength | 0;

  for (j = 0; j < words[lengthProperty]; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash;
    hash = hash.slice(0, 8);

    for (i = 0; i < 64; i++) {
      const w15 = w[i - 15],
        w2 = w[i - 2];

      const a = hash[0],
        e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);

      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash = [(temp1 + temp2) | 0, hash[0], hash[1], hash[2], (hash[3] + temp1) | 0, hash[4], hash[5], hash[6]];
    }

    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  const bytes: number[] = [];
  for (i = 0; i < 8; i++) {
    for (j = 3; j >= 0; j--) {
      bytes.push((hash[i] >> (j * 8)) & 255);
    }
  }
  return bytes;
}

function hmacSha256(keyBytes: number[], message: string): string {
  const blockSize = 64;
  let key = keyBytes;

  if (key.length > blockSize) {
    const keyStr = String.fromCharCode(...key);
    key = sha256(keyStr);
  }
  while (key.length < blockSize) {
    key.push(0);
  }

  const oKeyPad = key.map(b => b ^ 0x5c);
  const iKeyPad = key.map(b => b ^ 0x36);

  const innerMsg = String.fromCharCode(...iKeyPad) + message;
  const innerHash = sha256(innerMsg);

  const outerMsg = String.fromCharCode(...oKeyPad) + String.fromCharCode(...innerHash);
  const outerHash = sha256(outerMsg);

  const binaryStr = String.fromCharCode(...outerHash);
  return btoa(binaryStr);
}

/**
 * Tự động tạo SAS Token cho Azure Blob URL bằng Account Access Key
 */
function signBlobUrlWithAccountKey(blobUrl: string, accountKey: string): string {
  try {
    const parsed = new URL(blobUrl);
    const accountName = parsed.hostname.split('.')[0];
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    if (pathParts.length === 0) return blobUrl;

    const containerName = pathParts[0];
    const blobName = pathParts.slice(1).join('/');

    const sp = 'r';
    const sv = '2020-10-02';
    const sr = 'b';
    const spr = 'https';

    // Thời gian hết hạn: 24h kể từ hiện tại
    const now = new Date();
    const expiryDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const se = expiryDate.toISOString().slice(0, 19) + 'Z';

    const canonicalizedResource = `/blob/${accountName}/${containerName}/${blobName}`;

    const stringToSign = [
      sp,
      '', // st
      se,
      canonicalizedResource,
      '', // si
      '', // sip
      spr,
      sv,
      sr,
      '', // snapshot
      '', // ses
      '', // rscc
      '', // rscd
      '', // rsce
      '', // rscl
      ''  // rsct
    ].join('\n');

    // Base64 decode Account Key
    const binaryKey = atob(accountKey.trim());
    const keyBytes = Array.from(binaryKey, c => c.charCodeAt(0));

    const signature = hmacSha256(keyBytes, stringToSign);

    const query = new URLSearchParams({
      sv,
      spr,
      se,
      sr,
      sp,
      sig: signature
    }).toString();

    return `${blobUrl}?${query}`;
  } catch (err) {
    console.warn('Không thể tự động ký SAS từ Account Key:', err);
    return blobUrl;
  }
}

/**
 * Tự động gắn SAS Token hoặc tự động ký HMAC từ Account Key vào Azure Blob URL
 * @param url URL gốc từ Azure Blob Storage (ví dụ: https://...blob.core.windows.net/.../after/...jpg)
 * @param customKey SAS Token hoặc Account Access Key
 * @returns URL hoàn chỉnh có kèm SAS Token
 */
export function appendSasToken(url?: string | null, customKey?: string): string {
  if (!url) return '';
  const cleanUrl = url.trim();

  // Nếu URL đã có SAS token (chứa sig=) thì giữ nguyên
  if (cleanUrl.includes('sig=') || cleanUrl.includes('&sig=') || cleanUrl.includes('?sig=')) {
    return cleanUrl;
  }

  // Lấy key từ tham số hoặc biến môi trường .env
  const envKey = (import.meta.env.VITE_AZURE_BLOB_SAS_TOKEN as string) || '';
  const key = (customKey && customKey.trim()) ? customKey.trim() : envKey.trim();

  if (!key) return cleanUrl;

  // 1. Kiểm tra nếu key là Account Access Key (Base64 kết thúc bằng == hoặc = và không có dấu & hoặc sp=)
  if (!key.includes('&') && !key.includes('sp=') && (key.endsWith('==') || key.endsWith('='))) {
    return signBlobUrlWithAccountKey(cleanUrl, key);
  }

  // 2. Nếu key là chuỗi SAS Query String thông thường (sp=r&...)
  const cleanSas = key.startsWith('?') ? key.slice(1) : key;
  const separator = cleanUrl.includes('?') ? '&' : '?';

  return `${cleanUrl}${separator}${cleanSas}`;
}
