export const sanitizeSearchInput = (input: string): string => {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input
    .replace(/[<>\[\]{}()]/g, '')
    .replace(/script\b/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .substring(0, 200);
};

export const sanitizeForUrl = (input: string): string => {
  const sanitized = sanitizeSearchInput(input);
  return encodeURIComponent(sanitized).replace(/%20/g, '+');
};