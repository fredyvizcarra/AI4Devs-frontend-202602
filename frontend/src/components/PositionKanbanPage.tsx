import React, { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Container, Spinner } from 'react-bootstrap'
import { ArrowLeft } from 'react-bootstrap-icons'
import { Link, useParams } from 'react-router-dom'
import './PositionKanbanPage.css'
import {
  InterviewStep,
  PositionCandidate,
  getPositionCandidates,
  getPositionInterviewFlow,
  updateCandidateStage
} from '../services/positionService'

const buildScoreLabel = (score: number) => {
  const normalizedScore = Number.isInteger(score) ? score.toString() : score.toFixed(1)

  return `${normalizedScore}/5`
}

const buildScoreDots = (score: number) => {
  const filledDots = Math.max(0, Math.min(5, Math.round(score)))

  return Array.from({ length: 5 }, (_, index) => index < filledDots)
}

const PositionKanbanPage: React.FC = () => {
  const { id } = useParams()
  const [positionName, setPositionName] = useState('')
  const [interviewSteps, setInterviewSteps] = useState<InterviewStep[]>([])
  const [candidates, setCandidates] = useState<PositionCandidate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draggedCandidateId, setDraggedCandidateId] = useState<number | null>(null)
  const [activeDropStepId, setActiveDropStepId] = useState<number | null>(null)
  const [updatingCandidateId, setUpdatingCandidateId] = useState<number | null>(null)

  useEffect(() => {
    const loadPositionBoard = async () => {
      if (!id) {
        setError('No se encontro la posicion solicitada')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)

        const [flowData, candidatesData] = await Promise.all([
          getPositionInterviewFlow(id),
          getPositionCandidates(id)
        ])

        setPositionName(flowData.positionName)
        setInterviewSteps(flowData.interviewSteps)
        setCandidates(candidatesData)
      } catch (loadError) {
        if (loadError instanceof Error) {
          setError(loadError.message)
        } else {
          setError('No se pudo cargar la informacion de la posicion')
        }
      } finally {
        setLoading(false)
      }
    }

    loadPositionBoard()
  }, [id])

  const candidatesByStep = useMemo(() => {
    return interviewSteps.reduce<Record<string, PositionCandidate[]>>((accumulator, step) => {
      accumulator[step.name] = candidates.filter(
        (candidate) => candidate.currentInterviewStep === step.name
      )

      return accumulator
    }, {})
  }, [candidates, interviewSteps])

  const candidatesWithoutStep = useMemo(() => {
    const stepNames = new Set(interviewSteps.map((step) => step.name))

    return candidates.filter((candidate) => !stepNames.has(candidate.currentInterviewStep))
  }, [candidates, interviewSteps])

  const handleDragStart = (candidateId: number) => {
    if (updatingCandidateId !== null) {
      return
    }

    setDraggedCandidateId(candidateId)
    setError(null)
  }

  const handleDragEnd = () => {
    setDraggedCandidateId(null)
    setActiveDropStepId(null)
  }

  const handleDropCandidate = async (step: InterviewStep) => {
    if (draggedCandidateId === null || updatingCandidateId !== null) {
      return
    }

    const draggedCandidate = candidates.find((candidate) => candidate.id === draggedCandidateId)

    if (!draggedCandidate || draggedCandidate.currentInterviewStep === step.name) {
      handleDragEnd()
      return
    }

    const previousCandidates = [...candidates]

    setCandidates((currentCandidates) =>
      currentCandidates.map((candidate) =>
        candidate.id === draggedCandidate.id
          ? { ...candidate, currentInterviewStep: step.name }
          : candidate
      )
    )
    setUpdatingCandidateId(draggedCandidate.id)
    setActiveDropStepId(null)

    try {
      await updateCandidateStage({
        candidateId: draggedCandidate.id,
        applicationId: draggedCandidate.applicationId,
        interviewStepId: step.id
      })
    } catch (updateError) {
      setCandidates(previousCandidates)

      if (updateError instanceof Error) {
        setError(updateError.message)
      } else {
        setError('No se pudo actualizar la etapa del candidato')
      }
    } finally {
      setUpdatingCandidateId(null)
      setDraggedCandidateId(null)
    }
  }

  if (loading) {
    return (
      <Container className="py-5">
        <div className="position-board-loading">
          <Spinner animation="border" role="status" />
          <span>Cargando proceso de seleccion...</span>
        </div>
      </Container>
    )
  }

  return (
    <div className="position-board-page">
      <Container>
        <div className="position-board-header">
          <Button
            as={Link}
            to="/positions"
            variant="link"
            className="position-board-back-button"
            aria-label="Volver al listado de posiciones"
          >
            <ArrowLeft size={20} />
          </Button>

          <div>
            <p className="position-board-overline">Proceso de contratacion</p>
            <h1 className="position-board-title">{positionName || 'Posicion'}</h1>
            <p className="position-board-subtitle">
              Arrastra cada tarjeta para mover al candidato entre fases
            </p>
          </div>
        </div>

        {error ? (
          <Alert variant="danger" className="mb-4">
            {error}
          </Alert>
        ) : null}

        {candidatesWithoutStep.length > 0 ? (
          <Alert variant="warning" className="mb-4">
            Hay candidatos con una fase no reconocida por el flujo actual. Se mantienen fuera del
            tablero para evitar moverlos incorrectamente.
          </Alert>
        ) : null}

        <div className="position-board-grid" aria-label="Tablero kanban del proceso de entrevistas">
          {interviewSteps.map((step) => {
            const stepCandidates = candidatesByStep[step.name] ?? []
            const isActiveDropZone = activeDropStepId === step.id

            return (
              <section
                key={step.id}
                className={`position-step-column ${isActiveDropZone ? 'position-step-column--active' : ''}`}
                onDragOver={(event) => event.preventDefault()}
                onDragEnter={() => setActiveDropStepId(step.id)}
                onDragLeave={() => setActiveDropStepId((currentStepId) =>
                  currentStepId === step.id ? null : currentStepId
                )}
                onDrop={() => handleDropCandidate(step)}
                aria-label={`Fase ${step.name}`}
              >
                <div className="position-step-header">
                  <div>
                    <p className="position-step-order">Fase {step.orderIndex}</p>
                    <h2 className="position-step-title">{step.name}</h2>
                  </div>

                  <span className="position-step-count">{stepCandidates.length}</span>
                </div>

                <div className="position-step-cards">
                  {stepCandidates.length === 0 ? (
                    <div className="position-step-empty">
                      Suelta aqui una tarjeta para mover un candidato a esta fase.
                    </div>
                  ) : null}

                  {stepCandidates.map((candidate) => {
                    const scoreDots = buildScoreDots(candidate.averageScore)
                    const isUpdating = updatingCandidateId === candidate.id
                    const isDragged = draggedCandidateId === candidate.id

                    return (
                      <article
                        key={`${candidate.applicationId}-${candidate.id}`}
                        className={`candidate-card ${isDragged ? 'candidate-card--dragged' : ''}`}
                        draggable={!isUpdating && updatingCandidateId === null}
                        onDragStart={() => handleDragStart(candidate.id)}
                        onDragEnd={handleDragEnd}
                        aria-label={`${candidate.fullName}, puntuacion media ${buildScoreLabel(candidate.averageScore)}`}
                        aria-grabbed={isDragged}
                      >
                        <div className="candidate-card-header">
                          <h3 className="candidate-card-title">{candidate.fullName}</h3>
                          {isUpdating ? <span className="candidate-card-status">Guardando...</span> : null}
                        </div>

                        <div className="candidate-score">
                          <span className="candidate-score-value">
                            Puntuacion media {buildScoreLabel(candidate.averageScore)}
                          </span>

                          <div className="candidate-score-dots" aria-hidden="true">
                            {scoreDots.map((isFilled, index) => (
                              <span
                                key={`${candidate.id}-${index}`}
                                className={`candidate-score-dot ${isFilled ? 'candidate-score-dot--filled' : ''}`}
                              />
                            ))}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      </Container>
    </div>
  )
}

export default PositionKanbanPage
