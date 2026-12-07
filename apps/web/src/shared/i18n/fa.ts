export const fa = {
  common: { loading: 'در حال بارگذاری…', save: 'ذخیره', cancel: 'انصراف', retry: 'دوباره تلاش کنید.' },
  auth: { invalidCredentials: 'ایمیل یا رمز عبور درست نیست.', sessionExpired: 'نشست شما پایان یافته است؛ دوباره وارد شوید.' },
  users: { loadFailed: 'بارگذاری کاربران انجام نشد.', saveFailed: 'ذخیره تغییرات انجام نشد.', notFound: 'کاربری پیدا نشد.', emailTaken: 'این ایمیل قبلاً ثبت شده است.', lastAdmin: 'آخرین مدیر فعال را نمی‌توان غیرفعال یا تنزل داد.', selfChange: 'نمی‌توانید دسترسی حساب خودتان را تغییر دهید.' },
  network: { unavailable: 'ارتباط با سامانه برقرار نشد.', apiUnavailable: 'سرویس سامانه در دسترس نیست.' },
  errors: { unknown: 'درخواست انجام نشد.', forbidden: 'برای این کار دسترسی ندارید.', validation: 'اطلاعات واردشده معتبر نیست.' },
} as const;

export function toPersianError(code: string, fallback: string): string {
  const messages: Record<string, string> = {
    INVALID_CREDENTIALS: fa.auth.invalidCredentials,
    UNAUTHORIZED: fa.auth.sessionExpired,
    EMAIL_TAKEN: fa.users.emailTaken,
    LAST_ADMIN: fa.users.lastAdmin,
    SELF_MODIFICATION_FORBIDDEN: fa.users.selfChange,
    NOT_FOUND: fa.users.notFound,
    FORBIDDEN: fa.errors.forbidden,
    VALIDATION_ERROR: fa.errors.validation,
    API_UNAVAILABLE: fa.network.apiUnavailable,
    INTERNAL_ERROR: fa.errors.unknown,
  };
  return messages[code] ?? fallback;
}
