import { jsx as _jsx } from "react/jsx-runtime";
import { Outlet } from 'react-router';
import { AuthProvider } from '@/features/auth/auth-context';
export function RootLayout() {
    return (_jsx(AuthProvider, { children: _jsx(Outlet, {}) }));
}
