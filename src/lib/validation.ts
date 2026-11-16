export function validateEmail(email: string): string | null {
  if (!email) return "Indique o seu email.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "Email inválido.";
  return null;
}

/** Password rule: at least 8 characters with letters and numbers. */
export function validatePassword(pw: string): string | null {
  if (pw.length < 8) return "A palavra-passe deve ter pelo menos 8 caracteres.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "A palavra-passe deve ter letras e números.";
  return null;
}

export function validateAge(age: number): string | null {
  if (!Number.isInteger(age) || age < 13 || age > 120) return "Idade inválida (mínimo 13 anos).";
  return null;
}

export function validateUsername(u: string): string | null {
  if (!/^[a-z0-9_.]{3,24}$/.test(u)) return "Use 3 a 24 letras minúsculas, números, “_” ou “.”";
  return null;
}
