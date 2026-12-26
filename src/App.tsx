import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/Layout/AppLayout';
import { CustomerProvider } from './context/CustomerContext';
import { NetworkProvider } from './context/NetworkContext';
import { ShopProvider } from './context/ShopContext';
import { ThemeProvider } from './context/ThemeContext';
import { CustomersPage } from './pages/CustomersPage';
import { HomePage } from './pages/HomePage';
import { SecurityPage } from './pages/SecurityPage';
import { ShopPage } from './pages/ShopPage';
import { SuitePage } from './pages/SuitePage';
import { ToolPage } from './pages/ToolPage';
import { WhatsAppPage } from './pages/WhatsAppPage';

const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <ThemeProvider>
        <NetworkProvider>
          <ShopProvider>
            <CustomerProvider>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/suite/:suiteId" element={<SuitePage />} />
                  <Route path="/tools/:slug" element={<ToolPage />} />
                  <Route path="/shop" element={<ShopPage />} />
                  <Route path="/customers" element={<CustomersPage />} />
                  <Route path="/whatsapp" element={<WhatsAppPage />} />
                  <Route path="/security" element={<SecurityPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </CustomerProvider>
          </ShopProvider>
        </NetworkProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
