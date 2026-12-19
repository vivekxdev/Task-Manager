import { CheckIcon } from '@heroicons/react/24/outline';

export function getPasswordStrength(value) {
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[0-9]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;

  if (!value) return { score: 0, label: '', color: 'bg-neutral-200' };
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-danger-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-warning-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-primary-500' };
  return { score: 4, label: 'Strong', color: 'bg-success-500' };
}

export default function PasswordStrength({ password }) {
  const strength = getPasswordStrength(password);
  const requirements = [
    { met: password.length >= 6, label: 'At least 6 characters' },
    { met: password.length >= 10, label: '10+ characters recommended' },
    { met: /[A-Z]/.test(password) && /[0-9]/.test(password), label: 'Uppercase letter & number' }
  ];

  return (
    <div className="space-y-2 pt-1">
      {password && (
        <div className="space-y-1">
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1 rounded-full transition-colors ${step <= strength.score ? strength.color : 'bg-neutral-200'}`}
              />
            ))}
          </div>
          <p className="text-xs text-neutral-500">
            Password strength: <span className="font-semibold text-neutral-700">{strength.label}</span>
          </p>
        </div>
      )}
      <ul className="space-y-1" aria-label="Password requirements">
        {requirements.map((req) => (
          <li
            key={req.label}
            className={`flex items-center gap-1.5 text-xs ${req.met ? 'text-success-700' : 'text-neutral-400'}`}
          >
            <CheckIcon className={`w-3.5 h-3.5 flex-shrink-0 ${req.met ? 'text-success-600' : 'text-neutral-300'}`} aria-hidden="true" />
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
