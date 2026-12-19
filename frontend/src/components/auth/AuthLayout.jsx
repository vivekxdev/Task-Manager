import { Link } from 'react-router-dom';
import { BrandMark } from '../ui/Badges';

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f7f8fa] px-4 py-10 sm:px-6">
      <div className="w-full max-w-[420px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-xl p-1"
            aria-label="TaskFlow Pro"
          >
            <BrandMark className="w-10 h-10" />
            <span className="text-xl font-bold tracking-tight text-neutral-900">
              TaskFlow Pro
            </span>
          </Link>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-neutral-900">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-sm text-neutral-500 leading-relaxed max-w-sm">
              {subtitle}
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] p-6 sm:p-8">
          {children}
        </div>

        {footer && (
          <div className="text-center text-sm text-neutral-500">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
