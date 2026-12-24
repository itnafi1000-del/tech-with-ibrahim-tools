import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/Layout/AppLayout';
import { NetworkProvider } from './context/NetworkContext';
import { ShopProvider } from './context/ShopContext';
import { ThemeProvider } from './context/ThemeContext';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { SuitePage } from './pages/SuitePage';
import { ToolPage } from './pages/ToolPage';

const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <ThemeProvider>
        <NetworkProvider>
          <ShopProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/suite/:suiteId" element={<SuitePage />} />
                <Route path="/tools/:slug" element={<ToolPage />} />
                <Route path="/shop" element={<ShopPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ShopProvider>
        </NetworkProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
