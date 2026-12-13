import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles.css'
import { AppProvider } from './context/AppContext'
import { DataProvider } from './context/DataContext'
import { PrintProvider } from './lib/print'
import App from './App'
import { startTableLabels } from './lib/tableLabels'

/* tables get data-labels so mobile can render them as stacked rows */
startTableLabels()

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AppProvider>
      <DataProvider>
        <PrintProvider>
          <App />
        </PrintProvider>
      </DataProvider>
    </AppProvider>
  </BrowserRouter>
)
