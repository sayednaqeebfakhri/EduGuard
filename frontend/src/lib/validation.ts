const FULL_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*\.?$/;

export const PASSWORD_MIN_LENGTH = 8;

export function validateFullName(value: string): string | null {
  const name = value.trim();
  if (!name) {
    return 'Full name is required.';
  }
  if (!FULL_NAME_PATTERN.test(name)) {
    return 'Full name must contain only letters and spaces (e.g. Hadeed Ul Hassan). Numbers and special characters are not allowed.';
  }
  if (name.replace(/\./g, '').replace(/\s/g, '').length < 2) {
    return 'Full name is too short.';
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }
  if (!/[A-Z]/.test(value)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(value)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/\d/.test(value)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    return 'Password must include at least one special character.';
  }
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) {
    return 'Email is required.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid email address.';
  }
  return null;
}
