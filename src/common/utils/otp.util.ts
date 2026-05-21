/**
 * Generates a random OTP.
 * Fixed to '1234' in development/test mode.
 */
export function generateOTP(length = 4): string {
  if (
    process.env.NODE_ENV === 'development' ||
    process.env.NODE_ENV === 'test'
  ) {
    return '1234';
  }

  const chars = '0123456789';
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += chars[Math.floor(Math.random() * chars.length)];
  }
  return otp;
}
