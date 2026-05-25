import React from 'react'
import 'bootstrap/dist/css/bootstrap.min.css'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import RecruiterDashboard from './components/RecruiterDashboard'
import AddCandidate from './components/AddCandidateForm'
import Positions from './components/Positions'
import PositionKanbanPage from './components/PositionKanbanPage'

const RootApp: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RecruiterDashboard />} />
        <Route path="/add-candidate" element={<AddCandidate />} />
        <Route path="/positions" element={<Positions />} />
        <Route path="/positions/:id" element={<PositionKanbanPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default RootApp
