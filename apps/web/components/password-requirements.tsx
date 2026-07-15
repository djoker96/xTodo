export const passwordRequirements = {
  minLength: (password: string) => password.length >= 8,
  uppercase: (password: string) => /[A-Z]/.test(password),
  special: (password: string) => /[^A-Za-z0-9]/.test(password),
};

export function isStrongPassword(password: string) {
  return Object.values(passwordRequirements).every((check) => check(password));
}

export function PasswordRequirements({ password }: { password: string }) {
  const requirements = [
    ["Ít nhất 8 ký tự", passwordRequirements.minLength(password)],
    ["Ít nhất 1 ký tự viết hoa", passwordRequirements.uppercase(password)],
    ["Ít nhất 1 ký tự đặc biệt", passwordRequirements.special(password)],
  ] as const;

  return (
    <ul className="space-y-1 text-xs" aria-live="polite">
      {requirements.map(([label, met]) => (
        <li
          key={label}
          className={
            met ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
          }
        >
          {met ? "✓" : "○"} {label}
        </li>
      ))}
    </ul>
  );
}
