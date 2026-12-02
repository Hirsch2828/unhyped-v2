import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import { Feed } from '@/components/Feed'
import { Story } from '@/components/Story'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Feed />} />
        <Route path="/story/:id" element={<Story />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
