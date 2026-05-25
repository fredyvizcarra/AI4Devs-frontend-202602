export type InterviewStep = {
  id: number
  interviewFlowId: number
  interviewTypeId: number
  name: string
  orderIndex: number
}

export type PositionCandidate = {
  id: number
  applicationId: number
  fullName: string
  currentInterviewStep: string
  averageScore: number
}

type PositionInterviewFlowResponse = {
  positionName: string
  interviewSteps: InterviewStep[]
}

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL ?? 'http://localhost:3010'

const handleResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const errorPayload = await response.json().catch(() => null)
    const errorMessage =
      errorPayload?.message ??
      errorPayload?.error ??
      'No se pudo completar la solicitud'

    throw new Error(errorMessage)
  }

  return response.json() as Promise<T>
}

const normalizeInterviewFlow = (payload: any): PositionInterviewFlowResponse => {
  const nestedFlow = payload?.interviewFlow
  const flowPayload = nestedFlow?.interviewFlow ? nestedFlow : payload
  const interviewSteps = flowPayload?.interviewFlow?.interviewSteps ?? flowPayload?.interviewSteps ?? []
  const positionName = flowPayload?.positionName ?? 'Posicion'

  return {
    positionName,
    interviewSteps: [...interviewSteps].sort((left: InterviewStep, right: InterviewStep) => {
      if (left.orderIndex === right.orderIndex) {
        return left.name.localeCompare(right.name)
      }

      return left.orderIndex - right.orderIndex
    })
  }
}

export const getPositionInterviewFlow = async (
  positionId: string
): Promise<PositionInterviewFlowResponse> => {
  const response = await fetch(`${API_BASE_URL}/position/${positionId}/interviewflow`)
  const data = await handleResponse<any>(response)

  return normalizeInterviewFlow(data)
}

export const getPositionCandidates = async (
  positionId: string
): Promise<PositionCandidate[]> => {
  const response = await fetch(`${API_BASE_URL}/position/${positionId}/candidates`)
  const data = await handleResponse<any[]>(response)

  return data.map((candidate) => ({
    id: Number(candidate.id),
    applicationId: Number(candidate.applicationId),
    fullName: candidate.fullName,
    currentInterviewStep: candidate.currentInterviewStep,
    averageScore: Number(candidate.averageScore ?? 0)
  }))
}

export const updateCandidateStage = async ({
  candidateId,
  applicationId,
  interviewStepId
}: {
  candidateId: number
  applicationId: number
  interviewStepId: number
}) => {
  const response = await fetch(`${API_BASE_URL}/candidates/${candidateId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      applicationId,
      currentInterviewStep: interviewStepId
    })
  })

  return handleResponse(response)
}
