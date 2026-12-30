// 403 is included because GitHub also uses it for rate limiting
const isRetryableStatus = status =>
  [403, 408, 429].includes(status) || status >= 500;

// Milliseconds a rate limited answer asks to wait. NaN or 0 when it asks for none
function getRateLimitWait({ status, headers }) {
  if (status !== 403 && status !== 429) {
    return 0;
  }
  return headers.has('retry-after')
    ? Number(headers.get('retry-after')) * 1000
    : Math.max(Number(headers.get('x-ratelimit-reset')) * 1000 - Date.now(), 0);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchText(url, timeout) {
  let response;
  let body;
  try {
    // The signal also covers reading the body, so a stalled download is aborted
    response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    body = await response.text();
  } catch (failure) {
    const { cause } = failure;
    const error = new Error(
      `Failed to fetch ${url}: ${
        cause?.message || cause?.code || failure.message
      }`,
    );
    error.retryable = true;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} fetching ${url}`);
    error.retryable = isRetryableStatus(response.status);
    error.rateLimitWait = getRateLimitWait(response);
    throw error;
  }
  return body;
}

/**
 * Downloads a text file, retrying network errors, timeouts, rate limits and 5xx answers with an
 * exponential backoff. Any other HTTP error, such as a 404, fails at once.
 * No wait is longer than `maxWait`, even if the server asks for more.
 */
async function fetchWithRetry(
  url,
  { maxRetries = 5, baseDelay = 1000, timeout = 30000, maxWait = 300000 } = {},
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchText(url, timeout);
    } catch (error) {
      if (!error.retryable || attempt >= maxRetries) {
        throw error;
      }
      const wait = Math.min(
        error.rateLimitWait || baseDelay * 2 ** attempt,
        maxWait,
      );
      console.warn(
        `  ⚠️  ${error.message}. Retrying in ${wait}ms (retry ${
          attempt + 1
        }/${maxRetries})`,
      );
      await sleep(wait);
    }
  }
}

module.exports = { fetchWithRetry };
