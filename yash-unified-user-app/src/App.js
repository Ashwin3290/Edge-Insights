import React, { useEffect, useState } from 'react'
import './App.css'
import { ThemeProvider } from './context/theme'
import { BrowserRouter } from 'react-router-dom'
import NavRoutes from './layouts/NavRoutes'
import { brand } from './utils/constants'
import 'bootstrap/dist/css/bootstrap.min.css'
import { Provider } from 'react-redux'
import store, { persistor } from './redux/store'
import { PersistGate } from 'redux-persist/integration/react'
import { ConfigProvider, theme } from 'antd'
import { NotificationProvider } from './context/NotificationContext'

function App() {
  const [themeMode, setThemeMode] = useState(localStorage.getItem('theme') || 'light')

  useEffect(() => {
    document.title = brand.NAME
  }, [])

  useEffect(() => {
    document.querySelector('html').classList.remove('light', 'dark')
    document.querySelector('html').classList.add(themeMode)
  }, [themeMode])

  const lightTheme = () => { setThemeMode('light'); localStorage.setItem('theme', 'light') }
  const darkTheme = () => { setThemeMode('dark'); localStorage.setItem('theme', 'dark') }

  return (
    <Provider store={store}>
      <PersistGate loading={<div>Loading...</div>} persistor={persistor}>
        <ThemeProvider value={{ themeMode, lightTheme, darkTheme }}>
          <ConfigProvider
            theme={{
              algorithm: themeMode === 'dark'
                ? [theme.darkAlgorithm, theme.compactAlgorithm]
                : [theme.defaultAlgorithm, theme.compactAlgorithm],
              token: { fontFamily: 'Arial' },
              components: {
                Dropdown: {
                  colorBgElevated: themeMode === 'dark' ? '#292A33' : '#FFFFFF',
                  controlItemBgHover: themeMode === 'dark' ? '#3B3E46' : '#F8F9FA',
                },
              },
            }}
          >
            <NotificationProvider>
              <BrowserRouter>
                <NavRoutes />
              </BrowserRouter>
            </NotificationProvider>
          </ConfigProvider>
        </ThemeProvider>
      </PersistGate>
    </Provider>
  )
}

export default App
