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

export interface AzureStorageConfig {
  accountName?: string;
  accountKey?: string;
  endpointSuffix?: string;
  connectionString?: string;
}

/**
 * Phân tích cú pháp Azure Storage ConnectionString
 */
export function parseAzureConnectionString(connectionString: string): AzureStorageConfig {
  const result: AzureStorageConfig = { connectionString };
  if (!connectionString) return result;

  const parts = connectionString.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const k = part.substring(0, eqIdx).trim().toLowerCase();
      const v = part.substring(eqIdx + 1).trim();
      if (k === 'accountname') result.accountName = v;
      else if (k === 'accountkey') result.accountKey = v;
      else if (k === 'endpointsuffix') result.endpointSuffix = v;
    }
  }
  return result;
}

/**
 * Tự động tạo SAS Token cho Azure Blob URL bằng Account Access Key
 */
export function signBlobUrlWithAccountKey(blobUrl: string, accountKey: string, customAccountName?: string): string {
  try {
    const parsed = new URL(blobUrl);
    const accountName = customAccountName || parsed.hostname.split('.')[0];
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    if (pathParts.length === 0) return blobUrl;

    const containerName = pathParts[0];
    const blobPath = pathParts.slice(1).join('/');

    const sp = 'r';
    const sv = '2022-11-02';
    const sr = 'b';
    const spr = 'https';

    // Cơ chế Deterministic Bucketed Timestamps (Cửa sổ 6 giờ, hiệu lực 48 giờ) theo chuẩn App
    // Giữ nguyên chuỗi URL trong suốt 6 giờ giúp trình duyệt tận dụng 100% HTTP/Disk Cache, không tải lại ảnh
    const BUCKET_MS = 6 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const bucketStartMs = Math.floor(nowMs / BUCKET_MS) * BUCKET_MS;
    const start = new Date(bucketStartMs - 15 * 60 * 1000);
    const expiry = new Date(bucketStartMs + 48 * 60 * 60 * 1000);
    const st = start.toISOString().replace(/\.\d{3}Z$/, 'Z');
    const se = expiry.toISOString().replace(/\.\d{3}Z$/, 'Z');

    const canonicalizedResource = `/blob/${accountName}/${containerName}/${blobPath}`;

    // Cấu trúc 15 trường stringToSign chuẩn Service SAS cho Azure Storage API 2022-11-02
    const stringToSign = [
      sp,
      st,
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
      sr,
      sp,
      st,
      se,
      spr,
      sig: signature
    }).toString();

    return `${blobUrl}?${query}`;
  } catch (err) {
    console.warn('Không thể tự động ký SAS từ Account Key:', err);
    return blobUrl;
  }
}

/**
 * Trích xuất tên tài khoản Storage (AccountName) từ Azure Blob URL
 */
export function getAccountNameFromBlobUrl(blobUrl?: string | null): string | null {
  if (!blobUrl) return null;
  try {
    const parsed = new URL(blobUrl);
    return parsed.hostname.split('.')[0] || null;
  } catch {
    return null;
  }
}

/**
 * Trích xuất tên tài khoản Storage (AccountName) từ ConnectionString hoặc custom key
 */
export function getAccountNameFromKeyOrConn(keyOrConn?: string | null): string | null {
  if (!keyOrConn) return null;
  if (keyOrConn.includes('AccountName=')) {
    const parsed = parseAzureConnectionString(keyOrConn);
    return parsed.accountName || null;
  }
  return null;
}

/**
 * Kiểm tra xem tài khoản trong URL ảnh có bị lệch với tài khoản trong cấu hình/khóa hay không
 */
export function checkStorageAccountMismatch(blobUrl?: string | null, customKey?: string | null): {
  urlAccount: string | null;
  keyAccount: string | null;
  isMismatch: boolean;
} {
  const urlAccount = getAccountNameFromBlobUrl(blobUrl);
  if (!urlAccount) {
    return { urlAccount: null, keyAccount: null, isMismatch: false };
  }

  const devKey = (import.meta.env.VITE_AZURE_DEV_BLOB_SAS_TOKEN as string) ||
                 (import.meta.env.VITE_AZURE_STORAGE_DEV_CONNECTION_STRING as string) || '';
  const stgKey = (import.meta.env.VITE_AZURE_STG_BLOB_SAS_TOKEN as string) ||
                 (import.meta.env.VITE_AZURE_STORAGE_STG_CONNECTION_STRING as string) ||
                 (import.meta.env.VITE_AZURE_STORAGE_CONNECTION_STRING as string) ||
                 (import.meta.env.VITE_AZURE_BLOB_SAS_TOKEN as string) || '';

  // 1. Nếu URL thuộc shrimpiotdblobs và hệ thống đã có key DEV trong .env -> Khớp hoàn toàn
  if (urlAccount.toLowerCase() === 'shrimpiotdblobs' && devKey) {
    return { urlAccount, keyAccount: 'shrimpiotdblobs', isMismatch: false };
  }

  // 2. Nếu URL thuộc shrimpiotstgblobs và hệ thống có key STG -> Khớp hoàn toàn
  if (urlAccount.toLowerCase() === 'shrimpiotstgblobs' && stgKey) {
    return { urlAccount, keyAccount: 'shrimpiotstgblobs', isMismatch: false };
  }

  // 3. Nếu người dùng nhập customKey trên giao diện
  if (customKey && customKey.trim()) {
    const customAccount = getAccountNameFromKeyOrConn(customKey);
    if (customAccount && customAccount.toLowerCase() !== urlAccount.toLowerCase()) {
      return { urlAccount, keyAccount: customAccount, isMismatch: true };
    }
    return { urlAccount, keyAccount: urlAccount, isMismatch: false };
  }

  // 4. Nếu URL là DEV nhưng chưa có key DEV mà chỉ có key STG
  const defaultEnvAccount = (import.meta.env.VITE_AZURE_STORAGE_ACCOUNT_NAME as string) || 'shrimpiotstgblobs';
  return {
    urlAccount,
    keyAccount: defaultEnvAccount,
    isMismatch: urlAccount.toLowerCase() !== defaultEnvAccount.toLowerCase()
  };
}

/**
 * Tự động gắn SAS Token hoặc tự động ký HMAC từ Account Key / Connection String vào Azure Blob URL
 * @param url URL gốc từ Azure Blob Storage (ví dụ: https://...blob.core.windows.net/.../after/...jpg)
 * @param customKey SAS Token, Account Access Key hoặc trọn bộ ConnectionString
 * @returns URL hoàn chỉnh có kèm SAS Token
 */
export function appendSasToken(url?: string | null, customKey?: string): string {
  if (!url) return '';
  const cleanUrl = url.trim();

  // Nếu URL đã có SAS token (chứa sig= hoặc sv=) thì giữ nguyên
  if (cleanUrl.includes('sig=') || cleanUrl.includes('&sig=') || cleanUrl.includes('?sig=') || cleanUrl.includes('sv=')) {
    return cleanUrl;
  }

  // Tự động kiểm tra tài khoản tương ứng với URL (Dev vs Stg)
  const urlAccount = getAccountNameFromBlobUrl(cleanUrl);
  const devKey = (import.meta.env.VITE_AZURE_DEV_BLOB_SAS_TOKEN as string) ||
                 (import.meta.env.VITE_AZURE_STORAGE_DEV_CONNECTION_STRING as string) || '';
  const stgKey = (import.meta.env.VITE_AZURE_STG_BLOB_SAS_TOKEN as string) ||
                 (import.meta.env.VITE_AZURE_STORAGE_STG_CONNECTION_STRING as string) || '';
  const envConnStr = (import.meta.env.VITE_AZURE_STORAGE_CONNECTION_STRING as string) || '';
  const envSas = (import.meta.env.VITE_AZURE_BLOB_SAS_TOKEN as string) || '';

  // Phân giải khóa ký thông minh:
  let matchedKey = '';

  // Nếu có customKey từ UI:
  if (customKey && customKey.trim()) {
    const customAcc = getAccountNameFromKeyOrConn(customKey);
    // Nếu customKey ghi rõ là STG nhưng URL là DEV, và trong .env có devKey -> ưu tiên devKey cho URL DEV!
    if (customAcc && urlAccount && customAcc.toLowerCase() !== urlAccount.toLowerCase() && urlAccount.toLowerCase() === 'shrimpiotdblobs' && devKey) {
      matchedKey = devKey;
    } else {
      matchedKey = customKey.trim();
    }
  }

  // Nếu chưa chọn được key từ customKey, tự động điều hướng theo urlAccount:
  if (!matchedKey) {
    if (urlAccount?.toLowerCase() === 'shrimpiotdblobs' && devKey) {
      matchedKey = devKey;
    } else if (urlAccount?.toLowerCase() === 'shrimpiotstgblobs' && (stgKey || envConnStr || envSas)) {
      matchedKey = stgKey || envConnStr || envSas;
    } else {
      matchedKey = devKey || envConnStr || envSas;
    }
  }

  const input = matchedKey.trim();
  if (!input) return cleanUrl;

  // 1. Kiểm tra nếu input là Azure ConnectionString (chứa AccountKey= hoặc DefaultEndpointsProtocol=)
  if (input.includes('AccountKey=') || input.includes('DefaultEndpointsProtocol=')) {
    const parsed = parseAzureConnectionString(input);
    if (parsed.accountKey) {
      return signBlobUrlWithAccountKey(cleanUrl, parsed.accountKey, parsed.accountName || urlAccount || undefined);
    }
  }

  // 2. Kiểm tra nếu key là Account Access Key thuần (Base64 kết thúc bằng == hoặc = và không có dấu & hoặc sp=)
  if (!input.includes('&') && !input.includes('sp=') && (input.endsWith('==') || input.endsWith('='))) {
    const envAccountName = urlAccount || (import.meta.env.VITE_AZURE_STORAGE_ACCOUNT_NAME as string) || '';
    return signBlobUrlWithAccountKey(cleanUrl, input, envAccountName || undefined);
  }

  // 3. Nếu key là chuỗi SAS Query String thông thường (sp=r&... hoặc ?sp=r&...)
  const cleanSas = input.startsWith('?') ? input.slice(1) : input;
  const separator = cleanUrl.includes('?') ? '&' : '?';

  return `${cleanUrl}${separator}${cleanSas}`;
}
