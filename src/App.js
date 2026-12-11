import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { RouterProvider } from 'react-router';
import { PwaUpdateBanner } from '@/components/pwa-update-banner';
import { router } from '@/routes';
export default function App() {
    return (_jsxs(_Fragment, { children: [_jsx(RouterProvider, { router: router }), _jsx(PwaUpdateBanner, {})] }));
}
