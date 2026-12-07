import type { Metadata } from 'next';
import { AuthProvider } from '@/shared/auth-provider';
import './globals.css';

export const metadata: Metadata = { title: 'مدیریت کاربران', description: 'سامانه مدیریت کاربران سازمان' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return <html lang="fa" dir="rtl"><body><AuthProvider>{children}</AuthProvider></body></html>;
}
