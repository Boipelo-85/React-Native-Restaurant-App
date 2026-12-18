export type RegistrationFields = {
  name: string;
  surname: string;
  contact_number: string;
  address: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type RegistrationErrors = Partial<Record<keyof RegistrationFields | 'privacy', string>>;
export type CompleteProfileFields = Pick<RegistrationFields, 'name' | 'surname' | 'contact_number' | 'address'>;
export type CompleteProfileErrors = Partial<Record<keyof CompleteProfileFields, string>>;

const personName = /^[\p{L}]+(?:[ '\-][\p{L}]+)*$/u;
const emailAddress = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateName(value: string, label = 'Name'): string | undefined {
  const name = value.trim();
  if (name.length < 2 || name.length > 30 || !personName.test(name)) {
    return `${label} must be 2–30 letters. Spaces, hyphens, and apostrophes are allowed.`;
  }
}

export function validateSouthAfricanPhone(value: string): string | undefined {
  const phone = value.replace(/[\s()-]/g, '');
  if (!/^(?:0[1-8]\d{8}|\+27[1-8]\d{8})$/.test(phone)) {
    return 'Enter a South African number starting with 0 or +27.';
  }
}

export function validateAddress(value: string): string | undefined {
  if (value.trim().length < 8) return 'Enter an address with at least 8 characters.';
}

export function validateCompleteProfile(fields: CompleteProfileFields): CompleteProfileErrors {
  return {
    name: validateName(fields.name, 'Name'),
    surname: validateName(fields.surname, 'Surname'),
    contact_number: validateSouthAfricanPhone(fields.contact_number),
    address: validateAddress(fields.address),
  };
}

export function validateEmail(value: string): string | undefined {
  if (!emailAddress.test(value.trim())) return 'Enter a valid email address.';
}

// Existing Auth accounts can have a non-public domain such as a local demo identifier.
export function validateLoginEmail(value: string): string | undefined {
  if (!/^[^\s@]+@[^\s@]+$/.test(value.trim())) return 'Enter the email address for your account.';
}

export function validatePassword(value: string): string | undefined {
  if (value.length < 8 || !/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Use at least 8 characters with a letter and a number.';
  }
}

export function validateRegistration(
  fields: RegistrationFields,
  acceptedPrivacy: boolean,
): RegistrationErrors {
  return {
    name: validateName(fields.name, 'Name'),
    surname: validateName(fields.surname, 'Surname'),
    contact_number: validateSouthAfricanPhone(fields.contact_number),
    address: validateAddress(fields.address),
    email: validateEmail(fields.email),
    password: validatePassword(fields.password),
    confirmPassword:
      fields.confirmPassword !== fields.password ? 'Passwords do not match.' : undefined,
    privacy: acceptedPrivacy ? undefined : 'Please accept the privacy policy to continue.',
  };
}

export function hasValidationErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}
