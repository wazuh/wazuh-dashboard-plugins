export function extractErrorMessage(error: any) {
  if (error?.isAxiosError) {
    return error.response?.data?.detail || error.message || 'Unknown error';
  }
  return error?.message || error || 'Unknown error';
}
